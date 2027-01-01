import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import ts from 'typescript'
import { validateArchive } from '../../src/data/archive/model.ts'
import { officialEditions } from '../../src/data/events/officialEditions.ts'
import { skyDayOf } from '../../src/data/schedule/zone.ts'
import { crossCheckArchive, skyDateLiteral } from '../../scripts/archive/normalize.mjs'
import { usePinnedDates } from '../fixtures/pinnedDates.mjs'

usePinnedDates()
const { archive, archiveManifest, spiritById } = await import('../../src/data/archive/archive.ts')
const { timeline, timelineAt } = await import('../../src/data/schedule/timeline.ts')
const { estimateNextWindow, spiritRecords, travelingSpiritAt, visitPath } = await import('../../src/data/schedule/travelingSpirits.ts')

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const release = `data/public/${archiveManifest.dataVersion}`
const lastDay = end => skyDayOf(end - 1)
const NOW = Date.parse('2026-12-24T12:00:00-08:00')

test('published archive is the checksummed, attributed release', () => {
  assert.equal(createHash('sha256').update(read(`${release}/archive.json`)).digest('hex'), archiveManifest.dataset.sha256)
  assert.ok(archive.dataVersion.endsWith(archiveManifest.source.revision.slice(0, 12)))
  const license = read('public/licenses/sky-archive-sources.txt')
  for (const value of [archiveManifest.source.revision, archiveManifest.crossCheck.revision, 'Jiralite', 'Silverfeelin']) assert.ok(license.includes(value), value)
  assert.deepEqual([archive.seasons.length, archive.events.length, archive.visits.length], [31, 99, 198])
})

test('archive validation fails closed on broken identity, references and ranges', () => {
  const broken = change => { const copy = globalThis.structuredClone(archive); change(copy); return validateArchive(copy) }
  assert.equal(validateArchive(archive).valid, true)
  for (const change of [
    value => { value.visits[0].spiritIds = ['tsa-spirit-99999'] }, value => { value.visits[0].spiritIds.push(value.visits[1].spiritIds[0]) },
    value => { value.events[1].id = value.events[0].id }, value => { value.seasons[0].endsAt = value.seasons[0].startsAt },
    value => { value.spirits[0].seasonId = 'missing' }, value => { value.fixture = true }, value => { value.events[0].startsAt = '2026-12-18' },
  ]) assert.equal(broken(change).valid, false)
})

test('archive agrees with the earlier reviewed Wiki sample for a repeating spirit', () => {
  const { samples } = JSON.parse(read('knowledge/evidence/k03-traveling-visits-2026-10-05.json'))
  const dancer = archive.spirits.find(({ name }) => name === 'Leaping Dancer')
  const starts = archive.visits.filter(({ kind, spiritIds }) => kind === 'traveling' && spiritIds.includes(dancer.id)).map(({ startsAt }) => skyDayOf(Date.parse(startsAt)))
  for (const sample of samples) assert.ok(starts.includes(sample.startsAt.value), `${sample.sourceVisitKey} ${sample.startsAt.value}`)
})

test('every official statement matches the archive record it confirms', () => {
  const byId = new Map(timeline.map(entry => [entry.id, entry]))
  let confirmed = 0
  for (const { entries, source } of officialEditions) for (const entry of entries.filter(({ archiveId }) => archiveId)) {
    const record = byId.get(entry.archiveId)
    if (entry.startsOn) assert.equal(skyDayOf(record.start), entry.startsOn, `${source.id}/${entry.id}`)
    if (entry.endsOn) assert.equal(lastDay(record.end), entry.endsOn, `${source.id}/${entry.id}`)
    assert.equal(record.authority, 'official')
    if (record.kind === 'event' || record.kind === 'season') assert.equal(record.name, entry.name)
    confirmed++
  }
  assert.equal(confirmed, 12)
})

test('timeline separates current, upcoming and unannounced facts', () => {
  const { current, upcoming } = timelineAt(NOW)
  assert.deepEqual(current.map(({ name }) => name), ['Season of Pearl', 'Days of Feast'])
  assert.deepEqual(upcoming.map(({ id }) => id), ['tmis-2026-12-ts-3', 'tmis-2026-12-fireworks', 'tmis-2026-12-interview-resumes'])
  const { current: visiting, next, previous } = travelingSpiritAt(NOW)
  assert.equal(visiting, null)
  assert.equal(spiritById.get(previous.spiritIds[0]).name, 'Timid Bookworm')
  assert.deepEqual([next.name, next.spiritIds, skyDayOf(next.start), lastDay(next.end), next.clock], [null, [], '2026-12-31', '2027-01-03', 'day'], 'the spirit is not announced yet')
  assert.equal(spiritById.get(travelingSpiritAt(Date.parse('2026-12-20T23:59:59-08:00')).current.spiritIds[0]).name, 'Timid Bookworm')
  assert.equal(travelingSpiritAt(Date.parse('2026-12-21T00:00:00-08:00')).current, null, 'the end is exclusive')
})

test('window estimate extends the cadence beyond published dates and reports how often it held', () => {
  const estimate = estimateNextWindow(NOW)
  assert.deepEqual([estimate.startsOn, estimate.endsOn], ['2027-01-14', '2027-01-17'])
  assert.ok(estimate.regularGaps <= estimate.observedGaps && estimate.observedGaps === 26)
  assert.equal(estimateNextWindow(Date.parse('2027-01-14T00:00:00-08:00')).startsOn, '2027-01-28')
})

test('visit path runs from past visits to one estimate, in order, and names no estimated spirit', () => {
  const states = now => visitPath(now).map(({ state }) => state)
  assert.deepEqual(states(NOW), ['past', 'past', 'past', 'past', 'next', 'estimate'])
  assert.deepEqual(states(Date.parse('2026-12-18T12:00:00-08:00')), ['past', 'past', 'past', 'past', 'here', 'next', 'estimate'])
  assert.deepEqual(states(Date.parse('2027-06-01T12:00:00-07:00')), ['past', 'past', 'past', 'past', 'estimate'])
  const stops = visitPath(NOW)
  assert.ok(stops.every((stop, index) => !index || stops[index - 1].end <= stop.start))
  assert.equal(stops.at(-1).entry, null)
  assert.deepEqual([skyDayOf(stops.at(-1).start), lastDay(stops.at(-1).end)], ['2027-01-14', '2027-01-17'])
})

test('absence ranking uses real visits, ignores the running season and unreturned guides', () => {
  const records = spiritRecords(NOW)
  assert.ok(records.every(({ spirit }) => spirit.seasonId !== 'tsa-season-30'))
  assert.ok(records.every((record, index) => !index || records[index - 1].lastSeen <= record.lastSeen))
  const bookworm = records.find(({ spirit }) => spirit.name === 'Timid Bookworm')
  assert.deepEqual([bookworm.visits.length, bookworm.daysAway], [4, 3])
  assert.equal(records.at(-1).spirit.name, 'Timid Bookworm')
})

test('importer reads only literal Sky dates and keeps source disagreements visible', () => {
  const parse = text => skyDateLiteral(ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true).statements[0].expression)
  assert.equal(parse('skyDate(2_024, 7, 1)'), '2024-07-01T07:00:00.000Z')
  assert.equal(parse('skyDate(2025, 11, 6, 11, 42)'), '2025-11-06T19:42:00.000Z')
  for (const text of ['skyDate(start)', 'other(2024, 1, 1)', 'skyDate(2024, 1)', 'skyDate(2026, 3, 8, 2, 30)', 'skyDate(2026, 11, 1, 1, 30)']) assert.throws(() => parse(text), text)
  const base = { seasons: [{ id: 's', name: 'Season of Flight', startsAt: '2021-10-04T07:00:00.000Z', endsAt: '2021-12-20T08:00:00.000Z' }], events: [], spirits: [{ id: 'p', name: 'Ann' }],
    visits: [{ id: 'v', kind: 'traveling', spiritIds: ['p'], startsAt: '2026-12-17T08:00:00.000Z', endsAt: '2026-12-21T08:00:00.000Z' }] }
  const list = items => ({ items })
  const other = { seasons: list([{ name: 'Season of Lightseekers', date: '2019-09-23' }, { name: 'Season of Flight', date: '2021-10-04', endDate: '2021-12-19' }]), events: list([]), eventInstances: list([]),
    spirits: list([{ guid: 'g', name: 'Ann' }]), specialVisits: list([]), specialVisitSpirits: list([]), travelingSpirits: list([{ guid: 't', spirit: 'g', date: '2026-12-18' }, { guid: 'u', spirit: 'g', date: '2020-01-01' }]) }
  const { archive: checked, unmatched } = crossCheckArchive(base, other)
  assert.equal(checked.seasons[0].crossCheck, 'match', 'Flight is not Lightseekers')
  assert.deepEqual([checked.visits[0].crossCheck, checked.visits[0].crossCheckNote], ['differs', 'K17: starts 2026-12-18, ends 2026-12-21'])
  assert.equal(checked.visits[0].startsAt, base.visits[0].startsAt, 'the K15 value is never overwritten')
  assert.deepEqual(unmatched, [{ kind: 'traveling', date: '2020-01-01', spirits: ['Ann'] }])
})
