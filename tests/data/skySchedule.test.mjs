import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import { HOUR, MINUTE, addDays, skyDayOf, skyInstants, startOfSkyDay, weekday } from '../../src/data/schedule/zone.ts'
import { occurrencesOn, recurringRules, resolveRule } from '../../src/data/schedule/rules.ts'
import { nextShard, shardOn } from '../../src/data/schedule/shards.ts'

const rule = id => recurringRules.find(value => value.id === id)
const wall = epoch => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit' }).format(epoch)
const walls = (id, day) => occurrencesOn(rule(id), day).map(({ start }) => wall(start))
const SPRING_FORWARD = '2026-03-08', FALL_BACK = '2026-11-01', REGULAR = '2026-12-24'

test('Sky wall clock resolves through IANA offsets, gaps and repeated hours', () => {
  assert.deepEqual(skyInstants('2026-12-24'), [Date.parse('2026-12-24T00:00:00-08:00')])
  assert.deepEqual(skyInstants('2026-07-01', 90), [Date.parse('2026-07-01T01:30:00-07:00')])
  assert.deepEqual(skyInstants(SPRING_FORWARD, 150), [], '02:30 does not exist')
  assert.deepEqual(skyInstants(FALL_BACK, 90), [Date.parse('2026-11-01T01:30:00-07:00'), Date.parse('2026-11-01T01:30:00-08:00')])
  assert.equal(startOfSkyDay('2026-11-02') - startOfSkyDay(FALL_BACK), 25 * HOUR)
  assert.equal(startOfSkyDay('2026-03-09') - startOfSkyDay(SPRING_FORWARD), 23 * HOUR)
  assert.equal(skyDayOf(Date.parse('2026-12-25T07:59:59Z')), '2026-12-24')
  assert.equal(skyDayOf(Date.parse('2026-12-25T08:00:00Z')), '2026-12-25')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(weekday('2026-12-27'), 7)
  assert.throws(() => skyInstants('2026-13-40'), RangeError)
})

test('recurring rules reproduce the reviewed cadences on an ordinary day', () => {
  assert.deepEqual(walls('polluted-geyser', REGULAR).slice(0, 3), ['00:05', '02:05', '04:05'])
  assert.deepEqual(walls('grandma', REGULAR).slice(0, 2), ['00:35', '02:35'])
  assert.deepEqual(walls('turtle', REGULAR).slice(0, 2), ['00:50', '02:50'])
  for (const id of ['polluted-geyser', 'grandma', 'turtle', 'aurora-concert']) assert.equal(walls(id, REGULAR).length, 12)
  assert.deepEqual(walls('projector-of-memories', REGULAR).slice(0, 3), ['00:00', '01:20', '02:40'])
  assert.equal(walls('projector-of-memories', REGULAR).length, 18)
  assert.equal(walls('passage-quests', REGULAR).length, 96)
  assert.equal(walls('vault-elder-blessing', REGULAR).length, 72)
  assert.equal(walls('dreams-skater', REGULAR).length, 0, 'Thursday has no skater')
  assert.deepEqual(walls('dreams-skater', '2026-12-25').slice(0, 2), ['01:00', '03:00'])
  assert.deepEqual(walls('aviary-fireworks', '2027-01-01'), ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'])
  assert.equal(walls('nesting-workshop', '2026-12-25').length, 1)
  assert.equal(walls('eden-reset', '2026-12-27').length, 1)
  const [station] = occurrencesOn(rule('space-station'), '2026-12-30')
  assert.equal(station.end, startOfSkyDay('2026-12-31'))
})

test('daylight saving keeps two-hourly wall times and repeats only fast cadences', () => {
  for (const id of ['polluted-geyser', 'grandma', 'turtle', 'aurora-concert']) {
    assert.equal(walls(id, SPRING_FORWARD).length, 11, `${id} skips the missing hour`)
    assert.equal(walls(id, FALL_BACK).length, 12, `${id} keeps one slot per two wall hours`)
  }
  assert.equal(walls('dreams-skater', FALL_BACK).length, 12)
  // Same expectations as the upstream K15 suite for the projector.
  const projector = occurrencesOn(rule('projector-of-memories'), FALL_BACK)
  assert.equal(projector.length, 19)
  assert.deepEqual(projector.slice(0, 4).map(({ start }) => new Date(start).toISOString()), ['2026-11-01T07:00:00.000Z', '2026-11-01T08:20:00.000Z', '2026-11-01T09:20:00.000Z', '2026-11-01T10:40:00.000Z'])
  for (const value of recurringRules) for (const day of [SPRING_FORWARD, FALL_BACK, REGULAR]) {
    const starts = occurrencesOn(value, day).map(({ start }) => start)
    assert.deepEqual(starts, [...starts].sort((a, b) => a - b), `${value.id} ascends on ${day}`)
    assert.ok(starts.every(start => skyDayOf(start) === day), `${value.id} stays inside ${day}`)
  }
})

test('rules never project the present cadence before they took effect', () => {
  assert.deepEqual(occurrencesOn(rule('nesting-workshop'), '2026-02-27'), [], 'the workshop still opened on Mondays')
  assert.deepEqual(occurrencesOn(rule('space-station'), '2023-05-22'), [])
  assert.deepEqual(occurrencesOn({ ...rule('grandma'), effectiveUntil: '2026-12-24' }, '2026-12-24'), [], 'the end day is exclusive')
  assert.equal(new Set(recurringRules.map(value => value.id)).size, recurringRules.length)
  for (const value of recurringRules) assert.match(value.sourceUrl, /\/blob\/[0-9a-f]{40}\//)
})

test('current and next occurrence switch exactly at their boundaries', () => {
  const grandma = rule('grandma'), start = Date.parse('2026-12-24T04:35:00-08:00')
  assert.deepEqual(resolveRule(grandma, start - 1), { current: null, next: { start, end: start + 10 * MINUTE } })
  assert.equal(resolveRule(grandma, start).current.start, start)
  assert.equal(resolveRule(grandma, start).next.start, start + 2 * HOUR)
  assert.equal(resolveRule(grandma, start + 10 * MINUTE).current, null)
  // Monthly rules look past the end of the month and of the year.
  assert.equal(resolveRule(rule('aviary-fireworks'), Date.parse('2026-12-24T00:00:00-08:00')).next.start, startOfSkyDay('2027-01-01'))
  assert.equal(resolveRule(rule('space-station'), Date.parse('2027-01-31T12:00:00-08:00')).next.start, startOfSkyDay('2027-02-06'))
  assert.equal(resolveRule(rule('daily-reset'), Date.parse('2026-12-24T23:59:59-08:00')).next.start, startOfSkyDay('2026-12-25'))
})

test('shard pattern matches every day of the upstream expected table', () => {
  const oracle = JSON.parse(readFileSync(new URL('../fixtures/shard-eruptions-k15.json', import.meta.url), 'utf8'))
  const bare = value => value.replaceAll(' ', '').toLowerCase()
  const clock = epoch => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 1 }).format(epoch)
  const entries = Object.entries(oracle.days)
  assert.ok(entries.length > 1500)
  for (const [index, [day, expected]] of entries.entries()) {
    assert.equal(day, addDays('2022-10-01', index), 'the table has no missing day')
    const actual = shardOn(day)
    if (expected === null) { assert.equal(actual, null, day); continue }
    const [area, realm, strong, reward, pattern] = expected
    assert.deepEqual([bare(actual.area), bare(actual.realm), Number(actual.strong), actual.reward], [bare(area), bare(realm), strong, reward], day)
    assert.equal(actual.eruptions.map(({ start, end }) => `${clock(start)}–${clock(end).slice(0, 5)}`).join(' '), oracle.patterns[pattern], day)
  }
  assert.throws(() => shardOn('2022-09-30'), RangeError)
})

test('next shard covers active, upcoming and quiet days', () => {
  const first = shardOn('2026-12-25').eruptions[0]
  assert.equal(nextShard(first.start).active, true)
  assert.equal(nextShard(first.start - 1).active, false)
  assert.equal(nextShard(first.start - 1).eruption.start, first.start)
  const quiet = nextShard(Date.parse('2026-12-14T12:00:00-08:00'))
  assert.equal(quiet.shard.day, '2026-12-16', 'two quiet days are skipped')
  assert.equal(quiet.active, false)
})
