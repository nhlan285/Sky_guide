import { compareInstants, enumeration, failure, nullable, object, success, validateDateTime, validateId } from '../core/index.ts'
import type { DateTime, ID, ValidationError, ValidationResult } from '../core/index.ts'
import { array } from '../catalog/shared.ts'

/** Outcome of comparing a K15 record with the independent K17 dataset. */
export type CrossCheck = 'match' | 'differs' | 'absent'
export type VisitKind = 'traveling' | 'returning'
export type BonusKind = 'radiance' | 'double-hearts' | 'double-season-light'

/** `endsAt` is exclusive: the first instant after the last day. */
interface Span { id: ID; startsAt: DateTime; endsAt: DateTime }
interface Checked { crossCheck: CrossCheck; crossCheckNote: string | null }
export interface ArchiveSeason extends Span, Checked { name: string; path: string }
export interface ArchiveEvent extends Span, Checked { familyId: ID; name: string; path: string }
export interface ArchiveVisit extends Span, Checked { number: number; kind: VisitKind; spiritIds: ID[] }
export interface ArchiveBonus extends Span { kind: BonusKind; detail: string | null; path: string }
export interface ArchiveSpirit { id: ID; name: string; seasonId: ID; guide: boolean; path: string }
export interface SkyArchive {
  schemaVersion: 1; dataVersion: string; generatedAt: DateTime; sourceIds: ('K15' | 'K17')[]; fixture: false
  seasons: ArchiveSeason[]; events: ArchiveEvent[]; visits: ArchiveVisit[]; spirits: ArchiveSpirit[]; bonuses: ArchiveBonus[]
}

const crossChecks = enumeration(['match', 'differs', 'absent'])
const count = (input: unknown) => Number.isSafeInteger(input) && Number(input) > 0 ? success(Number(input)) : failure('invalid_value', 'Expected a positive integer.')
const flag = (input: unknown) => typeof input === 'boolean' ? success(input) : failure('invalid_type', 'Expected a boolean.')
const span = { id: validateId, startsAt: validateDateTime, endsAt: validateDateTime }
const checked = { crossCheck: crossChecks, crossCheckNote: nullable(validateId) }

/** Structure first, then identity, references and date order across the whole release. */
export function validateArchive(input: unknown): ValidationResult<SkyArchive> {
  const result = object<SkyArchive>(input, {
    schemaVersion: value => value === 1 ? success(1 as const) : failure('invalid_value', 'Unsupported archive version.'),
    dataVersion: validateId, generatedAt: validateDateTime, sourceIds: array(enumeration(['K15', 'K17'])),
    fixture: value => value === false ? success(false as const) : failure('invalid_value', 'The public archive must be non-fixture.'),
    seasons: array(value => object<ArchiveSeason>(value, { ...span, ...checked, name: validateId, path: validateId })),
    events: array(value => object<ArchiveEvent>(value, { ...span, ...checked, familyId: validateId, name: validateId, path: validateId })),
    visits: array(value => object<ArchiveVisit>(value, { ...span, ...checked, number: count, kind: enumeration(['traveling', 'returning']), spiritIds: array(validateId) })),
    spirits: array(value => object<ArchiveSpirit>(value, { id: validateId, name: validateId, seasonId: validateId, guide: flag, path: validateId })),
    bonuses: array(value => object<ArchiveBonus>(value, { ...span, kind: enumeration(['radiance', 'double-hearts', 'double-season-light']), detail: nullable(validateId), path: validateId })),
  })
  if (!result.valid) return result
  const { seasons, events, visits, spirits, bonuses } = result.value
  const errors: ValidationError[] = []
  const reject = (path: ValidationError['path'], code: ValidationError['code'], message: string) => { errors.push({ path, code, message }) }
  const ids = new Set<ID>()
  for (const [key, records] of Object.entries({ seasons, events, visits, spirits, bonuses })) for (const [index, { id }] of records.entries()) {
    if (ids.has(id)) reject([key, index, 'id'], 'duplicate_id', 'Archive IDs must be unique.')
    ids.add(id)
  }
  for (const [key, records] of Object.entries({ seasons, events, visits, bonuses })) for (const [index, record] of records.entries()) {
    if (compareInstants(record.startsAt, record.endsAt) >= 0) reject([key, index, 'endsAt'], 'invalid_relationship', 'A period must end after it starts.')
  }
  const seasonIds = new Set(seasons.map(({ id }) => id)), spiritIds = new Set(spirits.map(({ id }) => id))
  for (const [index, spirit] of spirits.entries()) if (!seasonIds.has(spirit.seasonId)) reject(['spirits', index, 'seasonId'], 'unknown_reference', 'Unknown season.')
  for (const [index, visit] of visits.entries()) {
    if (!visit.spiritIds.length || (visit.kind === 'traveling' && visit.spiritIds.length !== 1)) reject(['visits', index, 'spiritIds'], 'invalid_relationship', 'A Traveling Spirit visit has exactly one spirit.')
    if (visit.spiritIds.some(id => !spiritIds.has(id))) reject(['visits', index, 'spiritIds'], 'unknown_reference', 'Unknown spirit.')
  }
  return errors.length ? { valid: false, errors } : result
}
