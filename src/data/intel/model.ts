import { compareInstants, enumeration, failure, nullable, object, success, validateDateTime, validateId, validatePartialTime } from '../core/index.ts'
import type { DateTime, ID, ValidationError, ValidationResult } from '../core/index.ts'
import { array } from '../catalog/shared.ts'

export const intelTopics = ['traveling-spirit', 'event', 'season', 'item', 'update', 'other'] as const
export const intelOrigins = ['discord-official', 'instagram-official', 'website-official', 'discord-community', 'instagram-community', 'other-community'] as const
export const intelStatuses = ['unconfirmed', 'confirmed', 'debunked', 'removed'] as const
export type IntelTopic = typeof intelTopics[number]
export type IntelOrigin = typeof intelOrigins[number]
export type IntelStatus = typeof intelStatuses[number]
type IntelAction = 'approved' | 'corrected' | 'confirmed' | 'debunked' | 'removed'

export interface IntelText { vi: string; en: string }
/** What a reviewer chose to publish, in their own words. Raw messages never get this far. */
export interface IntelContent {
  topic: IntelTopic; origin: IntelOrigin
  title: IntelText; summary: IntelText
  sourceUrl: string | null
  /** Pacific calendar dates the news talks about, when it names any. */
  expectedFrom: string | null; expectedTo: string | null
  spiritIds: ID[]
}
export interface PublishedIntel {
  id: ID; status: IntelStatus
  observedAt: DateTime; approvedAt: DateTime
  /** The official page or post that settled a rumour. */
  officialUrl: string | null
  /** Null once removed: the trace stays, the claim does not. */
  content: IntelContent | null
  history: { at: DateTime; action: IntelAction; note: string | null }[]
}

export const isOfficialOrigin = (origin: IntelOrigin) => origin.endsWith('-official')
const hosts: Record<IntelOrigin, readonly string[] | null> = {
  'discord-official': ['discord.com'], 'discord-community': ['discord.com'],
  'instagram-official': ['www.instagram.com'], 'instagram-community': ['www.instagram.com'],
  'website-official': ['www.thatskygame.com', 'thatgamecompany.helpshift.com'], 'other-community': null,
}
const officialHosts = ['www.thatskygame.com', 'thatgamecompany.helpshift.com', 'discord.com', 'www.instagram.com']

function link(input: unknown): ValidationResult<string> {
  const text = validateId(input)
  if (!text.valid) return text
  let url: URL
  try { url = new URL(text.value) } catch { return failure('invalid_value', 'Expected an absolute URL.') }
  // Queries and fragments can carry tokens, and invites are not evidence.
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return failure('invalid_value', 'Expected a plain https link.')
  return success(url.href)
}
const text = object<IntelText>
const localized = (limit: number) => (input: unknown) => {
  const field = (value: unknown) => typeof value === 'string' && value.trim() && value.length <= limit ? success(value) : failure('invalid_value', `Expected 1-${limit} characters.`)
  return text(input, { vi: field, en: field })
}
const calendarDate = (input: unknown): ValidationResult<string> => {
  const parsed = validatePartialTime({ value: input, precision: 'date', timezone: null, rawLabel: null })
  return parsed.valid ? success(parsed.value.value) : parsed
}

export function validateIntelContent(input: unknown): ValidationResult<IntelContent> {
  const result = object<IntelContent>(input, {
    topic: enumeration(intelTopics), origin: enumeration(intelOrigins), title: localized(120), summary: localized(600),
    sourceUrl: nullable(link), expectedFrom: nullable(calendarDate), expectedTo: nullable(calendarDate), spiritIds: array(validateId),
  })
  if (!result.valid) return result
  const { origin, sourceUrl, expectedFrom, expectedTo } = result.value
  const allowed = hosts[origin]
  if (sourceUrl && allowed && !allowed.includes(new URL(sourceUrl).hostname)) return failure('invalid_relationship', 'The link does not belong to the stated origin.')
  if (isOfficialOrigin(origin) && !sourceUrl) return failure('invalid_relationship', 'An official origin needs its link.')
  if (expectedTo && (!expectedFrom || expectedTo < expectedFrom)) return failure('invalid_relationship', 'The expected period is not ascending.')
  return result
}

export function validatePublishedIntel(input: unknown): ValidationResult<PublishedIntel[]> {
  const result = array(value => object<PublishedIntel>(value, {
    id: entry => typeof entry === 'string' && /^intel-\d{8}-[a-f0-9]{8}$/.test(entry) ? success(entry) : failure('invalid_value', 'Unexpected intel ID.'),
    status: enumeration(intelStatuses), observedAt: validateDateTime, approvedAt: validateDateTime, officialUrl: nullable(link), content: nullable(validateIntelContent),
    history: array(entry => object<PublishedIntel['history'][number]>(entry, { at: validateDateTime, action: enumeration(['approved', 'corrected', 'confirmed', 'debunked', 'removed']), note: nullable(validateId) })),
  }))(input)
  if (!result.valid) return result
  const errors: ValidationError[] = []
  const ids = new Set<ID>()
  for (const [index, record] of result.value.entries()) {
    const reject = (key: string, message: string) => { errors.push({ path: [index, key], code: 'invalid_relationship', message }) }
    if (ids.has(record.id)) errors.push({ path: [index, 'id'], code: 'duplicate_id', message: 'Intel IDs must be unique.' })
    ids.add(record.id)
    if ((record.status === 'removed') !== (record.content === null)) reject('content', 'Only a removed record has no content.')
    if (record.history[0]?.action !== 'approved' || record.history[0].at !== record.approvedAt) reject('history', 'A published record starts with its approval.')
    if (record.history.some((entry, position) => position > 0 && compareInstants(record.history[position - 1].at, entry.at) > 0)) reject('history', 'History must be chronological.')
    if (record.officialUrl && !officialHosts.includes(new URL(record.officialUrl).hostname)) reject('officialUrl', 'Not an official host.')
    // Community news can never be shown as fact without an official link.
    if (record.status === 'confirmed' && record.content && !isOfficialOrigin(record.content.origin) && !record.officialUrl) reject('officialUrl', 'Confirming community news needs an official link.')
  }
  return errors.length ? { valid: false, errors } : result
}
