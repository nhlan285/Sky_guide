import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test, { after, before } from 'node:test'
import { URL } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { isLive, withLiveDates } from '../../src/data/archive/live.ts'
import { validateArchive } from '../../src/data/archive/model.ts'

const read = path => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'))
const pinned = read('data/public/sky-archive-v1-bd29139e92f9/archive.json'), real = read('data/live/dates.json')
const byName = name => pinned.spirits.find(spirit => spirit.name === name).id
const DANCER = byName('Festival Spin Dancer')
const returned = new Set(pinned.visits.flatMap(({ spiritIds }) => spiritIds)), never = pinned.spirits.find(({ id, guide }) => !guide && !returned.has(id))
const spirits = [{ id: 'dancer', name: 'Festival Spin Dancer' }, { id: 'bookworm', name: 'Timid Bookworm' }, { id: 'newcomer', name: never.name }, { id: 'stranger', name: 'Nobody Knows' }]
const origins = [{ id: 'event-feast', kind: 'event', name: 'Days of Feast' }, { id: 'event-color', kind: 'event', name: 'Days of Color' }, { id: 'event-new', kind: 'event', name: 'Days of Something New' }]
const live = { source: { repository: 'Silverfeelin/SkyGame-Data' }, origins, spirits, visits: [], runs: [] }
const added = change => {
  const merged = withLiveDates(pinned, { ...live, ...change })
  assert.equal(validateArchive(merged).valid, true)
  for (const key of ['seasons', 'events', 'visits']) assert.deepEqual(merged[key].slice(0, pinned[key].length), pinned[key], `${key} of the release stay as they are`)
  return Object.fromEntries(['seasons', 'events', 'visits'].map(key => [key, merged[key].slice(pinned[key].length)]))
}
const travel = (spirit, date, end) => ({ kind: 'travel', spirits: [spirit], date, end })

test('a new visit gets the shape, number and length of the archive', () => {
  const { visits } = added({ visits: [travel('newcomer', '2027-03-11'), travel('dancer', '2026-12-31')] })
  assert.deepEqual(visits[0], { id: `live-traveling-2026-12-31-${DANCER}`, number: 183, kind: 'traveling', spiritIds: [DANCER], startsAt: '2026-12-31T08:00:00.000Z', endsAt: '2027-01-04T08:00:00.000Z', crossCheck: 'absent', crossCheckNote: null })
  assert.deepEqual([visits[1].number, visits[1].startsAt, visits[1].endsAt], [184, '2027-03-11T08:00:00.000Z', '2027-03-15T07:00:00.000Z'], 'four Sky days, also across the clock change')
  assert.ok(visits.every(({ id }) => isLive(id)))
  const [group] = added({ visits: [{ kind: 'group', spirits: ['dancer', 'stranger', 'bookworm'], date: '2027-02-01', end: '2027-02-14' }] }).visits
  assert.deepEqual([group.kind, group.number, group.spiritIds, group.endsAt], ['returning', 17, [DANCER, byName('Timid Bookworm')], '2027-02-15T08:00:00.000Z'])
})

test('the release wins, and a visit that cannot be placed is left out', () => {
  for (const [why, visit] of Object.entries({
    'same spirit and date': travel('bookworm', '2026-12-17'), 'same spirit, dates one day apart': travel('bookworm', '2026-12-18'), 'older than the release': travel('dancer', '2026-09-03'),
    'unknown spirit': travel('stranger', '2027-01-14'), 'spirit missing from the data': travel('gone', '2027-01-14'), 'group without an end': { kind: 'group', spirits: ['dancer'], date: '2027-01-14' },
  })) assert.deepEqual(added({ visits: [visit] }).visits, [], why)
  assert.equal(added({ visits: [travel('dancer', '2026-12-31'), travel('dancer', '2026-12-31')] }).visits.length, 1, 'a repeated record counts once')
})

test('an event run joins its family by name and keeps the spelling of the release', () => {
  const { events } = added({ runs: [
    { origin: 'event-giving', date: '2027-12-03', end: '2027-12-16' }, { origin: 'event-color', date: '2027-05-28', end: '2027-06-17' }, { origin: 'event-color', name: 'Colours of Spring', date: '2027-03-01', end: '2027-03-07' },
    { origin: 'event-feast', date: '2026-12-18', end: '2027-01-07' }, { origin: 'event-feast', date: '2026-12-19', end: '2027-01-07' }, { origin: 'event-feast', date: '2025-12-18', end: '2026-01-07' },
    { origin: 'event-new', date: '2027-02-01', end: '2027-02-07' }, { origin: 'event-nowhere', date: '2027-02-01', end: '2027-02-07' }, { origin: 'event-color', date: '2028-05-28' },
  ] })
  const family = name => pinned.events.findLast(event => event.name === name).familyId
  assert.deepEqual(events.map(({ name, familyId, startsAt }) => [name, familyId, startsAt.slice(0, 10)]), [['Colours of Spring', family('Days of Colour'), '2027-03-01'], ['Days of Colour', family('Days of Colour'), '2027-05-28'], ['Days of Giving', family('Days of Giving'), '2027-12-03']])
  assert.deepEqual(events[1], { id: 'live-event-color-2027-05-28', familyId: family('Days of Colour'), name: 'Days of Colour', startsAt: '2027-05-28T07:00:00.000Z', endsAt: '2027-06-18T07:00:00.000Z', path: 'https://github.com/Silverfeelin/SkyGame-Data', crossCheck: 'absent', crossCheckNote: null })
})

test('only a season the release does not know is added', () => {
  const season = (name, date, end) => ({ id: `season-${name.split(' ').at(-1).toLowerCase()}`, kind: 'season', name, date, end })
  const { seasons } = added({ origins: [...origins, season('Season of Tests', '2027-01-15', '2027-04-01'), season('Season of Pearl', '2026-10-16', '2026-12-31'), season('Season of Long Ago', '2020-02-01', '2020-02-10'), season('Season of Someday', undefined, undefined)] })
  assert.deepEqual(seasons.map(({ id, name, startsAt, endsAt }) => [id, name, startsAt, endsAt]), [['live-season-tests', 'Season of Tests', '2027-01-15T08:00:00.000Z', '2027-04-02T07:00:00.000Z']])
})

test('the dates published today still make a valid archive', () => {
  assert.equal(validateArchive(withLiveDates(pinned, real)).valid, true)
})

// From here on the site itself reads this made-up day instead of data/live/dates.json.
const season = { id: 'season-tests', kind: 'season', name: 'Season of Tests', date: '2027-01-15', end: '2027-04-01' }
const fixture = JSON.stringify({ ...real, origins: [...real.origins.filter(({ kind }) => kind !== 'season'), season], spirits: [...real.spirits, ...spirits.map(spirit => ({ ...spirit, id: `test-${spirit.id}` }))],
  visits: [travel('test-dancer', '2026-12-31'), travel('test-newcomer', '2027-01-14')], runs: [{ origin: 'event-fortune', date: '2027-02-05', end: '2027-02-18' }] })
const isDates = id => id.replaceAll('\\', '/').endsWith('/data/live/dates.json')
let server, pages
before(async () => {
  server = await createServer({ plugins: [{ name: 'made-up-day', enforce: 'pre', load: id => isDates(id) ? fixture : null }], logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
  const load = async (path, name) => (await server.ssrLoadModule(path))[name]
  pages = {
    LocaleProvider: await load('/src/shared/i18n/useLocale.tsx', 'LocaleProvider'), Events: await load('/src/features/events/Events.tsx', 'Events'), Archive: await load('/src/features/archive/Archive.tsx', 'Archive'),
    TravelingSpirits: await load('/src/features/spirits/TravelingSpirits.tsx', 'TravelingSpirits'), HubSpirit: await load('/src/features/hub/HubToday.tsx', 'HubSpirit'), HubSeason: await load('/src/features/hub/HubToday.tsx', 'HubSeason'),
  }
})
after(() => server?.close())
function render(t, name, at, { locale = 'en', path = '/' } = {}) {
  t.mock.timers.reset(); t.mock.timers.enable({ apis: ['Date'], now: Date.parse(at) })
  const previous = globalThis.window
  globalThis.window = { localStorage: { getItem: () => JSON.stringify({ version: 1, value: locale }), setItem() {}, removeItem() {} } }
  try {
    const html = renderToStaticMarkup(createElement(pages.LocaleProvider, null, createElement(MemoryRouter, { initialEntries: [path] }, createElement(pages[name])))).replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
    assert.doesNotMatch(html, /undefined|NaN|Invalid Date|\[object|null/, `${name} ${locale} ${at}`)
    return html
  } finally { globalThis.window = previous }
}

test('an announced window takes the name of the visit that fills it', async () => {
  const hook = registerHooks({ load: (url, context, next) => isDates(url) ? { format: 'json', source: fixture, shortCircuit: true } : next(url, context) })
  const { timeline } = await import('../../src/data/schedule/timeline.ts'), { estimateNextWindow, travelingSpiritAt, visitPath } = await import('../../src/data/schedule/travelingSpirits.ts')
  hook.deregister()
  const windows = timeline.filter(({ kind, start }) => kind === 'traveling-spirit' && start >= Date.parse('2026-12-31T08:00:00Z'))
  assert.deepEqual(windows.map(({ id, authority }) => [id, authority]), [[`live-traveling-2026-12-31-${DANCER}`, 'official'], [`live-traveling-2027-01-14-${never.id}`, 'community']], 'one entry for each window')
  assert.match(windows[0].sourceUrl, /^https:\/\/www\.thatskygame\.com\/news\//); assert.equal(windows[1].sourceUrl, 'https://github.com/Silverfeelin/SkyGame-Data')
  const now = Date.parse('2027-01-01T12:00:00Z')
  assert.deepEqual(travelingSpiritAt(now).current.spiritIds, [DANCER])
  assert.deepEqual(visitPath(now).map(({ state }) => state), ['past', 'past', 'past', 'past', 'here', 'next', 'estimate'])
  assert.equal(estimateNextWindow(now).startsOn, '2027-01-28', 'the estimate starts after the last known visit')
})

test('the pages show the new visit, season and event', t => {
  const visiting = render(t, 'TravelingSpirits', '2027-01-01T12:00:00Z')
  assert.match(visiting, /Festival Spin Dancer is here, leaves in/); assert.match(visiting, /and 200 visits since 2020/); assert.match(visiting, /189\/198 visits up to 2026-12-24 agree/)
  assert.match(render(t, 'HubSpirit', '2027-01-01T12:00:00Z'), /Festival Spin Dancer/)
  const running = render(t, 'HubSeason', '2027-02-10T12:00:00Z')
  assert.match(running, /Season of Tests/); assert.match(running, /Days of Fortune/)
  const calendar = render(t, 'Events', '2027-02-10T12:00:00Z')
  for (const name of [/Season of Tests/, /Days of Fortune/, /SkyGame-Data \d+\.\d+\.\d+/]) assert.match(calendar, name)
  const archive = render(t, 'Archive', '2027-02-10T12:00:00Z')
  assert.match(archive, /32 seasons, 100 events/); assert.match(archive, /<h2[^>]*>2027<\/h2>/); assert.match(archive, /One community source/)
})

test('a spirit that returns for the first time has a page without returning prices yet', t => {
  for (const locale of ['vi', 'en']) for (const name of Object.keys(pages).filter(page => page !== 'LocaleProvider')) for (const at of ['2027-01-15T12:00:00Z', '2027-01-20T12:00:00Z']) render(t, name, at, { locale })
  const html = render(t, 'TravelingSpirits', '2027-01-15T12:00:00Z'), tree = html.slice(html.indexOf('id="ts-tree"'), html.indexOf('id="ts-estimate"'))
  assert.match(tree, new RegExp(`<option value="${never.id}" selected="">`))
})
