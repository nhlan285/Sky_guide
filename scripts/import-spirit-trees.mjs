import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fetchPinned } from './tsa/fetch.mjs'
import { repository } from './tsa/source.mjs'
import { normalizeTrees, treesRevision, treesVersion } from './archive/trees.mjs'
import { validateSpiritTrees } from '../src/data/spiritTrees/model.ts'

// Friendship trees and prices of every spirit: K15 at the revision the archive
// already pins. A failure leaves the published release untouched.
// First capture time, retained when this immutable release is reproduced.
const generatedAt = '2026-12-26T08:30:00Z'
const root = resolve(import.meta.dirname, '..'), target = join(root, 'data/public', treesVersion), stage = join(root, '.catalogue-stage', treesVersion)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

const { sources, paths } = await fetchPinned({ revision: treesRevision, cache: join(tmpdir(), `sky-guide-tsa-${treesRevision.slice(0, 7)}`), minimum: 220, select: path => path === 'packages/utility/LICENSE' ||
  /^packages\/utility\/source\/(cosmetics|season|friendship-tree|locales\/en-gb|utility\/spirits|kingdom\/seasons\/.+|kingdom\/realms\/[^/]+\/spirits\/[^/]+)\.ts$/.test(path) })
const release = { schemaVersion: 1, dataVersion: treesVersion, generatedAt, sourceIds: ['K15'], fixture: false, spirits: normalizeTrees(sources) }
const checked = validateSpiritTrees(release)
if (!checked.valid) throw new Error(`Invalid spirit trees: ${JSON.stringify(checked.errors.slice(0, 5))}`)

const bytes = JSON.stringify(release) + '\n'
const trees = release.spirits.flatMap(spirit => spirit.trees)
const manifest = JSON.stringify({ schemaVersion: 1, dataVersion: treesVersion, generatedAt, dataset: { path: 'trees.json', sha256: digest(bytes) },
  source: { sourceId: 'K15', repository, revision: treesRevision, license: 'MIT', files: paths.length, treeSha256: digest(JSON.stringify(paths)) },
  counts: { spirits: release.spirits.length, trees: trees.length, nodes: trees.reduce((sum, tree) => sum + tree.nodes.length, 0) } }, null, 2) + '\n'
const files = { 'trees.json': bytes, 'manifest.json': manifest }
await mkdir(stage, { recursive: true })
for (const [path, content] of Object.entries(files)) await writeFile(join(stage, path), content)
let published
try { published = await readFile(join(target, 'manifest.json'), 'utf8') } catch { /* First publication. */ }
if (published) {
  for (const [path, content] of Object.entries(files)) if (await readFile(join(target, path), 'utf8') !== content) throw new Error('Immutable release differs: pin a new revision or bump the tree version before publishing changes.')
} else await rename(stage, target)
await writeFile(join(root, 'public/licenses/sky-spirit-trees.txt'), `Friendship trees and prices\n\nThatSkyApplication packages/utility\nUpstream: https://github.com/${repository}\nRevision: ${treesRevision}\nAdapted tree layouts, prices and English labels; no upstream media.\n\n${sources.get('packages/utility/LICENSE')}`)
process.stdout.write(`${manifest}${bytes.length} bytes\n`)
