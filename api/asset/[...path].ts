/**
 * Vercel Function: private Cloudflare R2 asset proxy
 *
 * Public route:
 *   GET /assets/items/<variant>/<sha256>.webp
 *
 * Internal route:
 *   GET /api/asset/<variant>/<sha256>.webp
 *
 * R2 credentials remain server-side only.
 *
 * A picture that R2 does not hold is read from Oracle, when Oracle is configured.
 *
 * The picture itself is the answer, not a signed R2 address. A signed address is
 * different every time, so Vercel could not keep the picture for the next visitor.
 */

import {
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'

const ASSET_RE =
  /^(?:\/api\/asset\/|\/assets\/items\/)(thumbnails|cards|detail)\/([a-f0-9]{64}\.webp)$/
// File names carry a content hash, so a stored copy never goes out of date. The
// browser still drops it after a day, because a picture may have to be withdrawn.
const BROWSER_SECONDS = 86400
const CDN_SECONDS = 2592000

function assetKey(
  pathname: string,
): { variant: string; filename: string } | null {
  const match = ASSET_RE.exec(pathname)
  if (!match) return null
  return {
    variant: match[1],
    filename: match[2],
  }
}

let client: S3Client | undefined

/** One client per instance, so requests share open connections to R2. */
function getR2Client(): S3Client | null {
  const endpoint = process.env.R2_ENDPOINT
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null
  }

  client ??= new S3Client({
    region: 'auto',
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  })
  return client
}

let oracle: S3Client | undefined

/** The second store, or null until every setting is present. */
function getOracleStore(): { client: S3Client; bucket: string } | null {
  const endpoint = process.env.OCI_ENDPOINT
  const accessKeyId = process.env.OCI_ACCESS_KEY_ID
  const secretAccessKey = process.env.OCI_SECRET_ACCESS_KEY
  const bucket = process.env.OCI_BUCKET
  const region = process.env.OCI_REGION

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket || !region) {
    return null
  }

  oracle ??= new S3Client({
    region,
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
    // Oracle does not know the checksums that the SDK adds by default.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
  return { client: oracle, bucket }
}

/** An answer that no cache may keep. */
function failure(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

function pictureHeaders(
  filename: string,
  object: { ContentLength?: number; ETag?: string },
): Headers {
  const headers = new Headers({
    'Content-Type': 'image/webp',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': `public, max-age=${BROWSER_SECONDS}`,
    'Vercel-CDN-Cache-Control': `public, max-age=${CDN_SECONDS}`,
    // To withdraw one picture, delete it from R2, then purge its own tag.
    'Vercel-Cache-Tag': `item-assets,item-asset-${filename.replace('.webp', '')}`,
  })
  if (object.ContentLength !== undefined) {
    headers.set('Content-Length', String(object.ContentLength))
  }
  if (object.ETag) headers.set('ETag', object.ETag)
  return headers
}

async function readPicture(
  store: S3Client,
  bucket: string,
  key: string,
  filename: string,
  method: string,
): Promise<Response> {
  const object = { Bucket: bucket, Key: key }

  if (method === 'HEAD') {
    const head = await store.send(new HeadObjectCommand(object))
    return new Response(null, {
      headers: pictureHeaders(filename, head),
    })
  }

  const result = await store.send(new GetObjectCommand(object))
  if (!result.Body) throw new Error('Image body missing')
  // Read it whole first: a download that breaks off must not be stored.
  const body = await result.Body.transformToByteArray()
  return new Response(new Uint8Array(body), {
    headers: pictureHeaders(filename, result),
  })
}

function isMissing(error: unknown): boolean {
  return (error as { $metadata?: { httpStatusCode?: number } } | null)
    ?.$metadata?.httpStatusCode === 404
}

function storageError(store: string, key: string, error: unknown): Response {
  const message =
    error instanceof Error
      ? error.message
      : String(error)

  console.error(
    `[${store}] ${key}: ${message}`,
  )

  return failure(502, 'Storage unavailable')
}

async function handler(
  req: Request,
): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET, HEAD',
      },
    })
  }

  const bucket = process.env.R2_BUCKET
  const r2 = getR2Client()

  if (!bucket || !r2) {
    console.error('[asset-r2] storage not configured')
    return failure(503, 'Storage not configured')
  }

  const url = new URL(req.url)
  const parsed = url.pathname === '/api/asset/[...path]'
    ? assetKey(`/api/asset/${url.searchParams.get('variant') ?? ''}/${url.searchParams.get('file') ?? ''}`)
    : assetKey(url.pathname)

  if (!parsed) return failure(404, 'Not Found')

  const key = `items/${parsed.variant}/${parsed.filename}`

  try {
    return await readPicture(r2, bucket, key, parsed.filename, req.method)
  } catch (error: unknown) {
    if (!isMissing(error)) return storageError('asset-r2', key, error)
    // A wrong bucket name must not send every picture to Oracle, which allows few reads.
    if ((error as Error).name === 'NoSuchBucket') return failure(404, 'Not Found')
  }

  const second = getOracleStore()
  if (!second) return failure(404, 'Not Found')

  try {
    return await readPicture(second.client, second.bucket, key, parsed.filename, req.method)
  } catch (error: unknown) {
    return isMissing(error)
      ? failure(404, 'Not Found')
      : storageError('asset-oracle', key, error)
  }
}

// A default function is a Node (req, res) handler on Vercel. Opt into Web APIs.
export default { fetch: handler }
