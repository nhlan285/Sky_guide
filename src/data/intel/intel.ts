import published from './published.json' with { type: 'json' }
import { spiritById } from '../archive/archive.ts'
import { validatePublishedIntel } from './model.ts'
import type { IntelContent, PublishedIntel } from './model.ts'

const result = validatePublishedIntel(published.records)
if (!result.valid) throw new Error('Invalid published intel.')
if (result.value.some(({ content }) => content?.spiritIds.some(id => !spiritById.has(id)))) throw new Error('Published intel names an unknown spirit.')

/** Reviewed records only, newest first. Drafts and rejections live outside the repository. */
export const publishedIntel: readonly PublishedIntel[] = [...result.value].sort((a, b) => b.approvedAt.localeCompare(a.approvedAt))

/** Reviewed news about one Traveling Spirit window, matched by its opening day. */
export function intelForWindow(records: readonly PublishedIntel[], startsOn: string): (PublishedIntel & { content: IntelContent })[] {
  return records.filter((record): record is PublishedIntel & { content: IntelContent } =>
    record.content?.topic === 'traveling-spirit' && record.content.expectedFrom === startsOn && record.status !== 'debunked')
}
