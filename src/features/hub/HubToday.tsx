import { timelineAt } from '../../data/schedule/timeline'
import { travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { nextShard } from '../../data/schedule/shards'
import { useLocale } from '../../shared/i18n/useLocale'
import { entryName, text } from '../almanac/copy'
import { Countdown, useNow } from '../almanac/time'

/** Loaded on demand: the archive behind these lines is too large for the entry bundle. */
export function HubSeason() {
  const { locale } = useLocale(), now = useNow(10_000), { current } = timelineAt(now), { shard, eruption, active } = nextShard(now)
  return <ul className="hub-today">
    {current.filter(({ kind }) => kind !== 'traveling-spirit' && kind !== 'returning-spirits').map(entry => <li key={entry.id}><strong>{entryName(entry, locale)}</strong> <Countdown key={entry.end} to={entry.end!} prefix={text(locale, 'còn', 'ends in')} /></li>)}
    <li><strong>{shard.strong ? text(locale, 'Mảnh đỏ', 'Red shard') : text(locale, 'Mảnh đen', 'Black shard')}, {shard.area}</strong> {active ? <Countdown key={eruption.end} to={eruption.end!} prefix={text(locale, 'còn', 'ends in')} /> : <Countdown key={eruption.start} to={eruption.start} prefix={text(locale, 'rơi sau', 'lands in')} />}</li>
  </ul>
}
export function HubSpirit() {
  const { locale } = useLocale(), now = useNow(10_000), { current, next } = travelingSpiritAt(now), visit = current ?? next
  if (!visit) return <p>{text(locale, 'Đợt kế tiếp chưa được công bố.', 'The next visit has not been announced.')}</p>
  return <ul className="hub-today"><li><strong>{entryName(visit, locale)}</strong> {current ? <Countdown key={visit.end} to={visit.end!} prefix={text(locale, 'còn', 'leaves in')} /> : <Countdown key={visit.start} to={visit.start} prefix={text(locale, 'tới sau', 'arrives in')} />}</li></ul>
}
