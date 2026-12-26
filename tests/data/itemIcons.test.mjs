import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { labelIcons, wikiFile } from '../../scripts/archive/icons.mjs'
import { catalogResult } from '../../src/data/itemLookup/catalog.ts'
import { iconManifest, illustrate, isIconFile, itemIcon, itemLabels } from '../../src/data/itemIcons/icons.ts'
import { validateItemIcons } from '../../src/data/itemIcons/model.ts'
import { treeSpirits } from '../../src/data/spiritTrees/trees.ts'

const release = 'data/public/sky-item-icons-v1-3cb99790b5fc/icons.json', { entries } = catalogResult.value
const { misplaced } = JSON.parse(await readFile(release, 'utf8'))
const icon = id => itemIcon(id)?.file

test('the release matches its manifest and covers every catalogue item once', async () => {
  const bytes = await readFile(release)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), iconManifest.dataset.sha256)
  assert.deepEqual(Object.keys(itemLabels).sort(), entries.map(({ id }) => id).sort())
  const settled = entries.filter(({ id }) => itemIcon(id))
  assert.equal(settled.length, iconManifest.counts.withIcon); assert.ok(settled.length >= 1690, `${settled.length} icons`)
})
test('known items carry their own icon, never the worn picture', () => {
  assert.equal(icon('tsa-cosmetic-694'), 'Icon cape sanctuary butterfly-Morybel-0146.png')
  // Files of a second item were mapped to these three; the reviewed list settles them.
  assert.equal(icon('tsa-cosmetic-909'), 'Icon cape bloom-Morybel-0146.png')
  assert.equal(icon('tsa-cosmetic-342'), 'Meditating-Monastic-3.png')
  assert.equal(icon('tsa-cosmetic-1683'), 'Passage-Hacky-Sack-prop-icon-Morybel-0146.png')
  const warrior = entries.find(entry => /warrior of love/i.test(entry.item.name.default) && entry.category === 'hair')
  assert.match(icon(warrior.id), /icon/i)
  assert.ok(itemLabels[warrior.id].picture); assert.equal(isIconFile(itemLabels[warrior.id].picture), false)
})
test('only levels of one expression and music sheets share an icon', () => {
  const nodes = new Map(treeSpirits.flatMap(({ trees }) => trees.flatMap(tree => tree.nodes.map(node => [node.itemId, node.type])))), users = new Map()
  for (const entry of entries) { const file = itemIcon(entry.id); if (file) users.set(file.mediaId, [...(users.get(file.mediaId) ?? []), entry]) }
  const loose = [...users.values()].filter(list => list.length > 1 && !list.every(entry => ['expression', 'music-sheet'].includes(nodes.get(entry.id) ?? entry.category) || /^(duet bow|play fight)/i.test(entry.item.name.default)))
  assert.deepEqual(loose.map(list => list.map(({ id }) => id)), [])
})
test('illustrations leave icons out and start with the labelled picture', () => {
  const id = 'tsa-cosmetic-694', { icon: iconId, picture } = itemLabels[id], images = [iconId, 'wiki-file-1', picture].map(mediaId => ({ mediaId }))
  assert.deepEqual(illustrate(id, images), { main: { mediaId: picture }, extra: null, others: [{ mediaId: 'wiki-file-1' }] })
  assert.deepEqual(illustrate(id, [{ mediaId: iconId }]).main, null)
  // The sunflower cape is another item; its pictures were listed with the pink one.
  const [[bloom, wrong]] = Object.entries(misplaced).filter(([key]) => key === 'tsa-cosmetic-909')
  assert.equal(wrong.length, 4); assert.deepEqual(illustrate(bloom, wrong.map(mediaId => ({ mediaId }))).others, [])
  const labelled = Object.entries(itemLabels).find(([key, label]) => label?.picture && illustrate(key, []).extra)
  assert.equal(illustrate(labelled[0], [{ mediaId: 'wiki-file-1' }]).extra.role, 'picture')
})
test('validation refuses a worn picture as the outer image and an icon as the picture', async () => {
  const value = JSON.parse(await readFile(release, 'utf8')), id = 'tsa-cosmetic-694', extra = value.files.find(({ role }) => role === 'picture').mediaId
  const withLabel = label => validateItemIcons({ ...value, items: { ...value.items, [id]: { ...value.items[id], ...label } } }).valid
  assert.equal(withLabel({}), true)
  assert.equal(withLabel({ icon: extra }), false); assert.equal(withLabel({ icon: 'wiki-file-999999999' }), false); assert.equal(withLabel({ picture: value.items[id].icon }), false)
})

const url = file => `https://static.wikia.nocookie.net/sky-children-of-the-light/images/a/ab/${file}`
const list = items => ({ items })
const source = items => ({ items: list(items), nodes: list(items.map((item, at) => ({ guid: `n${at}`, item: item.guid, ...(items[at + 1] ? { n: `n${at + 1}` } : {}) }))), spiritTreeTiers: list([]), spiritTrees: list([{ guid: 't', node: 'n0' }]),
  spirits: list([{ guid: 's', name: 'Kind Spirit', tree: 't' }]), travelingSpirits: list([]), specialVisitSpirits: list([]), eventInstanceSpirits: list([]) })
const file = (fileTitle, ...itemIds) => ({ fileTitle: `File:${fileTitle}`, itemIds })
const node = (itemId, type, name = null, grade = null) => ({ itemId, type, name, grade })
test('labels come from declared files, then the item picture, then the same spirit; doubt stays empty', () => {
  assert.equal(wikiFile(url('Kind%20Cape_icon.png')), 'kind cape icon.png'); assert.equal(wikiFile('https://sky-planner.com/x.jpg'), null)
  const other = source([
    { guid: 'a', type: 'Cape', name: 'Kind Cape', icon: url('Cape_icon.png'), previewUrl: url('Cape_worn.png') }, { guid: 'b', type: 'Hair', name: 'Kind Hair', icon: url('Hair_icon.png'), previewUrl: url('Hair_worn.png') },
    { guid: 'c', type: 'Emote', name: 'Wave', level: 1, icon: url('Wave.png') }, { guid: 'd', type: 'Emote', name: 'Wave', level: 2, icon: url('Wave.png') },
    { guid: 'e', type: 'Prop', name: 'Lamp', icon: url('Lamp.png') }, { guid: 'f', type: 'Prop', name: 'Rug', icon: url('Rug.png') }])
  const records = [file('Cape icon.png', 'cape'), file('Cape worn.png', 'cape'), file('Hair icon.png'), file('Hair worn.png', 'hair'), file('Wave.png'), file('Lamp.png'), file('Rug.png')]
  const known = [['cape', 'cape'], ['hair', 'hair'], ['wave-2', 'expression'], ['prop', 'prop']].map(([id, category]) => ({ id, category }))
  const spirits = [{ name: 'Kind Spirit', trees: [{ nodes: [node('cape', 'cape'), node('hair', 'hair'), node('wave-2', 'expression', 'Wave', 2), node('prop', 'prop')] }] }]
  const { labels } = labelIcons({ entries: known, records, spirits, other })
  assert.deepEqual(Object.fromEntries(labels), { cape: { icon: 'cape icon.png', picture: 'cape worn.png', by: 'file' }, hair: { icon: 'hair icon.png', picture: 'hair worn.png', by: 'picture' }, 'wave-2': { icon: 'wave.png', picture: null, by: 'spirit' } })
  const settled = labelIcons({ entries: known, records, spirits, other, reviewed: { spiritAliases: {}, items: { prop: 'Rug' } } }).labels
  assert.deepEqual(settled.get('prop'), { icon: 'rug.png', picture: null, by: 'reviewed' })
  assert.throws(() => labelIcons({ entries: known, records, spirits, other, reviewed: { spiritAliases: {}, items: { prop: 'Nothing' } } }), /another look/)
})
test('two icons on one item are reported, not guessed', () => {
  const other = source([{ guid: 'a', type: 'Cape', name: 'One', icon: url('One.png') }, { guid: 'b', type: 'Cape', name: 'Two', icon: url('Two.png') }])
  const { labels, conflicts } = labelIcons({ entries: [{ id: 'cape', category: 'cape' }], records: [file('One.png', 'cape'), file('Two.png', 'cape')], spirits: [], other })
  assert.equal(labels.size, 0); assert.deepEqual(conflicts, [{ id: 'cape', icons: ['one.png', 'two.png'] }])
})
test('a card shows the icon or a plain category mark', async () => {
  const server = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  try {
    const { ItemIcon } = await server.ssrLoadModule('/src/features/items/ItemIcon.tsx'), render = (itemId, category) => renderToStaticMarkup(createElement(ItemIcon, { itemId, category }))
    const shown = render('tsa-cosmetic-694', 'cape'); assert.ok(shown.includes(`/assets/items/cards/${itemIcon('tsa-cosmetic-694').hash}.webp`)); assert.ok(!shown.includes('static.wikia'))
    const missing = Object.keys(itemLabels).find(id => !itemLabels[id]), plain = render(missing, 'prop'); assert.ok(!plain.includes('<img')); assert.ok(plain.includes('category-glyph'))
  } finally { await server.close() }
})
test('the credits on the first page do not pull in the label table', async () => {
  assert.doesNotMatch(await readFile('src/features/items/SourceCredits.tsx', 'utf8'), /itemIcons\/icons/)
})
