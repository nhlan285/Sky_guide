import { Buffer } from 'node:buffer'
import { URL } from 'node:url'
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

// Two places can hold pictures. R2 comes first because reading from it costs nothing.
// Oracle takes over when R2 is nearly full, and keeps a copy of the untouched originals.
const GB = 1e9
/** Free allowance is 10 GB on R2 and 20 GB on Oracle. Stopping early leaves room for a bad estimate. */
export const limits = { r2: 9 * GB, oracle: 18 * GB }

export function storeSettings(env) {
  const read = (prefix, name) => {
    const [endpoint, accessKeyId, secretAccessKey, bucket] = ['ENDPOINT', 'ACCESS_KEY_ID', 'SECRET_ACCESS_KEY', 'BUCKET'].map(key => env[`${prefix}_${key}`]?.trim())
    if (!endpoint && !accessKeyId && !secretAccessKey && !bucket) return null
    if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) throw new Error(`Storage ${name} is only partly configured`)
    if (new URL(endpoint).protocol !== 'https:') throw new Error(`Storage ${name} must use HTTPS`)
    // R2 has no regions. Oracle signs every request with its own.
    const region = env[`${prefix}_REGION`]?.trim() || (name === 'r2' ? 'auto' : '')
    if (!region) throw new Error(`Storage ${name} is only partly configured`)
    return { name, endpoint, bucket, limit: limits[name], region, credentials: { accessKeyId, secretAccessKey } }
  }
  return [read('R2', 'r2'), read('OCI', 'oracle')].filter(Boolean)
}

export function openStore(settings, client = new S3Client({
  region: settings.region, endpoint: settings.endpoint, credentials: settings.credentials, forcePathStyle: true, maxAttempts: 5,
  // Oracle does not accept the checksum trailers that newer SDK versions add by default.
  requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
})) {
  let keys = null, used = 0, scanning = null
  // One listing for everyone: a second one that ends later would forget the uploads begun in between.
  const scan = () => scanning ??= (async () => {
    const found = new Map()
    for (let token; ;) {
      const page = await client.send(new ListObjectsV2Command({ Bucket: settings.bucket, ContinuationToken: token, MaxKeys: 1000 }))
      for (const { Key, Size } of page.Contents ?? []) found.set(Key, Size ?? 0)
      if (!page.IsTruncated) break
      token = page.NextContinuationToken
    }
    keys = found; used = [...found.values()].reduce((sum, size) => sum + size, 0)
  })().catch(error => { scanning = null; throw error })
  const running = new Map()
  const upload = ({ key, body, type }) => {
    // Counted before the first byte leaves, so uploads running side by side cannot pass the limit together.
    used += body.length; keys.set(key, body.length)
    running.set(key, Promise.resolve().then(() => client.send(new PutObjectCommand({ Bucket: settings.bucket, Key: key, Body: body, ContentType: type, ContentLength: body.length })))
      .then(() => { running.delete(key) }, error => { running.delete(key); used -= body.length; keys.delete(key); throw error }))
  }
  /** Uploads what is missing side by side. All of it has to fit, or nothing is sent and the answer is null. */
  const putAll = async files => {
    await scan()
    const missing = files.filter(({ key }) => !keys.has(key)), size = missing.reduce((sum, { body }) => sum + body.length, 0)
    if (size && used + size > settings.limit) return null
    for (const file of missing) upload(file)
    // A file another caller is still sending counts as stored only once it has arrived.
    const failed = (await Promise.allSettled(files.map(({ key }) => running.get(key)))).find(({ status }) => status === 'rejected')
    if (failed) throw failed.reason
    return missing.length
  }
  return {
    name: settings.name, limit: settings.limit, putAll,
    async has(key) { await scan(); return keys.has(key) },
    async usage() { await scan(); return { bytes: used, files: keys.size, limit: settings.limit } },
    async fits(bytes) { await scan(); return used + bytes <= settings.limit },
    async put(key, body, type) {
      const sent = await putAll([{ key, body, type }])
      if (sent === null) throw new Error(`Storage ${settings.name} would pass its free allowance`)
      return sent > 0
    },
    async get(key) { const { Body } = await client.send(new GetObjectCommand({ Bucket: settings.bucket, Key: key })); return Buffer.from(await Body.transformToByteArray()) },
  }
}

/** Puts a set of files that belong together into the first store with room for all of them. */
export async function putTogether(stores, files) {
  for (const store of stores) if (await store.putAll(files) !== null) return store.name
  throw Object.assign(new Error('Every configured storage is full'), { code: 'STORAGE_FULL' })
}
