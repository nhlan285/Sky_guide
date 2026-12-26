import { groupOf } from '../../data/schedule/month'
import type { TimelineEntry } from '../../data/schedule/timeline'
import { useLocale } from '../../shared/i18n/useLocale'
import { StatusBadge } from '../../shared/ui/primitives'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { choose, entryName, kindCopy, text } from './copy'
import { Countdown, moment, skyDates } from './time'

export function AuthorityBadge({ entry }: { entry: Pick<TimelineEntry, 'authority' | 'crossCheck' | 'spiritIds' | 'detail'> }) {
  const { locale } = useLocale()
  // The posts print the dates of a visit but never its spirit, nor the dye colours.
  if (entry.authority === 'official' && (entry.spiritIds.length || entry.detail)) return <StatusBadge tone="info">{text(locale, 'Ngày chính thức', 'Official dates')}</StatusBadge>
  if (entry.authority === 'official') return <StatusBadge tone="info">{text(locale, 'Chính thức', 'Official')}</StatusBadge>
  if (entry.crossCheck === 'match') return <StatusBadge>{text(locale, 'Hai nguồn khớp', 'Two sources agree')}</StatusBadge>
  if (entry.crossCheck === 'differs') return <StatusBadge tone="warning">{text(locale, 'Hai nguồn lệch nhau', 'Sources disagree')}</StatusBadge>
  return <StatusBadge>{text(locale, 'Một nguồn cộng đồng', 'One community source')}</StatusBadge>
}

export function TimelineList({ entries, now, zone }: { entries: readonly TimelineEntry[]; now: number; zone: string }) {
  const { locale } = useLocale()
  return <ul className="timeline-list">{entries.map(entry => {
    const running = entry.start <= now
    // Hourly shows count down to the next one while the period runs.
    const next = running && entry.everyMinutes ? entry.start + Math.ceil((now - entry.start + 1) / (entry.everyMinutes * 60_000)) * entry.everyMinutes * 60_000 : null
    return <li key={entry.id} className={`timeline-list__item timeline-list__item--${groupOf[entry.kind]}`}>
      <div><h3>{entry.spiritIds.length ? <SpiritLinks ids={entry.spiritIds} /> : entryName(entry, locale)}</h3><p>{choose(locale, kindCopy[entry.kind])}, {entry.clock === 'day' ? skyDates(entry.start, entry.end, locale) : `${moment(entry.start, zone, locale)}${entry.end ? ` – ${moment(entry.end, zone, locale)}` : ''}`}</p></div>
      <div className="timeline-list__when">{running ? <>{next && next <= entry.end! ? <Countdown key={next} to={next} prefix={text(locale, 'Đợt kế sau', 'Next show in')} /> : null}<Countdown key={entry.end} to={entry.end!} prefix={text(locale, 'Còn', 'Ends in')} /></> : <Countdown key={entry.start} to={entry.start} prefix={text(locale, 'Bắt đầu sau', 'Starts in')} />}
        <span className="timeline-list__clock">{running ? `${text(locale, 'đến', 'until')} ${moment(entry.end!, zone, locale)}` : moment(entry.start, zone, locale)}</span></div>
      <a className="timeline-list__source" href={entry.sourceUrl} target="_blank" rel="noopener noreferrer"><AuthorityBadge entry={entry} /><span className="visually-hidden">{text(locale, 'Mở nguồn của', 'Open the source for')} {entryName(entry, locale)}</span></a>
      {running ? <span className="timeline-list__progress" aria-hidden="true"><span style={{ width: `${(now - entry.start) / (entry.end! - entry.start) * 100}%` }} /></span> : null}
    </li>
  })}</ul>
}
