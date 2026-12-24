import snapshot from './official-editions.json' with { type: 'json' }
import { enumeration, failure, nullable, object, success, validateDateTime, validateId, validatePartialTime, validateSourceRecord } from '../core/index.ts'
import type { DateTime, ID, SourceRecord, ValidationResult } from '../core/index.ts'
import { array } from '../catalog/shared.ts'

export type OfficialKind = 'season' | 'event' | 'bonus' | 'traveling-spirit' | 'returning-spirits' | 'community' | 'update'
/**
 * One dated statement from a "This Month in Sky" post. `startsOn`/`endsOn` are the
 * inclusive Pacific dates the post printed; `startsAt`/`endsAt` exist only where it
 * also printed a clock time.
 */
export interface OfficialEntry {
  id: ID; kind: OfficialKind; name: string | null
  startsOn: string | null; endsOn: string | null
  startsAt: DateTime | null; endsAt: DateTime | null
  /** A show repeating inside the period, only where the post says so. */
  everyMinutes: number | null
  /** The archive record this statement confirms. */
  archiveId: ID | null
}
export interface OfficialEdition { id: ID; title: string; publishedOn: string; sourceHash: string; source: SourceRecord; entries: OfficialEntry[] }

const calendarDate = (input: unknown): ValidationResult<string> => {
  const parsed = validatePartialTime({ value: input, precision: 'date', timezone: null, rawLabel: null })
  return parsed.valid ? success(parsed.value.value) : parsed
}
const validateEditions = array(value => object<OfficialEdition>(value, {
  id: validateId, title: validateId, publishedOn: calendarDate,
  sourceHash: input => typeof input === 'string' && /^[a-f0-9]{64}$/.test(input) ? success(input) : failure('invalid_value', 'Expected a SHA-256 digest.'),
  source: input => validateSourceRecord(input, new Set(['K06'])),
  entries: array(entry => object<OfficialEntry>(entry, {
    id: validateId, kind: enumeration(['season', 'event', 'bonus', 'traveling-spirit', 'returning-spirits', 'community', 'update']), name: nullable(validateId),
    startsOn: nullable(calendarDate), endsOn: nullable(calendarDate), startsAt: nullable(validateDateTime), endsAt: nullable(validateDateTime),
    everyMinutes: nullable(input => Number.isSafeInteger(input) && Number(input) > 0 ? success(Number(input)) : failure('invalid_value', 'Expected whole minutes.')),
    archiveId: nullable(validateId),
  })),
}))
const parsed = validateEditions(snapshot.editions)
if (!parsed.valid || parsed.value.some(({ source }) => source.verificationStatus !== 'verified' || !source.sourceUrl?.startsWith('https://www.thatskygame.com/news/'))) throw new Error('Invalid official edition snapshot.')

/** Newest first. */
export const officialEditions = parsed.value
