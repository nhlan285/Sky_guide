import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'
import { pinnedDates } from '../fixtures/pinnedDates.mjs'

// Rendered markup only: ticking and layout are covered by the model tests and by hand in a browser.
let server, pages, treeSpirits, archive
before(async () => {
  server = await createServer({ plugins: [pinnedDates], logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  const load = async (path, name) => (await server.ssrLoadModule(path))[name]
  treeSpirits = await load('/src/data/spiritTrees/trees.ts', 'treeSpirits'); archive = await load('/src/data/archive/archive.ts', 'archive')
  pages = {
    LocaleProvider: await load('/src/shared/i18n/useLocale.tsx', 'LocaleProvider'), Spirits: await load('/src/features/spirits/Spirits.tsx', 'Spirits'), SpiritPage: await load('/src/features/spirits/SpiritPage.tsx', 'SpiritPage'),
    TravelingSpirits: await load('/src/features/spirits/TravelingSpirits.tsx', 'TravelingSpirits'), ItemOwner: await load('/src/features/spirits/ItemOwner.tsx', 'ItemOwner'),
  }
})
after(() => server?.close())

const CHRISTMAS_EVE = '2026-12-24T12:00:00Z', DURING_VISIT = '2026-12-19T12:00:00Z', CAPE = 'tsa-cosmetic-694'
function render(t, name, { at = CHRISTMAS_EVE, locale = 'en', path = '/', route = '*', props = {}, marks = { wanted: [], owned: [] } } = {}) {
  t.mock.timers.reset()
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(at) })
  const previous = [globalThis.window, Object.getOwnPropertyDescriptor(globalThis, 'localStorage')]
  const device = { getItem: key => JSON.stringify({ version: 1, value: key === 'sky-guide-spirit-marks' ? marks : locale }), setItem() {}, removeItem() {} }
  globalThis.window = { localStorage: device }
  Object.defineProperty(globalThis, 'localStorage', { value: device, configurable: true, writable: true })
  try {
    const page = createElement(Routes, null, createElement(Route, { path: route, element: createElement(pages[name], props) }))
    return renderToStaticMarkup(createElement(pages.LocaleProvider, null, createElement(MemoryRouter, { initialEntries: [path] }, page))).replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
  } finally {
    globalThis.window = previous[0]
    if (previous[1]) Object.defineProperty(globalThis, 'localStorage', previous[1]); else delete globalThis.localStorage
  }
}
const spiritPage = (t, id, options = {}) => render(t, 'SpiritPage', { ...options, path: `/spirits/${id}${options.search ?? ''}`, route: '/spirits/:id' })
const sum = html => html.slice(html.indexOf('class="tree-sum"'), html.indexOf('class="tree-list"')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

test('every spirit has a sound page in both languages', t => {
  for (const spirit of treeSpirits) {
    const html = spiritPage(t, spirit.id, { locale: spirit.trees.length % 2 ? 'vi' : 'en' })
    assert.equal(html.match(/<h1 /g)?.length, 1, spirit.name)
    assert.doesNotMatch(html, /undefined|NaN|Invalid Date|\[object|null/, spirit.name)
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    assert.equal(new Set(ids).size, ids.length, `${spirit.name}: duplicate id`)
    assert.equal((html.match(/class="tree-node[ "]/g) ?? []).length, spirit.trees.at(-1)?.nodes.length ?? 0, spirit.name)
  }
})

test('a spirit page totals the whole tree, then only what was picked', t => {
  assert.match(sum(spiritPage(t, 'tsa-spirit-80')), /140 candles 2 ascended candles/)
  const picked = spiritPage(t, 'tsa-spirit-80', { search: `?item=${CAPE}` })
  assert.match(sum(picked), /80 candles 2 ascended candles/)
  assert.equal(picked.match(/ checked=""/g).length, 5)
  assert.match(sum(spiritPage(t, 'tsa-spirit-80', { marks: { wanted: [CAPE], owned: ['tsa-cosmetic-1'] } })), /80 candles/, 'marks of other spirits do not count here')
  assert.match(sum(spiritPage(t, 'tsa-spirit-80', { search: '?item=tsa-cosmetic-1' })), /140 candles/, 'an item of another spirit is ignored')
})

test('a spirit page says whether the spirit is here, returned before or never did', t => {
  assert.match(spiritPage(t, 'tsa-spirit-80', { at: DURING_VISIT }), /Here now, leaves in/)
  assert.match(spiritPage(t, 'tsa-spirit-80'), /Returned 4 times, most recently/)
  const never = treeSpirits.find(({ kind, id }) => kind === 'seasonal' && !archive.visits.some(({ spiritIds }) => spiritIds.includes(id)))
  assert.match(spiritPage(t, never.id), /Has not returned yet/)
  assert.match(spiritPage(t, 'tsa-spirit-99999'), /Spirit not found/)
})

test('the correction and the source of the prices are stated on the page', t => {
  const html = spiritPage(t, 'tsa-spirit-116')
  assert.match(html, /this page uses 70 candles/); assert.match(html, /fandom\.com\/wiki\/Ceasing_Commodore/); assert.match(html, /sky-spirit-trees\.txt/)
  assert.doesNotMatch(spiritPage(t, 'tsa-spirit-80'), /this page uses/)
})

test('the directory finds spirits by name, item and season', t => {
  const names = path => [...render(t, 'Spirits', { path, locale: 'vi' }).matchAll(/<a href="\/spirits\/(tsa-spirit-\d+)"[^>]*><strong>/g)].map(([, id]) => id)
  assert.equal(names('/spirits').length, 36)
  assert.deepEqual(names('/spirits?q=bookworm'), ['tsa-spirit-80'])
  assert.ok(names('/spirits?q=back%20and%20forth').includes('tsa-spirit-80'))
  const { seasonId } = treeSpirits.find(({ id }) => id === 'tsa-spirit-80'), capes = names(`/spirits?q=ao%20choang&from=${seasonId}`)
  assert.ok(capes.includes('tsa-spirit-80'), 'Vietnamese item names work without accents')
  assert.ok(capes.every(id => treeSpirits.find(spirit => spirit.id === id).seasonId === seasonId))
  assert.deepEqual(names('/spirits?q=zzzz'), [])
  const returned = render(t, 'Spirits', { path: '/spirits?group=returned' })
  assert.doesNotMatch(returned.slice(returned.indexOf('spirit-origin')), /Not returned yet|Season is open/)
  assert.match(render(t, 'Spirits', { at: DURING_VISIT }), /Here now: <strong><a [^>]*href="\/spirits\/tsa-spirit-80"/)
})

test('the Traveling Spirit page shows the visitor’s tree and offers every spirit that returned', t => {
  const html = render(t, 'TravelingSpirits', { at: DURING_VISIT }), tree = html.slice(html.indexOf('id="ts-tree"'), html.indexOf('id="ts-estimate"'))
  assert.match(tree, /<option value="tsa-spirit-80" selected="">Timid Bookworm/)
  const returned = new Set(archive.visits.filter(({ startsAt }) => Date.parse(startsAt) <= Date.parse(DURING_VISIT)).flatMap(({ spiritIds }) => spiritIds))
  assert.equal(tree.match(/<option /g).length, returned.size)
  assert.match(html.slice(html.indexOf('id="ts-history"')), /<a href="\/spirits\/tsa-spirit-\d+"/)
})

test('an item names its spirit, its price and the price of the way up', t => {
  const html = render(t, 'ItemOwner', { props: { itemId: CAPE } }).replace(/<svg.*?<\/svg>/g, '')
  assert.match(html, /Timid Bookworm has this item/); assert.match(html, new RegExp(`href="/spirits/tsa-spirit-80\\?item=${CAPE}"`))
  assert.match(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /When the spirit returns 70 candles Including the 4 items that must come first: 80 candles 2 ascended candles/)
  assert.doesNotMatch(html, /Sky Wiki/)
  assert.match(render(t, 'ItemOwner', { props: { itemId: 'tsa-cosmetic-1228' } }), /The 70 candles here are from the <a [^>]*Ceasing_Commodore/)
  assert.equal(render(t, 'ItemOwner', { props: { itemId: 'tsa-cosmetic-999999' } }), '')
})
