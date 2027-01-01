import assert from 'node:assert/strict'
import test from 'node:test'
import { isLive } from '../../src/data/archive/live.ts'
import { calendarPeriods, firstMonth, monthOf, monthWeeks, periodsOn, readDay, shiftMonth, weekBars } from '../../src/data/schedule/month.ts'
import { timeline } from '../../src/data/schedule/timeline.ts'
import { addDays, startOfSkyDay, weekday } from '../../src/data/schedule/zone.ts'

const period = (id, group, first, last) => ({ id, group, first, last, entries: [], estimate: false })

test('a month is whole Monday-first weeks that cover it exactly once', () => {
  for (const month of ['2026-02', '2026-03', '2026-11', '2026-12', '2024-02', '2021-02']) {
    const weeks = monthWeeks(month), days = weeks.flat()
    assert.ok(weeks.every(week => week.length === 7 && weekday(week[0]) === 1), month)
    assert.ok(days.every((day, index) => !index || day === addDays(days[index - 1], 1)), month)
    const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()
    assert.equal(days.filter(day => monthOf(day) === month).length, last, month)
    assert.ok(monthOf(weeks[0][6]) === month && monthOf(weeks.at(-1)[0]) === month, `${month} has no week outside it`)
  }
})

test('moving by months keeps the date or uses the last one', () => {
  assert.equal(shiftMonth('2026-12-24', 1), '2027-01-24')
  assert.equal(shiftMonth('2027-01-31', 1), '2027-02-28')
  assert.equal(shiftMonth('2024-01-31', 1), '2024-02-29')
  assert.equal(shiftMonth('2027-01-15', -1), '2026-12-15')
  assert.equal(shiftMonth('2026-12-31', -12), '2025-12-31')
})

test('every timeline entry is on the calendar once, on its own Sky days', () => {
  const placed = calendarPeriods.flatMap(({ entries }) => entries.map(({ id }) => id))
  assert.deepEqual([...placed].sort(), timeline.map(({ id }) => id).sort())
  for (const { first, last, entries } of calendarPeriods) for (const entry of entries) {
    assert.ok(first <= last, entry.id)
    assert.ok(startOfSkyDay(first) <= entry.start && entry.start < startOfSkyDay(addDays(first, 1)), entry.id)
    if (entry.end !== null) assert.ok(startOfSkyDay(last) < entry.end && entry.end <= startOfSkyDay(addDays(last, 1)), entry.id)
  }
})

test('bars never overlap, and only show an end where the period really ends', () => {
  for (let month = `${firstMonth}-01`; month < '2027-03-01'; month = shiftMonth(month, 1)) for (const week of monthWeeks(monthOf(month))) {
    const taken = new Set()
    for (const bar of weekBars(week)) {
      assert.equal(bar.opens, week.includes(bar.period.first)); assert.equal(bar.closes, week.includes(bar.period.last))
      for (let column = bar.from; column <= bar.to; column++) {
        assert.ok(bar.period.first <= week[column] && week[column] <= bar.period.last, `${bar.period.id} ${week[column]}`)
        const cell = `${bar.lane}:${column}`
        assert.ok(!taken.has(cell), `${week[0]} ${cell}`); taken.add(cell)
      }
    }
    for (const day of week) assert.equal([...taken].filter(cell => cell.endsWith(`:${week.indexOf(day)}`)).length, periodsOn(day).length, day)
  }
})

test('a freed row is used again in the same week', () => {
  const week = monthWeeks('2026-12')[0]
  const bars = weekBars(week, [period('a', 'event', '2026-11-20', '2026-12-01'), period('b', 'event', '2026-12-03', '2026-12-05'), period('c', 'season', '2026-10-01', '2026-12-31')])
  assert.deepEqual(bars.map(({ period: { id }, lane, from, to }) => [id, lane, from, to]), [['c', 0, 0, 6], ['a', 1, 0, 1], ['b', 1, 3, 5]])
})

test('December 2026 shows the reviewed periods, with equal bonuses on one bar', () => {
  const reviewed = calendarPeriods.filter(({ id }) => !isLive(id)), names = day => periodsOn(day, reviewed).map(({ group, entries }) => [group, entries.length])
  assert.deepEqual(names('2026-12-24'), [['season', 1], ['event', 1]])
  assert.deepEqual(names('2026-12-05'), [['season', 1], ['event', 1], ['event', 1], ['spirit', 1], ['bonus', 3]])
})

test('an unreal, malformed or far-off day in the address falls back to today', () => {
  const today = '2026-12-24'
  assert.equal(readDay('2024-02-29', today), '2024-02-29')
  assert.equal(readDay('2027-03-31', today), '2027-03-31')
  for (const value of [null, '', 'today', '2026-02-30', '2026-13-01', '2026-1-1', '2027-04-01', '2019-06-30', '9999-99-99', '2026-12-24T00:00:00Z']) assert.equal(readDay(value, today), today, String(value))
})
