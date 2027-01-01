import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { download, latestVersion, readTarball, readVersion, sourcePackage } from '../../scripts/live/source.mjs'

/** A minimal .tgz: one 512-byte header for each file, then its bytes, padded to 512. */
function archive(files) {
  const blocks = files.flatMap(({ name, prefix = '', body }) => {
    const header = Buffer.alloc(512), bytes = Buffer.from(body)
    header.write(name, 0); header.write(`${bytes.length.toString(8).padStart(11, '0')}\0`, 124); header.write(prefix, 345)
    return [header, bytes, Buffer.alloc((512 - bytes.length % 512) % 512)]
  })
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]))
}
const integrityOf = bytes => `sha512-${createHash('sha512').update(bytes).digest('base64')}`
const answer = (body, { ok = true, status = 200, type = 'application/json' } = {}) => ({ ok, status, headers: new Map([['content-type', type]]), arrayBuffer: async () => Buffer.from(body) })
const data = { items: { items: [{ name: 'Mũ thử' }] } }
const packed = archive([{ name: 'package/package.json', body: '{}' }, { name: sourcePackage.file, body: JSON.stringify(data) }, { name: 'package/readme.md', body: 'x'.repeat(513) }])

test('the package is read only when it matches its published checksum', async () => {
  const fetcher = async () => answer(packed)
  assert.deepEqual(await readVersion({ integrity: integrityOf(packed), tarball: 'https://fixture.test/a.tgz' }, { fetcher }), data)
  const changed = Buffer.from(packed); changed[changed.length - 1] ^= 1
  await assert.rejects(readVersion({ integrity: integrityOf(packed), tarball: 'https://fixture.test/a.tgz' }, { fetcher: async () => answer(changed) }), /does not match its published checksum/)
  await assert.rejects(readVersion({ integrity: integrityOf(Buffer.from('other')), tarball: 'https://fixture.test/a.tgz' }, { fetcher }), /does not match its published checksum/)
})

test('the tarball reader finds one file by its whole path', () => {
  const tar = archive([{ name: 'a.json', body: 'first' }, { name: 'empty', body: '' }, { name: 'b.json', prefix: 'package/deep', body: 'second' }, { name: 'full', body: 'y'.repeat(512) }, { name: 'last', body: 'third' }])
  assert.equal(readTarball(tar, 'a.json').toString(), 'first')
  assert.equal(readTarball(tar, 'package/deep/b.json').toString(), 'second')
  assert.equal(readTarball(tar, 'last').toString(), 'third', 'a file of exactly one block is stepped over')
  for (const missing of ['b.json', 'a', 'package/a.json']) assert.throws(() => readTarball(tar, missing), /The package has no/)
  assert.throws(() => readTarball(Buffer.from('not a package'), 'a.json'))
})

test('a listing from another address, or without a real version and checksum, is refused', async () => {
  const good = { version: '1.2.3', dist: { integrity: integrityOf(packed), tarball: 'https://registry.npmjs.org/skygame-data/-/skygame-data-1.2.3.tgz' } }
  const read = listing => latestVersion({ fetcher: async () => answer(JSON.stringify(listing)) })
  assert.deepEqual(await read(good), { version: '1.2.3', integrity: good.dist.integrity, tarball: good.dist.tarball })
  for (const bad of [{ ...good, version: '1.2.3-beta' }, { ...good, version: '1.2.3\nchanged=true' }, { ...good, dist: { ...good.dist, tarball: 'https://example.org/skygame-data-1.2.3.tgz' } }, { ...good, dist: { ...good.dist, integrity: 'sha1-abc' } }, { version: '1.2.3' }])
    await assert.rejects(read(bad), /Unexpected package listing/)
})

test('a download gives up at once on a refusal and on a file that is too large', async () => {
  let calls = 0
  await assert.rejects(download('https://fixture.test/x', { fetcher: async () => { calls++; return answer('', { ok: false, status: 404 }) } }), /HTTP 404/)
  await assert.rejects(download('https://fixture.test/x', { limit: 3, fetcher: async () => { calls++; return answer('four') } }), /Too large/)
  assert.equal(calls, 2)
})
