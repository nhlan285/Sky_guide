import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { pinnedDates } from '../fixtures/pinnedDates.mjs'

// Rendered markup only: layout, colour and real browser behaviour are not covered here.
let server, pages
before(async () => {
  server = await createServer({ plugins: [pinnedDates], logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  const load = async (path, name) => (await server.ssrLoadModule(path))[name]
  pages = {
    LocaleProvider: await load('/src/shared/i18n/useLocale.tsx', 'LocaleProvider'), Events: await load('/src/features/events/Events.tsx', 'Events'),
    TravelingSpirits: await load('/src/features/spirits/TravelingSpirits.tsx', 'TravelingSpirits'), Archive: await load('/src/features/archive/Archive.tsx', 'Archive'),
    Intel: await load('/src/features/intel/Intel.tsx', 'Intel'), IntelCard: await load('/src/features/intel/IntelCard.tsx', 'IntelCard'),
    Hub: await load('/src/features/hub/Hub.tsx', 'Hub'), HubSeason: await load('/src/features/hub/HubToday.tsx', 'HubSeason'), HubSpirit: await load('/src/features/hub/HubToday.tsx', 'HubSpirit'),
  }
})
after(() => server?.close())

function render(t, name, { at, locale = 'en', props = {}, path = '/' }) {
  t.mock.timers.reset()
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(at) })
  const previous = globalThis.window
  globalThis.window = { localStorage: { getItem: () => JSON.stringify({ version: 1, value: locale }), setItem() {}, removeItem() {} } }
  try {
    return renderToStaticMarkup(createElement(pages.LocaleProvider, null, createElement(MemoryRouter, { initialEntries: [path] }, createElement(pages[name], props)))).replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
  } finally { globalThis.window = previous }
}
const CHRISTMAS_EVE = '2026-12-24T12:00:00Z', DURING_VISIT = '2026-12-19T12:00:00Z', NEW_YEAR = '2026-12-31T12:30:00Z', LONG_AFTER = '2027-06-15T12:00:00Z', AUTUMN_CHANGE = '2026-11-01T20:00:00Z'

test('every page renders in both languages on ordinary, clock-change and out-of-data days', t => {
  for (const name of ['Events', 'TravelingSpirits', 'Archive', 'Intel']) for (const locale of ['vi', 'en']) for (const at of [CHRISTMAS_EVE, DURING_VISIT, NEW_YEAR, LONG_AFTER, AUTUMN_CHANGE]) {
    const html = render(t, name, { at, locale }), where = `${name} ${locale} ${at}`
    assert.equal(html.match(/<h1 /g)?.length, 1, where)
    assert.doesNotMatch(html, /undefined|NaN|Invalid Date|\[object|null/, where)
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    assert.equal(new Set(ids).size, ids.length, `${where}: duplicate id`)
    for (const [link] of html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) assert.match(link, /href="https:\/\/[^"]+".*rel="noopener noreferrer"|rel="noopener noreferrer".*href="https:/, where)
  }
})

test('the calendar shows what runs now, what comes next and when a clock time is unknown', t => {
  const html = render(t, 'Events', { at: CHRISTMAS_EVE })
  assert.match(html, /Season of Pearl/); assert.match(html, /Days of Feast/)
  assert.match(html, /Spirit not announced yet/)
  assert.match(html, /counted from the daily reset/)
  assert.match(html, /not a TGC timetable/)
  assert.match(render(t, 'Events', { at: LONG_AFTER }), /No season or event is running in the reviewed data/)
})

test('the ribbon looks ahead across the daily reset', t => {
  // Ten minutes before the reset, on a day without shards: tomorrow's must already show.
  const html = render(t, 'Events', { at: '2026-12-24T07:50:00Z' })
  assert.match(html.match(/role="img" aria-label="([^"]+)"/)[1], /The next 24 hours\. Shards land at \d\d:\d\d–\d\d:\d\d/)
  assert.match(html.slice(html.indexOf('id="wax-title"')), /Polluted Geyser<\/strong> <span class="countdown">in 15 minutes/)
})

test('the month opens on today, or on the day in the address, with that day explained', t => {
  const selected = html => html.match(/aria-selected="true"[^>]*><button[^>]*aria-label="([^"]+)"/)[1]
  const details = html => html.slice(html.indexOf('class="day-details"'), html.indexOf('</aside>'))
  const today = render(t, 'Events', { at: CHRISTMAS_EVE })
  assert.match(today, />December 2026<\/h2>/); assert.match(selected(today), /^Thursday, December 24, 2026\. Black shard, The Outer Bailey\. Season of Pearl\. Days of Feast$/)
  assert.equal(today.match(/tabindex="0" aria-current="date"/g)?.length, 1, 'one tab stop, on today')
  const past = render(t, 'Events', { at: CHRISTMAS_EVE, path: '/events?day=2026-12-05' })
  for (const name of [/Season of Pearl/, /Days of Giving/, /Doublefive Light Catcher/, /Double hearts/, /Double season candles/, /Radiance Event/]) assert.match(details(past), name)
  const old = details(render(t, 'Events', { at: CHRISTMAS_EVE, path: '/events?day=2020-06-10' }))
  assert.match(old, /No shard data before October 2022/); assert.doesNotMatch(old, /shard-gem/)
})

test('the calendar marks an estimated visit as an estimate, never as an announcement', t => {
  const html = render(t, 'Events', { at: CHRISTMAS_EVE, path: '/events?day=2027-01-14' }), details = html.slice(html.indexOf('class="day-details"'), html.indexOf('</aside>'))
  assert.match(html, /month-bar--estimate[^>]*><span>Traveling Spirit, estimate</)
  assert.match(details, /may visit/); assert.match(details, /not announced/); assert.doesNotMatch(details, /Official/)
  assert.match(render(t, 'Events', { at: CHRISTMAS_EVE, path: '/events?day=2027-02-10' }), /No season or event has been announced for this day/)
})

test('the hub lines follow the newest official post', t => {
  assert.match(render(t, 'Hub', { at: CHRISTMAS_EVE }), /This Month in Sky: December 2026 Edition/)
})

test('the Traveling Spirit page separates a visit, an announced window and an estimate', t => {
  const visiting = render(t, 'TravelingSpirits', { at: DURING_VISIT })
  assert.match(visiting, /Here now/); assert.match(visiting, /Timid Bookworm/)
  assert.match(visiting, /Official dates/)
  const now = visiting.slice(visiting.indexOf('id="ts-now"'), visiting.indexOf('id="ts-estimate"'))
  assert.match(now.slice(now.indexOf('Timid Bookworm')), /^[\s\S]*?status-badge--info">Official dates</, 'the post gives dates, not the spirit')
  const waiting = render(t, 'TravelingSpirits', { at: CHRISTMAS_EVE })
  assert.match(waiting, /Next visit/); assert.match(waiting, /Spirit not announced yet/)
  assert.match(waiting, /Most recent: <strong><a class="spirit-link" href="\/spirits\/tsa-spirit-80"[^>]*>Timid Bookworm/)
  const estimate = waiting.slice(waiting.indexOf('id="ts-estimate"'), waiting.indexOf('id="ts-history"'))
  assert.match(estimate, /Estimate/); assert.match(estimate, /not an announcement/); assert.match(estimate, /Jan 14/)
})

test('the archive opens on the latest year and names its sources', t => {
  const html = render(t, 'Archive', { at: CHRISTMAS_EVE })
  assert.match(html, /<h2[^>]*>2026<\/h2>/); assert.match(html, /SkyGame-Data/); assert.match(html, /sky-archive-sources\.txt/)
})

test('the hub lines follow the same data', t => {
  assert.match(render(t, 'HubSeason', { at: CHRISTMAS_EVE }), /Season of Pearl/)
  assert.match(render(t, 'HubSpirit', { at: DURING_VISIT }), /Timid Bookworm/)
  assert.match(render(t, 'HubSpirit', { at: LONG_AFTER }), /has not been announced/)
})

test('a leak stays covered and labelled; official, debunked and removed news say so', t => {
  const at = '2027-01-02T00:00:00.000Z'
  const record = {
    id: 'intel-20270102-0a1b2c3d', status: 'unconfirmed', observedAt: at, approvedAt: at, officialUrl: null, history: [{ at, action: 'approved', note: null }],
    content: { topic: 'item', origin: 'discord-community', title: { vi: 'Tiêu đề thử', en: 'Synthetic title' }, summary: { vi: 'Tóm tắt thử', en: 'Synthetic <b>claim</b>' }, sourceUrl: null, expectedFrom: '2027-01-14', expectedTo: '2027-01-17', spiritIds: [] },
  }
  const card = value => render(t, 'IntelCard', { at, props: { record: value } })
  const leak = card(record)
  assert.match(leak, /Leak, unconfirmed/)
  assert.match(leak, /<h3>Leak about an item<\/h3>/)
  assert.ok(leak.indexOf('Synthetic title') > leak.indexOf('Show the leak'), 'the title is a spoiler too')
  assert.ok(leak.indexOf('<details><summary>Show the leak') < leak.indexOf('Synthetic &lt;b&gt;claim') && leak.includes('Show the leak'), 'the claim sits inside a closed disclosure and is escaped')
  assert.doesNotMatch(leak, /<details open/)
  assert.match(leak, /Jan 14\s–\s17, 2027/)
  const official = card({ ...record, status: 'confirmed', content: { ...record.content, origin: 'website-official', sourceUrl: 'https://www.thatskygame.com/news/example/' } })
  assert.match(official, /Confirmed/); assert.doesNotMatch(official, /Show the leak/); assert.match(official, /Open the official post/)
  assert.match(card({ ...record, status: 'debunked' }), /Debunked/)
  const removed = card({ ...record, status: 'removed', content: null, history: [...record.history, { at, action: 'removed', note: 'Requested' }] })
  assert.match(removed, /content was removed/); assert.doesNotMatch(removed, /Synthetic/)
})
