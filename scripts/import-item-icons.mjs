import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { configuration } from './assets/config.mjs'
import { labelIcons } from './archive/icons.mjs'
import { archiveRevision } from './archive/normalize.mjs'
import { get } from './tsa/fetch.mjs'
import { catalogResult } from '../src/data/itemLookup/catalog.ts'
import { validateItemIcons } from '../src/data/itemIcons/model.ts'
import { treeSpirits } from '../src/data/spiritTrees/trees.ts'

// Says which Wiki file is each item's in-game icon and which one shows the item.
// Reads the image store on E: and K17 at the version the archive already pins.
// It downloads no image and uploads nothing.
const labels = { package: 'skygame-data', version: '1.5.13', repository: 'Silverfeelin/SkyGame-Data', revision: '3cb99790b5fcc56b4a620a0d597db35327c3d01f',
  url: 'https://unpkg.com/skygame-data@1.5.13/assets/everything.json', sha256: '865a0f78ca3703b4693c70ea8c99b61ab560f96959842cc9c0e208489c7f1cda' }
const dataVersion = `sky-item-icons-v1-${labels.revision.slice(0, 12)}`
// First capture time, retained when this immutable release is reproduced.
const generatedAt = '2026-12-26T11:30:00Z'
const root = resolve(import.meta.dirname, '..'), target = join(root, 'data/public', dataVersion), stage = join(root, '.catalogue-stage', dataVersion)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

const cache = join(tmpdir(), `sky-guide-tsa-${archiveRevision.slice(0, 7)}`), cached = join(cache, `${labels.package}-${labels.version}.json`)
let other
try { other = await readFile(cached) } catch { /* Cache miss. */ }
if (!other || digest(other) !== labels.sha256) {
  other = await get(labels.url)
  if (digest(other) !== labels.sha256) throw new Error('Label package differs from the reviewed bytes')
  await mkdir(cache, { recursive: true })
  await writeFile(cached, other)
}
const store = configuration(), mappings = join(store.metadataDir, 'mappings')
const corpus = JSON.parse(await readFile(join(mappings, 'corpus.json'), 'utf8')), shown = JSON.parse(await readFile(join(store.manifestDir, 'items.json'), 'utf8'))
const hashes = new Map(JSON.parse(await readFile(join(mappings, 'source-to-hash.json'), 'utf8')).map(({ mediaId, normalized }) => [mediaId, /\/([a-f0-9]{64})\.webp$/.exec(normalized.cards.relativePath)[1]]))
const reviewed = JSON.parse(await readFile(join(root, 'data/wiki-assets/icon-overrides.json'), 'utf8'))
if (!catalogResult.valid) throw new Error('Invalid catalogue')

const { entries } = catalogResult.value, records = corpus.records.filter(({ mediaId }) => hashes.has(mediaId))
const result = labelIcons({ entries, records, spirits: treeSpirits, other: JSON.parse(other.toString('utf8')), reviewed })
if (result.conflicts.length || result.disagreements.length) throw new Error(`Labels need a review: ${JSON.stringify([...result.conflicts, ...result.disagreements].slice(0, 5))}`)
const known = new Set(entries.map(({ id }) => id)), files = new Map(), items = {}
const keep = (file, role) => {
  const { mediaId, fileTitle, uploader } = result.held.get(file)
  files.set(mediaId, { mediaId, role, file: fileTitle.replace(/^File:/, ''), uploader: uploader || null, hash: hashes.get(mediaId) })
  return mediaId
}
// Icons that hang on an item without being its own still have to be kept out of the pictures.
for (const file of result.iconFiles) if (result.held.get(file)?.itemIds.some(id => known.has(id))) keep(file, 'icon')
for (const { id } of entries) {
  const label = result.labels.get(id)
  if (!label) { items[id] = null; continue }
  const own = new Set([shown.entries[id]?.primary, ...(shown.entries[id]?.gallery ?? [])].map(image => image?.mediaId)), picture = label.picture && result.held.get(label.picture).mediaId
  items[id] = { icon: keep(label.icon, 'icon'), picture: picture && !own.has(picture) ? keep(label.picture, 'picture') : picture, by: label.by }
}
const misplaced = Object.fromEntries(Object.entries(reviewed.misplaced).map(([id, names]) => [id, names.map(name => {
  const record = records.find(({ fileTitle }) => fileTitle === `File:${name}`)
  if (!record?.itemIds.includes(id)) throw new Error(`Not on that item: ${id} ${name}`)
  return record.mediaId
})]))
const release = { schemaVersion: 1, dataVersion, generatedAt, sourceIds: ['K01', 'K17'], fixture: false, files: [...files.values()].sort((a, b) => a.mediaId.localeCompare(b.mediaId, 'en', { numeric: true })), items, misplaced }
const checked = validateItemIcons(release)
if (!checked.valid) throw new Error(`Invalid icon labels: ${JSON.stringify(checked.errors.slice(0, 5))}`)

const bytes = JSON.stringify(release) + '\n', settled = Object.values(items).filter(Boolean)
const manifest = JSON.stringify({ schemaVersion: 1, dataVersion, generatedAt, dataset: { path: 'icons.json', sha256: digest(bytes) },
  source: { sourceId: 'K01', imageManifest: shown.version, files: records.length, rights: 'unknown' }, labels: { sourceId: 'K17', license: 'MIT', ...labels },
  counts: { items: entries.length, withIcon: settled.length, withPicture: settled.filter(({ picture }) => picture).length, icons: release.files.filter(({ role }) => role === 'icon').length,
    by: settled.reduce((sum, { by }) => ({ ...sum, [by]: (sum[by] ?? 0) + 1 }), {}) } }, null, 2) + '\n'
const output = { 'icons.json': bytes, 'manifest.json': manifest }
await mkdir(stage, { recursive: true })
for (const [path, content] of Object.entries(output)) await writeFile(join(stage, path), content)
let published
try { published = await readFile(join(target, 'manifest.json'), 'utf8') } catch { /* First publication. */ }
if (published) {
  for (const [path, content] of Object.entries(output)) if (await readFile(join(target, path), 'utf8') !== content) throw new Error('Immutable release differs: bump the icon version before publishing changes.')
} else await rename(stage, target)
process.stdout.write(`${manifest}${bytes.length} bytes\n`)
