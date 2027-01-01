import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3'
import sharp from 'sharp'
import { backup, listOriginals, maxRequests, requestsFor } from '../../scripts/live/backup.mjs'
import { addPictures, assetKey } from '../../scripts/live/media.mjs'
import { limits, openStore, putTogether, storeSettings } from '../../scripts/live/store.mjs'

const pause = () => new Promise(resolve => globalThis.setTimeout(resolve, 2))
/** Stands in for the S3 client and remembers what it was asked. `refuse` may throw for one key. */
function fakeClient({ stored = {}, pageSize = 1000, refuse = () => {} } = {}) {
  const objects = new Map(Object.entries(stored)), log = { lists: 0, puts: [], running: 0, most: 0 }
  return { objects, log, async send(command) {
    const { input } = command
    if (command instanceof ListObjectsV2Command) {
      log.lists++
      const from = Number(input.ContinuationToken ?? 0), all = [...objects], page = all.slice(from, from + pageSize), more = from + pageSize < all.length
      await pause()
      return { Contents: page.map(([Key, body]) => ({ Key, Size: body.length })), IsTruncated: more, NextContinuationToken: more ? String(from + pageSize) : undefined }
    }
    if (command instanceof PutObjectCommand) {
      log.puts.push(input.Key); log.running++; log.most = Math.max(log.most, log.running)
      try { await pause(); refuse(input.Key); objects.set(input.Key, input.Body) } finally { log.running-- }
      return {}
    }
    assert.ok(command instanceof GetObjectCommand)
    return { Body: { transformToByteArray: async () => objects.get(input.Key) } }
  } }
}
const open = (client, limit, name = 'r2') => openStore({ name, bucket: 'fixture', limit }, client)
const group = (id, size = 10) => ['thumbnails', 'cards', 'detail'].map(variant => ({ key: `items/${variant}/${id}.webp`, type: 'image/webp', body: Buffer.alloc(size, id) }))
const bytesIn = client => [...client.objects.values()].reduce((sum, body) => sum + body.length, 0)

test('the sizes of one picture go up side by side, and the store is listed once', async () => {
  const client = fakeClient({ stored: { a: Buffer.alloc(5), b: Buffer.alloc(5), c: Buffer.alloc(5) }, pageSize: 2 }), store = open(client, 1000)
  assert.equal(await putTogether([store], group('1')), 'r2')
  assert.equal(client.log.most, 3)
  await Promise.all([store.has('a'), store.fits(1), putTogether([store], group('2'))])
  assert.equal(client.log.lists, 2, 'two pages, read one time')
  assert.deepEqual(await store.usage(), { bytes: 75, files: 9, limit: 1000 })
  assert.deepEqual([await store.has('c'), await store.has('d')], [true, false])
  assert.deepEqual(await store.get('items/cards/1.webp'), Buffer.alloc(10, '1'))
})

test('pictures uploaded at the same moment never pass the limit together', async () => {
  const client = fakeClient({ stored: { old: Buffer.alloc(5) } }), store = open(client, 100)
  const results = await Promise.allSettled(Array.from({ length: 20 }, (_, index) => putTogether([store], group(String(index)))))
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 3)
  for (const { status, reason } of results) if (status === 'rejected') assert.equal(reason.code, 'STORAGE_FULL')
  assert.equal(bytesIn(client), 95)
  assert.equal(client.log.puts.length, 9, 'no picture was left half stored')
  assert.equal(client.log.lists, 1)
  await assert.rejects(store.put('big', Buffer.alloc(6)), /would pass its free allowance/)
  assert.equal(await store.put('small', Buffer.alloc(5)), true)
  assert.equal(await store.put('small', Buffer.alloc(5)), false)
})

test('a picture goes to the second store as a whole when the first has no room for all of it', async () => {
  const first = fakeClient({ stored: { old: Buffer.alloc(75) } }), second = fakeClient(), stores = [open(first, 100), open(second, 100, 'oracle')]
  assert.equal(await putTogether(stores, group('1')), 'oracle')
  assert.deepEqual([first.log.puts, second.log.puts.length], [[], 3])
  assert.equal(await putTogether(stores, group('2', 8)), 'r2')
  await assert.rejects(putTogether(stores, group('3', 30)), { code: 'STORAGE_FULL' })
  assert.equal(await putTogether(stores, group('2', 8)), 'r2', 'a stored picture needs no room')
  assert.equal(first.log.puts.length, 3)
})

test('a failed upload gives its room back, and nobody counts it as stored', async () => {
  let broken = true
  const client = fakeClient({ refuse: key => { if (broken && key.includes('cards')) throw new Error('No answer') } }), store = open(client, 30)
  const results = await Promise.allSettled([putTogether([store], group('1')), putTogether([store], group('1'))])
  assert.deepEqual(results.map(({ status }) => status), ['rejected', 'rejected'], 'the second caller waited for the same upload')
  assert.equal(client.log.running, 0, 'nothing is still on its way')
  assert.equal((await store.usage()).bytes, 20)
  broken = false
  assert.equal(await putTogether([store], group('1')), 'r2')
  assert.deepEqual(client.log.puts.slice(3), ['items/cards/1.webp'], 'only the missing size is sent again')
})

test('a failed listing is tried again', async () => {
  const client = fakeClient(), send = client.send
  client.send = async () => { client.send = send; throw new Error('No answer') }
  const store = open(client, 100)
  await assert.rejects(store.has('a'), /No answer/)
  assert.equal(await store.has('a'), false)
})

test('a store is used only when it is fully set up', () => {
  const r2 = { R2_ENDPOINT: 'https://r2.test', R2_ACCESS_KEY_ID: 'a', R2_SECRET_ACCESS_KEY: 'b', R2_BUCKET: 'c' }, oracle = { OCI_ENDPOINT: 'https://oracle.test', OCI_ACCESS_KEY_ID: 'a', OCI_SECRET_ACCESS_KEY: 'b', OCI_BUCKET: 'c', OCI_REGION: 'ap-fixture-1' }
  assert.deepEqual(storeSettings({}), []); assert.deepEqual(storeSettings({ R2_ENDPOINT: '', R2_BUCKET: ' ' }), [], 'GitHub passes a missing secret as empty text')
  assert.deepEqual(storeSettings({ ...oracle, ...r2 }).map(({ name, region, limit }) => [name, region, limit]), [['r2', 'auto', limits.r2], ['oracle', 'ap-fixture-1', limits.oracle]])
  assert.ok(limits.r2 < 10e9 && limits.oracle < 20e9, 'both stop before the free allowance')
  for (const key of Object.keys(r2)) assert.throws(() => storeSettings({ ...r2, [key]: '' }), /r2 is only partly configured/, key)
  for (const key of Object.keys(oracle)) assert.throws(() => storeSettings({ ...oracle, [key]: '' }), /oracle is only partly configured/, key)
  assert.throws(() => storeSettings({ ...r2, R2_ENDPOINT: 'http://r2.test' }), /must use HTTPS/)
})

const picture = (colour, alpha = 1) => sharp({ create: { width: 600, height: 300, channels: 4, background: { ...colour, alpha } } }).png().toBuffer()
const red = await picture({ r: 200, g: 0, b: 0 }), blue = await picture({ r: 0, g: 0, b: 200 }, .5)
const wikiAddress = name => `https://static.wikia.nocookie.net/sky-children-of-the-light/images/a/ab/${name}/revision/latest?cb=1`
function fetcherFor(files, asked = []) {
  return async address => {
    asked.push(address)
    const body = files[/\/ab\/([^/]+)/.exec(address)[1]]
    return { ok: Boolean(body), status: body ? 200 : 404, headers: new Map([['content-type', 'image/png']]), arrayBuffer: async () => body }
  }
}

test('new pictures are stored in three sizes with their original, and one failure stops nothing', async () => {
  const r2 = fakeClient(), oracle = fakeClient(), asked = []
  const addresses = new Map(['Red.png', 'Same red.png', 'Blue.png', 'Gone.png', 'Page.png'].map(file => [file, wikiAddress(file.replace(' ', '_'))]))
  const { added, failed, full } = await addPictures(addresses, [open(r2, 1e6), open(oracle, 1e6, 'oracle')], { fetcher: fetcherFor({ 'Red.png': red, 'Same_red.png': red, 'Blue.png': blue, 'Page.png': Buffer.from('<html></html>') }, asked) })
  assert.equal(full, false)
  assert.deepEqual(failed.map(({ file }) => file).sort(), ['Gone.png', 'Page.png'])
  assert.deepEqual(Object.keys(added).sort(), ['Blue.png', 'Red.png', 'Same red.png'])
  assert.deepEqual(added['Red.png'], added['Same red.png'])
  const { hash, ...size } = added['Blue.png']
  assert.deepEqual(size, { width: 600, height: 300, alpha: true })
  assert.deepEqual([...r2.objects.keys()].filter(key => key.includes(hash)).sort(), ['cards', 'detail', 'thumbnails'].map(variant => assetKey(hash, variant)))
  const widths = await Promise.all(['thumbnails', 'cards', 'detail'].map(async variant => (await sharp(r2.objects.get(assetKey(hash, variant))).metadata()).width))
  assert.deepEqual(widths, [256, 512, 600], 'a picture is never made larger')
  assert.equal(r2.log.puts.length, 6, 'the same picture under two names is stored once')
  assert.deepEqual([...oracle.objects.keys()].sort(), [red, blue].map(body => `originals/${createHash('sha256').update(body).digest('hex')}.png`).sort())
  assert.ok(asked.every(address => address.endsWith('&format=original')))
})

test('full stores are reported, and a full archive does not hold a picture back', async () => {
  const addresses = new Map([['Red.png', wikiAddress('Red.png')]]), fetcher = fetcherFor({ 'Red.png': red })
  const stopped = await addPictures(addresses, [open(fakeClient(), 10)], { fetcher })
  assert.deepEqual([stopped.full, stopped.added, stopped.failed.length], [true, {}, 1])
  const archive = fakeClient(), kept = await addPictures(addresses, [open(fakeClient(), 1e6), open(archive, 10, 'oracle')], { fetcher })
  assert.deepEqual([kept.full, Object.keys(kept.added), archive.log.puts], [false, ['Red.png'], []])
})

test('the backup copies each original once, checks it, and stops before the limit', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'sky-originals-'))
  t.after(() => rm(folder, { recursive: true }))
  const bodies = Array.from({ length: 30 }, (_, index) => Buffer.alloc(10, index + 1)), nameOf = body => `${createHash('sha256').update(body).digest('hex')}.webp`
  await Promise.all(bodies.map(body => writeFile(join(folder, nameOf(body)), body)))
  await writeFile(join(folder, `${'0'.repeat(64)}.png`), 'another picture'); await writeFile(join(folder, 'notes.txt'), 'x')
  const { files, ignored } = await listOriginals(folder)
  assert.deepEqual([files.length, ignored], [31, 1])

  const client = fakeClient({ stored: { [`originals/${nameOf(bodies[0])}`]: bodies[0] } }), said = []
  const result = await backup(open(client, 1000, 'oracle'), files, { say: text => said.push(text) })
  assert.deepEqual([result.sent, result.skipped, result.wrong, result.failed, result.left], [29, 1, [`originals/${'0'.repeat(64)}.png`], [], 0])
  assert.ok(client.log.most > 1 && client.log.most <= 8, 'side by side, but never more than eight')
  assert.match(said[0], /còn 30 ảnh\. Cần khoảng 31 lượt gọi/)
  assert.ok([...client.objects.keys()].every(key => /^originals\/[a-f0-9]{64}\.webp$/.test(key)))

  const small = fakeClient(), part = await backup(open(small, 55, 'oracle'), files.slice(1))
  assert.equal(part.full, true); assert.equal(bytesIn(small), 50); assert.equal(part.left, 25)
  const down = fakeClient({ refuse: () => { throw new Error('No answer') } }), failed = await backup(open(down, 1000, 'oracle'), files.slice(1))
  assert.ok(down.log.puts.length < 30 && failed.failed.length >= 5, 'a store that is down is not asked for every file')
})

test('the backup refuses a run that needs too many requests', async () => {
  const client = fakeClient(), files = Array.from({ length: maxRequests }, (_, index) => ({ key: `originals/${index}`, hash: '', path: '' }))
  await assert.rejects(backup(open(client, 1e9, 'oracle'), files, { read: () => assert.fail('nothing may be read') }), /quá mức 30000/)
  assert.deepEqual(client.log.puts, [])
  assert.deepEqual([requestsFor(0), requestsFor(5, 1000), requestsFor(5, 1001)], [1, 6, 7])
  assert.ok(maxRequests < 50000)
})
