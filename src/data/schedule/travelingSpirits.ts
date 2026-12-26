import { archive, seasonById } from '../archive/archive.ts'
import type { ArchiveSpirit } from '../archive/model.ts'
import { DAY, addDays, skyDayOf, startOfSkyDay } from './zone.ts'
import type { SkyDay } from './zone.ts'
import { timeline, timelineAt } from './timeline.ts'
import type { TimelineEntry } from './timeline.ts'

const CADENCE_DAYS = 14
const windows = timeline.filter(entry => entry.kind === 'traveling-spirit')

export interface TravelingSpiritStatus { current: TimelineEntry | null; next: TimelineEntry | null; previous: TimelineEntry | null }

/** Published windows only. Nothing here is estimated. */
export function travelingSpiritAt(now: number): TravelingSpiritStatus {
  const { current, upcoming } = timelineAt(now)
  const isVisit = (entry: TimelineEntry) => entry.kind === 'traveling-spirit'
  return { current: current.find(isVisit) ?? null, next: upcoming.find(isVisit) ?? null, previous: windows.filter(({ end }) => end! <= now).at(-1) ?? null }
}

export interface WindowEstimate { startsOn: SkyDay; endsOn: SkyDay; regularGaps: number; observedGaps: number }

/**
 * The first fortnightly window after every published one. This extends a cadence;
 * it says nothing about which spirit comes, and the counts show how often the
 * cadence actually held across the last year of visits.
 */
export function estimateNextWindow(now: number): WindowEstimate {
  const starts = windows.map(({ start }) => skyDayOf(start))
  const recent = starts.slice(-27), gaps = recent.slice(1).map((day, index) => (Date.parse(day) - Date.parse(recent[index])) / DAY)
  let startsOn = addDays(starts.at(-1)!, CADENCE_DAYS)
  while (startOfSkyDay(startsOn) <= now) startsOn = addDays(startsOn, CADENCE_DAYS)
  return { startsOn, endsOn: addDays(startsOn, 3), regularGaps: gaps.filter(gap => gap === CADENCE_DAYS).length, observedGaps: gaps.length }
}

export interface VisitStop { start: number; end: number; entry: TimelineEntry | null; state: 'past' | 'here' | 'next' | 'estimate' }

/** The latest visits, every announced one, then the estimated window, in order. */
export function visitPath(now: number, past = 4): VisitStop[] {
  const stop = (state: VisitStop['state']) => (entry: TimelineEntry): VisitStop => ({ start: entry.start, end: entry.end!, entry, state })
  const { startsOn, endsOn } = estimateNextWindow(now)
  return [
    ...windows.filter(({ end }) => end! <= now).slice(-past).map(stop('past')),
    ...windows.filter(({ start, end }) => start <= now && end! > now).map(stop('here')),
    ...windows.filter(({ start }) => start > now).map(stop('next')),
    { start: startOfSkyDay(startsOn), end: startOfSkyDay(addDays(endsOn, 1)), entry: null, state: 'estimate' },
  ]
}

export interface SpiritRecord {
  spirit: ArchiveSpirit
  visits: TimelineEntry[]
  /** End of the latest visit, or of the spirit's own season if it has never returned. */
  lastSeen: number
  daysAway: number
}

/** Every seasonal spirit whose season has ended, longest absence first. */
export function spiritRecords(now: number): SpiritRecord[] {
  const visits = new Map<string, TimelineEntry[]>()
  for (const entry of timeline) {
    if ((entry.kind !== 'traveling-spirit' && entry.kind !== 'returning-spirits') || entry.start > now) continue
    for (const id of entry.spiritIds) visits.set(id, [...visits.get(id) ?? [], entry])
  }
  return archive.spirits.flatMap(spirit => {
    const seasonEnd = Date.parse(seasonById.get(spirit.seasonId)!.endsAt), own = visits.get(spirit.id) ?? []
    // Guides do not travel; the few that came back in a group are kept.
    if (seasonEnd > now || (spirit.guide && !own.length)) return []
    const lastSeen = Math.max(seasonEnd, ...own.map(({ end }) => end!))
    return [{ spirit, visits: own, lastSeen, daysAway: Math.max(0, Math.floor((now - lastSeen) / DAY)) }]
  }).sort((a, b) => a.lastSeen - b.lastSeen || a.spirit.name.localeCompare(b.spirit.name))
}
