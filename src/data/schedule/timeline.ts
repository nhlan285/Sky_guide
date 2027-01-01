import { archive, archiveFileUrl, liveSource, spiritById } from '../archive/archive.ts'
import { isLive } from '../archive/live.ts'
import type { CrossCheck } from '../archive/model.ts'
import type { ID } from '../core/index.ts'
import { officialEditions } from '../events/officialEditions.ts'
import type { OfficialKind } from '../events/officialEditions.ts'
import { addDays, startOfSkyDay } from './zone.ts'

export interface TimelineEntry {
  id: ID
  kind: OfficialKind
  /** Null when the source announced a window without naming who or what fills it. */
  name: string | null
  detail: string | null
  spiritIds: ID[]
  start: number
  /** Exclusive. Null when the source gives no end. */
  end: number | null
  everyMinutes: number | null
  /** `day`: sources give dates, and the clock is Sky's midnight reset. `stated`: the source printed a time. */
  clock: 'day' | 'stated'
  authority: 'official' | 'community'
  crossCheck: CrossCheck | null
  sourceUrl: string
}

const community = { everyMinutes: null, clock: 'day', authority: 'community' } as const
const at = ({ startsAt, endsAt }: { startsAt: string; endsAt: string }) => ({ start: Date.parse(startsAt), end: Date.parse(endsAt) })

function buildTimeline(): TimelineEntry[] {
  const entries = new Map<ID, TimelineEntry>()
  const add = (entry: TimelineEntry) => { entries.set(entry.id, entry) }
  for (const season of archive.seasons) add({ ...community, ...at(season), id: season.id, kind: 'season', name: season.name, detail: null, spiritIds: [], crossCheck: season.crossCheck, sourceUrl: archiveFileUrl(season.path) })
  for (const event of archive.events) add({ ...community, ...at(event), id: event.id, kind: 'event', name: event.name, detail: null, spiritIds: [], crossCheck: event.crossCheck, sourceUrl: archiveFileUrl(event.path) })
  for (const bonus of archive.bonuses) add({ ...community, ...at(bonus), id: bonus.id, kind: 'bonus', name: bonus.kind, detail: bonus.detail, spiritIds: [], crossCheck: null, sourceUrl: archiveFileUrl(bonus.path) })
  for (const visit of archive.visits) add({ ...community, ...at(visit), id: visit.id, kind: visit.kind === 'traveling' ? 'traveling-spirit' : 'returning-spirits', name: null, detail: null, spiritIds: visit.spiritIds, crossCheck: visit.crossCheck, sourceUrl: isLive(visit.id) ? liveSource.url : archiveFileUrl(spiritById.get(visit.spiritIds[0])!.path) })
  // An official statement upgrades the archive record it confirms, or stands alone.
  for (const edition of officialEditions) for (const statement of edition.entries) {
    const sourceUrl = edition.source.sourceUrl!
    const known = statement.archiveId === null ? undefined : entries.get(statement.archiveId)
    if (statement.archiveId !== null && !known) throw new Error(`Unknown archive record ${statement.archiveId}`)
    if (known) { add({ ...known, authority: 'official', sourceUrl }); continue }
    // A daily record arrives after the post was reviewed, so it is found by what both of them say.
    const opens = statement.startsOn && startOfSkyDay(statement.startsOn), closes = statement.endsOn && startOfSkyDay(addDays(statement.endsOn, 1))
    const added = [...entries.values()].find(entry => isLive(entry.id) && entry.kind === statement.kind && entry.name === statement.name && entry.start === opens && entry.end === closes)
    if (added) { add({ ...added, authority: 'official', sourceUrl }); continue }
    const start = statement.startsAt ?? statement.startsOn
    if (start === null) throw new Error(`Official statement ${statement.id} has no start.`)
    add({ id: `${edition.id}-${statement.id}`, kind: statement.kind, name: statement.name, detail: null, spiritIds: [], everyMinutes: statement.everyMinutes, authority: 'official', crossCheck: null, sourceUrl,
      clock: statement.startsAt ? 'stated' : 'day', start: statement.startsAt ? Date.parse(start) : startOfSkyDay(start),
      end: statement.endsAt ? Date.parse(statement.endsAt) : statement.endsOn ? startOfSkyDay(addDays(statement.endsOn, 1)) : null })
  }
  return [...entries.values()].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id))
}

export const timeline: readonly TimelineEntry[] = buildTimeline()

export function timelineAt(now: number): { current: TimelineEntry[]; upcoming: TimelineEntry[] } {
  return {
    current: timeline.filter(({ start, end }) => start <= now && end !== null && now < end).sort((a, b) => a.end! - b.end!),
    upcoming: timeline.filter(({ start }) => start > now),
  }
}
