import { addDays, startOfSkyDay } from '../schedule/zone.ts'
import type { SkyDay } from '../schedule/zone.ts'
import type { ArchiveEvent, ArchiveSeason, ArchiveVisit, SkyArchive } from './model.ts'

/** `data/live/dates.json`, the part of the live catalogue that carries dates. Every date is a Sky day, both ends included. */
export interface LiveDates {
  source: { repository: string }
  origins: readonly { id: string; kind: string; name: string; date?: SkyDay; end?: SkyDay }[]
  spirits: readonly { id: string; name: string }[]
  visits: readonly { kind: string; spirits: readonly string[]; date: SkyDay; end?: SkyDay }[]
  /** `origin` may name an event that is not in `origins`, because nothing it offered is listed. */
  runs: readonly { origin: string; name?: string; date: SkyDay; end?: SkyDay }[]
}

/** A Traveling Spirit arrives on a Thursday and leaves when Sunday ends. */
const LAST_DAY_OF_VISIT = 3
const prefix = 'live-'
/** True for a record that came with the daily update instead of the pinned release. */
export const isLive = (id: string) => id.startsWith(prefix)

const plain = (value: string) => value.normalize('NFKD').toLowerCase().replace(/colour/g, 'color').replace(/[^a-z0-9]/g, '')
const span = (first: SkyDay, last: SkyDay) => ({ startsAt: new Date(startOfSkyDay(first)).toISOString(), endsAt: new Date(startOfSkyDay(addDays(last, 1))).toISOString() })
interface Period { startsAt: string; endsAt: string }
const overlaps = (a: Period, b: Period) => a.startsAt < b.endsAt && b.startsAt < a.endsAt
const byStart = (a: Period, b: Period) => a.startsAt.localeCompare(b.startsAt)
const lastStart = (records: readonly Period[]) => records.reduce((latest, { startsAt }) => startsAt > latest ? startsAt : latest, '')
/** Only one source lists these records, so there is nothing to compare them with. */
const single = { crossCheck: 'absent', crossCheckNote: null } as const

/**
 * Adds what started after the last record of the pinned release. Pinned records are never
 * changed, and anything whose name the release does not know is left out.
 */
export function withLiveDates(pinned: SkyArchive, live: LiveDates): SkyArchive {
  const path = `https://github.com/${live.source.repository}`

  const seasons: ArchiveSeason[] = [], seasonNames = new Set(pinned.seasons.map(({ name }) => plain(name))), newest = lastStart(pinned.seasons)
  for (const { id, kind, name, date, end } of live.origins) {
    if (kind !== 'season' || !date || !end || seasonNames.has(plain(name))) continue
    const season = { id: `${prefix}${id}`, name, ...span(date, end), path, ...single }
    if (season.startsAt > newest) seasons.push(season)
  }

  // Later names replace earlier ones, so a renamed event keeps its newest name.
  const families = new Map<string, ArchiveEvent>()
  for (const event of pinned.events) for (const key of [plain(event.name), plain(event.name.replace(/^days of /i, ''))]) families.set(key, event)
  const events: ArchiveEvent[] = [], eventNames = new Map(live.origins.map(({ id, name }) => [id, name])), newestEvent = lastStart(pinned.events)
  for (const { origin, name, date, end } of live.runs) {
    const named = name && families.get(plain(name)), family = named || families.get(plain(eventNames.get(origin) ?? origin.replace(/^event-/, '')))
    if (!family || !end) continue
    const event = { id: `${prefix}${origin}-${date}`, familyId: family.familyId, name: named || !name ? family.name : name, ...span(date, end), path, ...single }
    if (event.startsAt > newestEvent && ![...pinned.events, ...events].some(known => known.familyId === event.familyId && overlaps(known, event))) events.push(event)
  }

  const visits: ArchiveVisit[] = [], spiritNames = new Map(live.spirits.map(({ id, name }) => [id, plain(name)])), spiritIds = new Map(pinned.spirits.map(({ id, name }) => [plain(name), id]))
  for (const [from, kind] of [['travel', 'traveling'], ['group', 'returning']] as const) {
    const known = pinned.visits.filter(visit => visit.kind === kind), newestVisit = lastStart(known)
    let number = Math.max(0, ...known.map(visit => visit.number))
    for (const { spirits, date, end } of live.visits.filter(visit => visit.kind === from).sort((a, b) => a.date.localeCompare(b.date))) {
      const ids = spirits.flatMap(id => spiritIds.get(spiritNames.get(id) ?? '') ?? []), last = end ?? (kind === 'traveling' ? addDays(date, LAST_DAY_OF_VISIT) : null)
      if (!ids.length || !last) continue
      const visit = { id: `${prefix}${kind}-${date}-${ids[0]}`, number: number + 1, kind, spiritIds: ids, ...span(date, last), ...single }
      if (visit.startsAt <= newestVisit || [...pinned.visits, ...visits].some(other => other.spiritIds.some(id => ids.includes(id)) && overlaps(other, visit))) continue
      visits.push(visit); number++
    }
  }
  return { ...pinned, seasons: [...pinned.seasons, ...seasons.sort(byStart)], events: [...pinned.events, ...events.sort(byStart)], visits: [...pinned.visits, ...visits] }
}
