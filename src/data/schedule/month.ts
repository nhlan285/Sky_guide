import { timeline } from './timeline.ts'
import type { TimelineEntry } from './timeline.ts'
import { addDays, skyDayOf, weekday } from './zone.ts'
import type { SkyDay } from './zone.ts'

/** A calendar month in the Sky zone, `YYYY-MM`. */
export type SkyMonth = string
export type PeriodGroup = 'season' | 'event' | 'spirit' | 'bonus'

/** One bar on the calendar. Both dates are inclusive Sky days. */
export interface CalendarPeriod {
  id: string
  group: PeriodGroup
  first: SkyDay
  last: SkyDay
  /** Bonuses that share the same dates share one bar. */
  entries: readonly TimelineEntry[]
  /** Extended from a cadence, never announced. */
  estimate: boolean
}

export const groupOf: Record<TimelineEntry['kind'], PeriodGroup> = {
  season: 'season', event: 'event', community: 'event', update: 'event',
  'traveling-spirit': 'spirit', 'returning-spirits': 'spirit', bonus: 'bonus',
}
const order: readonly PeriodGroup[] = ['season', 'event', 'spirit', 'bonus']

function buildPeriods(): CalendarPeriod[] {
  const periods = new Map<string, CalendarPeriod>()
  for (const entry of timeline) {
    const group = groupOf[entry.kind], first = skyDayOf(entry.start)
    const last = entry.end === null ? first : skyDayOf(entry.end - 1)
    const id = group === 'bonus' ? `bonus-${first}-${last}` : entry.id, known = periods.get(id)
    periods.set(id, known ? { ...known, entries: [...known.entries, entry] } : { id, group, first, last, entries: [entry], estimate: false })
  }
  return [...periods.values()]
}
export const calendarPeriods: readonly CalendarPeriod[] = buildPeriods()

export const monthOf = (day: SkyDay): SkyMonth => day.slice(0, 7)
export const firstMonth: SkyMonth = monthOf(calendarPeriods.reduce((day, { first }) => first < day ? first : day, calendarPeriods[0].first))

/** The same date `count` months away, or that month's last day when it is shorter. */
export function shiftMonth(day: SkyDay, count: number): SkyDay {
  const [year, month, date] = day.split('-').map(Number)
  const lastDate = new Date(Date.UTC(year, month + count, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + count, Math.min(date, lastDate))).toISOString().slice(0, 10)
}

/** How far ahead the shard pattern is worth drawing before it is likely to change. */
const MONTHS_AHEAD = 3
export const isBrowsable = (day: SkyDay, today: SkyDay) => monthOf(day) >= firstMonth && monthOf(day) <= monthOf(shiftMonth(today, MONTHS_AHEAD))

/** Reads a day from the address bar. Anything unreal or out of range falls back to today. */
export function readDay(value: string | null, today: SkyDay): SkyDay {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today
  const parsed = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return today
  return isBrowsable(value, today) ? value : today
}

/** Whole weeks, Monday first, covering the month. */
export function monthWeeks(month: SkyMonth): SkyDay[][] {
  const first = `${month}-01`, weeks: SkyDay[][] = []
  for (let day = addDays(first, 1 - weekday(first)); day < shiftMonth(first, 1); day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)))
  return weeks
}

export const periodsOn = (day: SkyDay, periods: readonly CalendarPeriod[] = calendarPeriods) =>
  periods.filter(({ first, last }) => first <= day && day <= last).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.first.localeCompare(b.first))

export interface WeekBar {
  period: CalendarPeriod
  /** Column indexes inside the week, both inclusive. */
  from: number
  to: number
  lane: number
  opens: boolean
  closes: boolean
}

/** Packs a week's periods into rows so that no two bars overlap. */
export function weekBars(week: readonly SkyDay[], periods: readonly CalendarPeriod[] = calendarPeriods): WeekBar[] {
  const lanes: number[][] = []
  return periods.filter(({ first, last }) => first <= week[6] && last >= week[0])
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.first.localeCompare(b.first) || b.last.localeCompare(a.last) || a.id.localeCompare(b.id))
    .map(period => {
      const opens = period.first >= week[0], closes = period.last <= week[6]
      const from = opens ? week.indexOf(period.first) : 0, to = closes ? week.indexOf(period.last) : 6
      const columns = Array.from({ length: to - from + 1 }, (_, index) => from + index)
      let lane = lanes.findIndex(taken => columns.every(column => !taken.includes(column)))
      if (lane < 0) lane = lanes.push([]) - 1
      lanes[lane].push(...columns)
      return { period, from, to, lane, opens, closes }
    })
}
