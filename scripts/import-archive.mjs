import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fetchPinned, get } from './tsa/fetch.mjs'
import { repository } from './tsa/source.mjs'
import { archiveRevision, archiveVersion, crossCheckArchive, normalizeArchive } from './archive/normalize.mjs'
import { validateArchive } from '../src/data/archive/model.ts'

// Season, event and visit history: K15 pinned by commit, cross-checked against
// K17 pinned by package version and checksum. A failure leaves the release untouched.
const crossCheck = { package: 'skygame-data', version: '1.5.13', repository: 'Silverfeelin/SkyGame-Data', revision: '3cb99790b5fcc56b4a620a0d597db35327c3d01f',
  url: 'https://unpkg.com/skygame-data@1.5.13/assets/everything.json', sha256: '865a0f78ca3703b4693c70ea8c99b61ab560f96959842cc9c0e208489c7f1cda' }
// First capture time, retained when this immutable release is reproduced.
const generatedAt = '2026-12-24T07:08:37Z'
const root = resolve(import.meta.dirname, '..'), target = join(root, 'data/public', archiveVersion), stage = join(root, '.catalogue-stage', archiveVersion)
const cache = join(tmpdir(), `sky-guide-tsa-${archiveRevision.slice(0, 7)}`)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

const { sources, paths } = await fetchPinned({ revision: archiveRevision, cache, minimum: 250, select: path => path === 'packages/utility/LICENSE' ||
  /^packages\/utility\/source\/(season|locales\/en-gb|utility\/(spirits|event)|events\/.+|kingdom\/seasons\/.+)\.ts$/.test(path) })
const cachedOther = join(cache, `${crossCheck.package}-${crossCheck.version}.json`)
let other
try { other = await readFile(cachedOther) } catch { /* Cache miss. */ }
if (!other || digest(other) !== crossCheck.sha256) {
  other = await get(crossCheck.url)
  if (digest(other) !== crossCheck.sha256) throw new Error('Cross-check package differs from the reviewed bytes')
  await writeFile(cachedOther, other)
}
const { archive, unmatched } = crossCheckArchive(normalizeArchive(sources), JSON.parse(other.toString('utf8')))
const release = { schemaVersion: 1, dataVersion: archiveVersion, generatedAt, sourceIds: ['K15', 'K17'], fixture: false, ...archive }
const checked = validateArchive(release)
if (!checked.valid) throw new Error(`Invalid archive: ${JSON.stringify(checked.errors.slice(0, 5))}`)

const bytes = JSON.stringify(release) + '\n'
const tally = records => records.reduce((sum, { crossCheck: result }) => ({ ...sum, [result]: (sum[result] ?? 0) + 1 }), {})
const manifest = JSON.stringify({ schemaVersion: 1, dataVersion: archiveVersion, generatedAt, dataset: { path: 'archive.json', sha256: digest(bytes) },
  source: { sourceId: 'K15', repository, revision: archiveRevision, license: 'MIT', files: paths.length, treeSha256: digest(JSON.stringify(paths)) },
  crossCheck: { sourceId: 'K17', license: 'MIT', ...crossCheck, seasons: tally(archive.seasons), events: tally(archive.events), visits: tally(archive.visits), onlyInCrossCheck: unmatched } }, null, 2) + '\n'
const files = { 'archive.json': bytes, 'manifest.json': manifest }
await mkdir(stage, { recursive: true })
for (const [path, content] of Object.entries(files)) await writeFile(join(stage, path), content)
let published
try { published = await readFile(join(target, 'manifest.json'), 'utf8') } catch { /* First publication. */ }
if (published) {
  for (const [path, content] of Object.entries(files)) if (await readFile(join(target, path), 'utf8') !== content) throw new Error('Immutable release differs: pin a new revision or bump the archive version before publishing changes.')
} else await rename(stage, target)
const license = (await get(`https://raw.githubusercontent.com/${crossCheck.repository}/${crossCheck.revision}/LICENSE`)).toString('utf8')
await writeFile(join(root, 'public/licenses/sky-archive-sources.txt'), `Season, event and visit archive\n\nThatSkyApplication packages/utility\nUpstream: https://github.com/${repository}\nRevision: ${archiveRevision}\nAdapted dates and English labels; no upstream media.\n\n${sources.get('packages/utility/LICENSE')}\n---\n\nSkyGame-Data ${crossCheck.version} (cross-check only)\nUpstream: https://github.com/${crossCheck.repository}\nRevision: ${crossCheck.revision}\n\n${license}`)
process.stdout.write(`${manifest}\n${Object.entries(archive).map(([key, records]) => `${key}: ${records.length}`).join(', ')}; ${bytes.length} bytes\n`)
