import type { IntelTopic, PublishedIntel } from '../../data/intel/model'
import { isOfficialOrigin } from '../../data/intel/model'
import { useLocale } from '../../shared/i18n/useLocale'
import { StatusBadge } from '../../shared/ui/primitives'
import type { StatusTone } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { skyDates } from '../almanac/time'
import { addDays, startOfSkyDay } from '../../data/schedule/zone'

export function IntelStatusBadge({ record }: { record: PublishedIntel }) {
  const { locale } = useLocale()
  const [tone, label]: [StatusTone, string] = record.status === 'confirmed' ? ['info', text(locale, 'Đã xác nhận', 'Confirmed')]
    : record.status === 'debunked' ? ['danger', text(locale, 'Đã bác bỏ', 'Debunked')]
    : record.status === 'removed' ? ['neutral', text(locale, 'Đã gỡ', 'Removed')] : ['warning', text(locale, 'Rò rỉ, chưa xác nhận', 'Leak, unconfirmed')]
  return <StatusBadge tone={tone}>{label}</StatusBadge>
}

const leakHeading: Record<IntelTopic, readonly [vi: string, en: string]> = {
  'traveling-spirit': ['Rò rỉ về Traveling Spirit', 'Leak about a Traveling Spirit'], event: ['Rò rỉ về sự kiện', 'Leak about an event'], season: ['Rò rỉ về mùa', 'Leak about a season'],
  item: ['Rò rỉ về item', 'Leak about an item'], update: ['Rò rỉ về bản cập nhật', 'Leak about an update'], other: ['Rò rỉ khác', 'Other leak'],
}
const actionCopy = { approved: ['Đăng', 'Published'], corrected: ['Sửa', 'Corrected'], confirmed: ['Xác nhận', 'Confirmed'], debunked: ['Bác bỏ', 'Debunked'], removed: ['Gỡ', 'Removed'] } as const

export function IntelCard({ record }: { record: PublishedIntel }) {
  const { locale } = useLocale(), { content } = record
  const date = (value: string) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'medium' }).format(new Date(value))
  const facts = content ? <>
    <p>{content.summary[locale]}</p>
    {content.expectedFrom ? <p>{text(locale, 'Thời gian được nhắc tới:', 'Dates mentioned:')} {skyDates(startOfSkyDay(content.expectedFrom), startOfSkyDay(addDays(content.expectedTo ?? content.expectedFrom, 1)), locale)}</p> : null}
    {content.spiritIds.length ? <p>Spirit: <SpiritLinks ids={content.spiritIds} /></p> : null}
  </> : <p>{text(locale, 'Nội dung đã được gỡ. Dấu vết chỉnh sửa được giữ lại.', 'The content was removed. Its edit history is kept.')}</p>
  // Leaks are spoilers, so the title and claim open only when the visitor asks.
  const spoiler = content && record.status === 'unconfirmed'
  return <article className="intel-card">
    <IntelStatusBadge record={record} />
    <h3>{!content ? text(locale, 'Tin đã gỡ', 'Removed news') : spoiler ? choose(locale, leakHeading[content.topic]) : content.title[locale]}</h3>
    {spoiler ? <details><summary>{text(locale, 'Hiện nội dung rò rỉ', 'Show the leak')}</summary><p><strong>{content.title[locale]}</strong></p>{facts}</details> : facts}
    <p className="intel-card__links">
      {content?.sourceUrl ? <a href={content.sourceUrl} target="_blank" rel="noopener noreferrer">{isOfficialOrigin(content.origin) ? text(locale, 'Mở bài chính thức', 'Open the official post') : text(locale, 'Mở nơi đăng tin', 'Open where it was posted')}</a> : content ? <span>{text(locale, 'Không có liên kết công khai', 'No public link')}</span> : null}
      {record.officialUrl && record.officialUrl !== content?.sourceUrl ? <a href={record.officialUrl} target="_blank" rel="noopener noreferrer">{text(locale, 'Mở xác nhận chính thức', 'Open the official answer')}</a> : null}
    </p>
    <details><summary>{text(locale, 'Lịch sử tin', 'History')}</summary><ol>{record.history.map(entry => <li key={`${entry.at}${entry.action}`}>{date(entry.at)}: {actionCopy[entry.action][locale === 'vi' ? 0 : 1]}{entry.note ? `. ${entry.note}` : ''}</li>)}</ol></details>
  </article>
}
