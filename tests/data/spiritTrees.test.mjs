import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import release from '../../data/public/sky-spirit-trees-v1-bd29139e92f9/trees.json' with { type: 'json' }
import { pinnedArchive as archive } from '../../src/data/archive/archive.ts'
import { above, layoutTree, pathTo, paymentOf, toBuy, totalOf, validateSpiritTrees } from '../../src/data/spiritTrees/model.ts'
import { ownerByItem, priceCorrections, treeSpiritById, treeSpirits, treesManifest } from '../../src/data/spiritTrees/trees.ts'
import { createSpiritMarkStorage, spiritMarksKey, toggleOwned, toggleWanted } from '../../src/features/spirits/marks.ts'
import { treeSample } from '../../src/features/spirits/sourceSamples.ts'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const spirit = name => treeSpirits.find(value => value.name === name)
const treeOf = (name, variant) => spirit(name).trees.find(tree => tree.variant === variant)
const amounts = nodes => Object.fromEntries(totalOf(nodes).map(({ currency, amount }) => [currency, amount]))
const bookworm = treeOf('Timid Bookworm', 'return'), CAPE = 'tsa-cosmetic-694'

test('the published trees are the checksummed, attributed release', () => {
  assert.equal(createHash('sha256').update(read(`data/public/${treesManifest.dataVersion}/trees.json`)).digest('hex'), treesManifest.dataset.sha256)
  assert.ok(treesManifest.dataVersion.endsWith(treesManifest.source.revision.slice(0, 12)))
  const license = read('public/licenses/sky-spirit-trees.txt')
  for (const value of [treesManifest.source.revision, 'Jiralite', 'Permission is hereby granted']) assert.ok(license.includes(value), value)
  const trees = treeSpirits.flatMap(value => value.trees)
  assert.deepEqual([treeSpirits.length, trees.length, trees.flatMap(({ nodes }) => nodes).length], [218, 338, 3714])
})

test('tree validation fails closed on broken identity, shape and ownership', () => {
  const broken = change => { const copy = globalThis.structuredClone(release); change(copy.spirits); return validateSpiritTrees(copy).valid }
  assert.equal(broken(() => {}), true)
  const at = release.spirits.findIndex(({ name }) => name === 'Timid Bookworm')
  for (const change of [
    spirits => { spirits[1].id = spirits[0].id }, spirits => { spirits[at].realm = 'hidden-forest' }, spirits => { spirits[at].trees[1].variant = spirits[at].trees[0].variant },
    spirits => { spirits[at].trees[0].nodes[2].parentId = 'missing' }, spirits => { spirits[at].trees[0].nodes[2].parentId = null }, spirits => { spirits[at].trees[0].nodes[1].parentId = spirits[at].trees[0].nodes[3].id },
    spirits => { spirits[at].trees[0].nodes[1].itemId = spirits[at].trees[0].nodes[0].itemId }, spirits => { spirits[at].trees[0].nodes[1].itemId = spirits[at + 1].trees[0].nodes[0].itemId },
    spirits => { spirits[at].trees[0].nodes[1].costs = [{ currency: 'candles', amount: 0 }] }, spirits => { spirits[at].trees[0].nodes = [] },
  ]) assert.equal(broken(change), false, String(change))
  assert.equal(validateSpiritTrees({ ...release, fixture: true }).valid, false)
})

test('every spirit that ever returned opens as a tree with its returning prices', () => {
  const returned = new Set(archive.visits.flatMap(({ spiritIds }) => spiritIds))
  assert.ok(returned.size > 90)
  for (const id of returned) assert.ok(treeSpiritById.get(id)?.trees.some(({ variant, nodes }) => variant === 'return' && totalOf(nodes).length), id)
})

test('an item costs itself plus everything below it, and never a side branch', () => {
  assert.deepEqual(amounts(bookworm.nodes), { candles: 140, ascendedCandles: 2 })
  assert.deepEqual(amounts(pathTo(bookworm, CAPE)), { candles: 80, ascendedCandles: 2 })
  assert.deepEqual(pathTo(bookworm, 'missing'), [])
  const bottom = bookworm.nodes[0].itemId
  assert.equal(above(bookworm, bottom).length, bookworm.nodes.length)
  assert.deepEqual(above(bookworm, CAPE).map(({ itemId }) => itemId), [CAPE])
  for (const { trees } of treeSpirits) for (const tree of trees) assert.deepEqual(amounts(toBuy(tree, new Set(tree.nodes.map(({ itemId }) => itemId)), new Set())), amounts(tree.nodes))
})

test('two wanted items share their path once, and owned items cost nothing', () => {
  const hair = bookworm.nodes.find(({ type }) => type === 'hair').itemId
  assert.deepEqual(amounts(toBuy(bookworm, new Set([hair, CAPE]), new Set())), { candles: 122, ascendedCandles: 2 })
  const owned = new Set(pathTo(bookworm, CAPE).slice(0, -1).map(({ itemId }) => itemId))
  assert.deepEqual(amounts(toBuy(bookworm, new Set([CAPE]), owned)), { candles: 70 })
  assert.deepEqual(toBuy(bookworm, new Set([CAPE]), new Set([CAPE])), [])
})

test('newer trees open by friendship, so an item there brings no others with it', () => {
  const tree = treeOf('Butterfly Charmer', 'standard')
  assert.equal(tree.layout, 'tiers')
  for (const { itemId } of tree.nodes) assert.equal(pathTo(tree, itemId).length, 1)
})

test('ticking adds a path, unticking removes what depends on it, owning settles both', () => {
  const none = { wanted: [], owned: [] }, second = pathTo(bookworm, CAPE)[1].itemId
  const wanted = toggleWanted(none, bookworm, CAPE, false)
  assert.deepEqual(wanted, { wanted: [CAPE], owned: [] })
  assert.deepEqual(toggleWanted(wanted, bookworm, second, true), none, 'an item on the path takes the cape with it')
  const owned = toggleOwned(wanted, bookworm, CAPE)
  assert.deepEqual([owned.wanted, owned.owned.length], [[], pathTo(bookworm, CAPE).length])
  assert.deepEqual(toggleOwned(owned, bookworm, second).owned, [bookworm.nodes[0].itemId])
})

test('marks are kept on the device and damaged ones are refused', () => {
  const kept = new Map(), device = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, value) }, removeItem: key => { kept.delete(key) } }
  // A new reader each time stands for the next visit to the page.
  const visit = () => createSpiritMarkStorage(() => device)
  assert.deepEqual(visit().read().value, { wanted: [], owned: [] })
  visit().write({ wanted: [CAPE], owned: [] })
  assert.deepEqual(visit().read().value, { wanted: [CAPE], owned: [] })
  for (const value of [{ wanted: ['<script>'], owned: [] }, { wanted: [CAPE, CAPE], owned: [] }, { wanted: [] }]) {
    kept.set(spiritMarksKey, JSON.stringify({ version: 1, value }))
    assert.deepEqual(visit().read().value, { wanted: [], owned: [] })
  }
})

test('no two items of a tree are drawn on top of each other', () => {
  for (const { name, trees } of treeSpirits) for (const tree of trees) {
    const { nodes, rows, links } = layoutTree(tree), columns = [[], [], []]
    for (const { column, row } of nodes) { assert.ok(row >= 0 && row < rows, name); columns[column].push(row) }
    for (const column of columns) { column.sort((a, b) => a - b); for (let at = 1; at < column.length; at++) assert.ok(column[at] - column[at - 1] >= 1, `${name} ${tree.variant}`) }
    assert.equal(links.length, tree.layout === 'tiers' ? 0 : nodes.length - 1, name)
    for (const { from, to } of links) assert.ok(to.row > from.row, name)
  }
})

test('a corrected price replaces the published one in one tree only, and says why', () => {
  for (const { itemId, variant, costs, sourceUrl } of priceCorrections) {
    const owner = ownerByItem.get(itemId), published = release.spirits.find(({ id }) => id === owner.id).trees.find(tree => tree.variant === variant).nodes.find(entry => entry.itemId === itemId)
    assert.notDeepEqual(published.costs, costs, 'drop the correction once the source agrees')
    assert.deepEqual(owner.trees.find(tree => tree.variant === variant).nodes.find(entry => entry.itemId === itemId).costs, costs)
    assert.match(sourceUrl, /^https:\/\//)
  }
  assert.deepEqual(amounts(treeOf('Ceasing Commodore', 'return').nodes).candles, 168)
})

test('an item without a price says how it is obtained', () => {
  assert.equal(paymentOf(bookworm.nodes[0], bookworm, 'seasonal'), 'memory')
  const season = treeOf('Timid Bookworm', 'seasonal')
  assert.equal(paymentOf(season.nodes.find(({ itemId }) => itemId === CAPE), season, 'seasonal'), 'pass')
})

test('the trees agree with the earlier reviewed Wiki sample, price by price', () => {
  const currency = { C: 'candles', H: 'hearts', AC: 'ascendedCandles' }
  const prices = list => list.map(costs => costs.map(cost => `${cost.amount} ${cost.currency}`).join()).sort()
  const reviewed = treeSample.nodes.map(({ costs }) => costs.map(cost => ({ amount: cost.amount, currency: currency[cost.sourceCurrencyLabel] })))
  assert.deepEqual(prices(treeOf(treeSample.spiritName, 'standard').nodes.map(({ costs }) => costs)), prices(reviewed))
})
