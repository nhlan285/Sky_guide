import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { URL } from 'node:url'
import { datesOf } from '../../scripts/live/dates.mjs'
import { lines } from '../../scripts/live/files.mjs'
import { inspect } from '../../scripts/live/guard.mjs'
import { itemTypes } from '../../scripts/live/normalize.mjs'

const read = name => readFileSync(new URL(`../../data/live/${name}.json`, import.meta.url), 'utf8')
const catalog = JSON.parse(read('catalog')), media = JSON.parse(read('media')), credits = JSON.parse(read('credits')), wear = JSON.parse(read('wear'))
const hash = /^[a-f0-9]{64}$/, day = /^\d{4}-\d{2}-\d{2}$/
const stored = new Set(Object.values(media).map(picture => picture.hash))

test('the published catalogue passes its own guard', () => {
  assert.deepEqual(inspect(null, catalog), [])
  assert.equal(catalog.schemaVersion, 1); assert.equal(catalog.dataVersion, `live-${catalog.source.version}`)
  assert.match(catalog.source.integrity, /^sha512-/); assert.equal(catalog.source.license, 'MIT')
})

test('every record is complete and has a place', () => {
  const origins = new Map(catalog.origins.map(origin => [origin.id, origin])), spirits = new Set(catalog.spirits.map(({ id }) => id))
  for (const { id, kind, name, date, end } of catalog.origins) {
    assert.ok(['season', 'realm', 'event', 'shop'].includes(kind) && name, id)
    if (kind === 'season' || kind === 'event') assert.ok(day.test(date) && day.test(end) && date <= end, id)
  }
  for (const { id, name, type, origin, spirit } of catalog.items) assert.ok(Number.isSafeInteger(id) && name && itemTypes.includes(type) && origins.has(origin) && (!spirit || spirits.has(spirit)), String(id))
  for (const { id, name, origin } of catalog.spirits) assert.ok(name && origins.has(origin), id)
  for (const visit of catalog.visits) assert.ok(day.test(visit.date) && (!visit.end || visit.date <= visit.end) && visit.spirits.length && visit.spirits.every(id => spirits.has(id)) && (visit.kind === 'group' || visit.kind === 'travel' && visit.spirits.length === 1), JSON.stringify(visit))
  // An event that offered nothing has runs, but no origin of its own.
  for (const run of catalog.runs) assert.ok(day.test(run.date) && run.date <= run.end && (origins.get(run.origin)?.kind === 'event' || /^event-[a-z0-9-]+$/.test(run.origin)), JSON.stringify(run))
  assert.equal(new Set(catalog.items.flatMap(({ legacy }) => legacy ?? [])).size, catalog.items.filter(({ legacy }) => legacy).length, 'one old address leads to one item')
})

test('the file with the dates alone follows the catalogue', () => {
  assert.ok(read('dates') === lines(datesOf(catalog)), 'Run node scripts/live/dates.mjs')
  assert.ok(read('dates').length * 10 < read('catalog').length, 'it stays small, because the first page loads it')
})

test('every picture shown is in the store', () => {
  for (const [file, picture] of Object.entries(media)) assert.ok(hash.test(picture.hash) && picture.width > 0 && picture.height > 0 && typeof picture.alpha === 'boolean', file)
  for (const { id, icon } of catalog.origins) assert.ok(!icon || stored.has(icon), id)
  for (const { id, picture } of catalog.spirits) assert.ok(!picture || stored.has(picture), id)
  for (const { id, icon, picture } of catalog.items) assert.ok((!icon || stored.has(icon)) && (!picture || stored.has(picture)), String(id))
  assert.ok(wear.items.every(item => hash.test(item.hash)) && new Set(wear.items.map(({ id }) => id)).size === wear.items.length)
})

test('every item has one credit for its icon and one for its picture', () => {
  assert.deepEqual(Object.keys(credits).map(Number).sort((a, b) => a - b), catalog.items.map(({ id }) => id).sort((a, b) => a - b))
  for (const { id, icon, picture } of catalog.items) {
    assert.equal(credits[id].length, 2, String(id))
    assert.deepEqual(credits[id].map(file => file === null ? undefined : media[file]?.hash), [icon, picture], String(id))
  }
})

test('each record has a line of its own, so a change is easy to read', () => {
  for (const [name, value] of Object.entries({ catalog, media, credits, wear })) assert.ok(read(name) === lines(value), name)
})
