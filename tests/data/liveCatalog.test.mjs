import assert from 'node:assert/strict'
import test from 'node:test'
import { allowed, inspect, summarize } from '../../scripts/live/guard.mjs'
import { legacyIndex, normalizeCatalog, wikiFile } from '../../scripts/live/normalize.mjs'

const copy = value => globalThis.structuredClone(value)
const wiki = name => `https://static.wikia.nocookie.net/sky-children-of-the-light/images/a/ab/${name}/revision/latest?cb=1`
/** One of everything the normaliser reads. Names and prices are made up. */
function source() {
  const table = items => ({ items })
  const item = (id, type, name, more = {}) => ({ guid: `i${id}`, id, type, name, icon: wiki(`Icon_${id}.png`), ...more })
  return {
    items: table([
      item(1, 'Cape', 'Season Cape', { previewUrl: wiki('Cape_1.png'), group: 'Ultimate' }), item(2, 'Emote', 'Wave', { level: 1 }), item(3, 'Emote', 'Wave', { level: 2 }), item(4, 'Emote', 'Wave', { level: 3 }),
      item(5, 'Hair', 'Elder Hair', { icon: 'https://example.org/images/a/ab/Hair.png' }), item(6, 'Mask', 'Event Mask'), item(7, 'Held', 'Shop Harp', { subtype: 'Instrument', sheet: 2, dye: {} }), item(8, 'Quest', 'Not a thing to own'), item(9, 'Cape', 'Plain Cape', { autoUnlocked: true }), item(10, 'Shoes', 'Pack Shoes'),
    ]),
    nodes: table([{ guid: 'n1', item: 'i2', n: 'n2' }, { guid: 'n2', item: 'i1', sc: 20, nw: 'n3' }, { guid: 'n3', item: 'i3' }, { guid: 'v1', item: 'i1', c: 70 }, { guid: 'v2', item: 'i1', c: 75 }, { guid: 'g1', item: 'i1', c: 60 }, { guid: 'e1', item: 'i6', ec: 9 }, { guid: 'r1', item: 'i5', ac: 3, hiddenItems: ['i4'] }]),
    spiritTrees: table([{ guid: 't1', node: 'n1' }, { guid: 'tv1', node: 'v1' }, { guid: 'tv2', node: 'v2' }, { guid: 'tg1', node: 'g1' }, { guid: 'te1', node: 'e1' }, { guid: 'tr1', tier: 'tier1' }]),
    spiritTreeTiers: table([{ guid: 'tier1', rows: [['r1', null]] }]),
    spirits: table([{ guid: 's1', name: 'Kind Painter', type: 'Season', tree: 't1', imageUrl: wiki('Painter.png') }, { guid: 's2', name: 'Prairie Elder', type: 'Elder', tree: 'tr1' }, { guid: 's3', name: 'Night Guest', type: 'Event' }]),
    seasons: table([{ guid: 'se1', name: 'Season of Painting', shortName: 'Painting', iconUrl: wiki('Painting.png'), date: '2026-01-10', endDate: '2026-03-20', spirits: ['s1'] }]),
    realms: table([{ guid: 'rm1', name: 'Daylight Prairie', shortName: 'Prairie', elder: 's2', areas: ['a1'] }, { guid: 'rm2', name: 'Hidden', hidden: true }]), areas: table([{ guid: 'a1' }]),
    events: table([{ guid: 'ev1', name: 'Days of Night', shortName: 'Night', instances: ['in1', 'in2', 'in3'] }]),
    eventInstances: table([{ guid: 'in1', date: '2025-10-01', endDate: '2025-10-14' }, { guid: 'in2', date: '2026-10-01', endDate: '2026-10-14', name: 'Long Night', spirits: ['es1'] }, { guid: 'in3', date: '2027-10-01', draft: true }]),
    eventInstanceSpirits: table([{ guid: 'es1', spirit: 's3', tree: 'te1' }]),
    shops: table([{ guid: 'sh1', permanent: 'harmony', itemList: 'l1' }, { guid: 'sh2', permanent: 'store', iaps: ['p1'] }]), itemLists: table([{ guid: 'l1', items: [{ item: 'i7', c: 50 }] }]), iaps: table([{ guid: 'p1', price: 4.99, items: ['i10', 'i6'] }]),
    travelingSpirits: table([{ guid: 'ts2', spirit: 's1', tree: 'tv2', date: '2026-08-06' }, { guid: 'ts1', spirit: 's1', tree: 'tv1', date: '2026-05-07' }]),
    specialVisits: table([{ guid: 'sv1', date: '2026-06-01', endDate: '2026-06-14', spirits: ['svs1'] }]), specialVisitSpirits: table([{ guid: 'svs1', spirit: 's1', tree: 'tg1' }]),
  }
}
const catalog = normalizeCatalog(source()), itemOf = id => catalog.items.find(item => item.id === id)

test('items know their season, realm, event or shop, and who offers them', () => {
  assert.deepEqual(catalog.origins.map(({ id, kind }) => [id, kind]), [['season-painting', 'season'], ['realm-prairie', 'realm'], ['event-night', 'event'], ['shop-harmony', 'shop'], ['shop-store', 'shop'], ['shop-start', 'shop']])
  assert.deepEqual([1, 5, 6, 7, 9, 10].map(id => [itemOf(id).origin, itemOf(id).spirit]), [['season-painting', 'kind-painter'], ['realm-prairie', 'prairie-elder'], ['event-night', 'night-guest'], ['shop-harmony', undefined], ['shop-start', undefined], ['shop-store', undefined]])
  assert.deepEqual(catalog.origins[0], { kind: 'season', name: 'Season of Painting', short: 'Painting', icon: 'Painting.png', date: '2026-01-10', end: '2026-03-20', id: 'season-painting' })
  assert.deepEqual([catalog.origins[2].date, catalog.origins[2].end, catalog.origins[2].runs], ['2025-10-01', '2026-10-14', 2], 'a draft run is not counted')
  assert.equal(itemOf(8), undefined, 'a quest is nothing to own')
  assert.deepEqual([itemOf(7).instrument, itemOf(7).sheet, itemOf(7).dye, itemOf(1).ultimate], [true, 2, true, true])
})

test('levels of one expression become one item', () => {
  assert.deepEqual([itemOf(2).levels, itemOf(3), itemOf(1).levels], [2, undefined, undefined])
  assert.equal(itemOf(4).origin, 'realm-prairie', 'the same name from another spirit stays apart')
})

test('each kind of offer keeps its newest price', () => {
  assert.deepEqual(itemOf(1).prices, [{ at: 'season', costs: { seasonalCandles: 20 } }, { at: 'visit', costs: { candles: 75 } }], 'the visit of August replaces May and June, whatever the order in the source')
  assert.deepEqual(itemOf(7).prices, [{ at: 'shop', costs: { candles: 50 } }])
  assert.deepEqual(itemOf(6).prices, [{ at: 'event', costs: { eventCandles: 9 } }, { at: 'shop', usd: 4.99, bundle: true }])
  assert.equal(itemOf(9).prices, undefined)
})

test('visits and event runs come in order of date', () => {
  assert.deepEqual(catalog.visits, [{ kind: 'travel', spirits: ['kind-painter'], date: '2026-05-07' }, { kind: 'group', spirits: ['kind-painter'], date: '2026-06-01', end: '2026-06-14' }, { kind: 'travel', spirits: ['kind-painter'], date: '2026-08-06' }])
  assert.deepEqual(catalog.runs, [{ origin: 'event-night', date: '2025-10-01', end: '2025-10-14' }, { origin: 'event-night', name: 'Long Night', date: '2026-10-01', end: '2026-10-14' }])
})

test('a reference to nothing stops the update', () => {
  for (const change of [
    data => { data.nodes.items[3].item = 'gone' }, data => { data.nodes.items[0].n = 'gone' }, data => { data.spirits.items[0].tree = 'gone' }, data => { data.events.items[0].instances.push('gone') },
    data => { data.eventInstances.items[1].spirits = ['gone'] }, data => { data.itemLists.items[0].items[0].item = 'gone' }, data => { data.shops.items[1].iaps = ['gone'] }, data => { data.specialVisits.items[0].spirits = ['gone'] },
  ]) { const broken = source(); change(broken); assert.throws(() => normalizeCatalog(broken), /Broken reference/, String(change)) }
  const lacking = source(); delete lacking.areas
  assert.throws(() => normalizeCatalog(lacking), /Missing table: areas/)
  for (const change of [data => { data.nodes.items[1].sc = 1.5 }, data => { data.nodes.items[1].sc = '20' }, data => { data.travelingSpirits.items[0].date = '06/08/2026' }, data => { data.items.items[0].name = ' ' }]) { const odd = source(); change(odd); assert.throws(() => normalizeCatalog(odd), /Unexpected/, String(change)) }
})

test('only pictures of the Wiki are used', () => {
  assert.equal(itemOf(1).picture, 'Cape 1.png'); assert.equal(itemOf(5).icon, undefined)
  assert.equal(wikiFile(wiki('B%C3%A9_1.png')), 'Bé 1.png')
  for (const address of [undefined, '', 'not an address', 'https://example.org/sky-children-of-the-light/images/a/ab/X.png', wiki('X.png').replace('https', 'http'), wiki('X.png').replace('nocookie.net', 'nocookie.net.example.org'), wiki('X.png').replace('sky-children-of-the-light', 'other-wiki')]) assert.equal(wikiFile(address), null, String(address))
})

test('old addresses are linked by type and icon, lowest number first', () => {
  const icons = { files: [{ mediaId: 'm1', file: 'Icon_2.png' }], items: { 'tsa-cosmetic-12': { icon: 'm1' }, 'tsa-cosmetic-7': { icon: 'm1' }, 'tsa-cosmetic-3': { icon: 'm1' } } }
  const legacy = legacyIndex(icons, [{ id: 'tsa-cosmetic-12', category: 'expression' }, { id: 'tsa-cosmetic-7', category: 'expression' }, { id: 'tsa-cosmetic-3', category: 'cape' }])
  assert.deepEqual(normalizeCatalog(source(), { legacy }).items.filter(item => item.legacy).map(({ id, legacy: old }) => [id, old]), [[2, 'tsa-cosmetic-7']])
})

/** A catalogue large enough to pass every limit of the guard. */
function large() {
  const origins = [{ id: 'season-a', name: 'A' }, { id: 'season-b', name: 'B' }]
  const spirits = ['one', 'two', 'three'].map(id => ({ id, name: id, origin: 'season-a' }))
  const items = Array.from({ length: 60 }, (_, index) => ({ id: index + 1, name: `Item ${index + 1}`, origin: 'season-a', spirit: 'one', legacy: index ? undefined : 'tsa-cosmetic-1', prices: [{ at: 'season', costs: { seasonalCandles: index + 1 } }] }))
  return { origins, spirits, items, visits: [{ kind: 'travel', spirits: ['one'], date: '2026-01-01' }] }
}
const problemsAfter = change => { const after = copy(large()); change(after); return inspect(large(), after) }

test('the guard lets ordinary news through', () => {
  assert.deepEqual(inspect(null, large()), []); assert.deepEqual(inspect(large(), large()), [])
  assert.deepEqual(problemsAfter(after => {
    after.items.splice(-allowed.missingItems); after.spirits.splice(-allowed.missingSpirits)
    for (const item of after.items.slice(0, allowed.changedPrices)) item.prices[0].costs.seasonalCandles += 1
    for (const item of after.items.slice(0, allowed.movedItems)) item.origin = 'season-b'
    after.origins.push({ id: 'season-c', name: 'C' }); after.items.push({ id: 99, name: 'New', origin: 'season-c' })
  }), [], 'every limit is still allowed when it is just reached')
  assert.deepEqual(problemsAfter(after => { for (const item of after.items) item.prices.reverse() }), [], 'the order of prices means nothing')
})

test('the guard stops on each sign of trouble, and says which one', () => {
  for (const [expected, change] of [
    [/^6 items disappeared, for example Item 55$/, after => { after.items.splice(-allowed.missingItems - 1) }],
    [/^2 spirits disappeared, for example two$/, after => { after.spirits.splice(-allowed.missingSpirits - 1) }],
    [/^Seasons or places disappeared: B$/, after => { after.origins.pop() }],
    [/^41 known prices changed at once$/, after => { for (const item of after.items.slice(0, allowed.changedPrices + 1)) item.prices[0].costs = { candles: 1 } }],
    [/^26 items moved to another season or place$/, after => { for (const item of after.items.slice(0, allowed.movedItems + 1)) item.origin = 'season-b' }],
    [/^1 items lost their old address$/, after => { delete after.items[0].legacy }],
    [/^Item 1 points to something that does not exist$/, after => { after.items[0].origin = 'gone' }],
    [/^Item 2 points to something that does not exist$/, after => { after.items[1].spirit = 'gone' }],
    [/^Spirit one has no place$/, after => { after.spirits[0].origin = 'gone' }],
    [/^A visit names an unknown spirit: gone$/, after => { after.visits[0].spirits = ['gone'] }],
    [/^Item 1 appears twice$/, after => { after.items.push(copy(after.items[0])) }],
    [/^Spirit one appears twice$/, after => { after.spirits.push(copy(after.spirits[0])) }],
    [/^Origin season-a appears twice$/, after => { after.origins.push(copy(after.origins[0])) }],
  ]) { const problems = problemsAfter(change); assert.equal(problems.length, 1, `${expected}: ${problems}`); assert.match(problems[0], expected) }
})

test('the summary names what is new', () => {
  const after = large(); after.items.push({ id: 99, name: 'New Cape', origin: 'season-a' }); after.spirits.push({ id: 'four', name: 'Fourth', origin: 'season-a' })
  const { newItems, newSpirits, text } = summarize(large(), after)
  assert.deepEqual([newItems.map(({ id }) => id), newSpirits], [[99], ['Fourth']])
  assert.match(text.join('\n'), /Món mới: 1 \(New Cape\)/)
})
