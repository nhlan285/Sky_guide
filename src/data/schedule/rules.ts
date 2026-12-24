import { MINUTE, addDays, dayOfMonth, skyDayOf, skyInstants, startOfSkyDay, weekday } from './zone.ts'
import type { SkyDay } from './zone.ts'

/** A span of real time. `end` is exclusive; null marks a moment without a known duration. */
export interface Occurrence { start: number; end: number | null }

export interface RecurringRule {
  id: string
  category: 'reset' | 'wax' | 'show' | 'visit'
  /** Days the rule applies to. Omitted selectors match every day. */
  weekdays?: readonly number[]
  monthDays?: readonly number[]
  /** Wall-clock minutes after Sky midnight, stepping until the day ends. */
  firstMinute: number
  everyMinutes: number | null
  durationMinutes: number | null
  effectiveFrom: SkyDay
  /** Exclusive. Null while the rule is still current. */
  effectiveUntil: SkyDay | null
  sourceUrl: string
}

const source = 'https://github.com/thatskyapplication/thatskyapplication/blob/bd29139e92f96090fdbf2ad2b18c76e214b0b11f/packages/utility/source/schedule.ts'

// Observed by the community (K15), not published by thatgamecompany as a schedule.
// Only the version in force is listed: a day before `effectiveFrom` returns nothing
// instead of projecting today's cadence onto the past.
export const recurringRules: readonly RecurringRule[] = [
  { id: 'daily-reset', category: 'reset', firstMinute: 0, everyMinutes: null, durationMinutes: null, effectiveFrom: '2019-07-18' },
  { id: 'eden-reset', category: 'reset', weekdays: [7], firstMinute: 0, everyMinutes: null, durationMinutes: null, effectiveFrom: '2019-07-18' },
  { id: 'polluted-geyser', category: 'wax', firstMinute: 5, everyMinutes: 120, durationMinutes: 10, effectiveFrom: '2021-04-19' },
  { id: 'grandma', category: 'wax', firstMinute: 35, everyMinutes: 120, durationMinutes: 10, effectiveFrom: '2021-11-19' },
  { id: 'turtle', category: 'wax', firstMinute: 50, everyMinutes: 120, durationMinutes: 10, effectiveFrom: '2022-04-18' },
  { id: 'dreams-skater', category: 'show', weekdays: [5, 6, 7], firstMinute: 60, everyMinutes: 120, durationMinutes: 15, effectiveFrom: '2022-12-19' },
  { id: 'aurora-concert', category: 'show', firstMinute: 10, everyMinutes: 120, durationMinutes: 48, effectiveFrom: '2024-11-22' },
  { id: 'nine-coloured-deer', category: 'show', firstMinute: 0, everyMinutes: 30, durationMinutes: 20, effectiveFrom: '2024-03-11' },
  { id: 'projector-of-memories', category: 'show', firstMinute: 0, everyMinutes: 80, durationMinutes: 78, effectiveFrom: '2025-09-06' },
  { id: 'vault-elder-blessing', category: 'show', firstMinute: 0, everyMinutes: 20, durationMinutes: 1, effectiveFrom: '2025-08-29' },
  { id: 'passage-quests', category: 'visit', firstMinute: 0, everyMinutes: 15, durationMinutes: null, effectiveFrom: '2023-05-01' },
  { id: 'aviary-fireworks', category: 'show', monthDays: [1], firstMinute: 0, everyMinutes: 240, durationMinutes: 10, effectiveFrom: '2024-01-01' },
  { id: 'space-station', category: 'visit', monthDays: [6, 14, 22, 30], firstMinute: 0, everyMinutes: null, durationMinutes: 1440, effectiveFrom: '2023-06-01' },
  { id: 'nesting-workshop', category: 'reset', weekdays: [5], firstMinute: 0, everyMinutes: null, durationMinutes: null, effectiveFrom: '2026-03-06' },
].map(rule => ({ ...rule, effectiveUntil: null, sourceUrl: source }) as RecurringRule)

export function occurrencesOn(rule: RecurringRule, day: SkyDay): Occurrence[] {
  if (day < rule.effectiveFrom || (rule.effectiveUntil !== null && day >= rule.effectiveUntil)) return []
  if (rule.weekdays && !rule.weekdays.includes(weekday(day))) return []
  if (rule.monthDays && !rule.monthDays.includes(dayOfMonth(day))) return []
  const wholeDay = rule.durationMinutes === 1440
  const result: Occurrence[] = []
  for (let minute = rule.firstMinute; minute < 1440; minute += rule.everyMinutes ?? 1440) {
    const instants = skyInstants(day, minute)
    // Cadences under two hours really run in both passes of the repeated autumn
    // hour; slower ones hold their wall-clock slot and happen once.
    for (const start of (rule.everyMinutes ?? 1440) < 120 ? instants : instants.slice(0, 1)) {
      result.push({ start, end: wholeDay ? startOfSkyDay(addDays(day, 1)) : rule.durationMinutes === null ? null : start + rule.durationMinutes * MINUTE })
    }
  }
  // The two passes of the repeated hour interleave, so order by real time.
  return result.sort((a, b) => a.start - b.start)
}

export interface Upcoming { current: Occurrence | null; next: Occurrence | null }

/** The occurrence running now, and the first one still to start. */
export function resolveRule(rule: RecurringRule, now: number): Upcoming {
  const today = skyDayOf(now)
  let current: Occurrence | null = null
  // The sparsest rule is monthly, so 32 days always reach the next occurrence.
  for (let offset = -1; offset <= 32; offset++) {
    for (const occurrence of occurrencesOn(rule, addDays(today, offset))) {
      if (occurrence.start > now) return { current, next: occurrence }
      if (occurrence.end !== null && now < occurrence.end) current = occurrence
    }
  }
  return { current, next: null }
}
