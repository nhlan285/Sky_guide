import { timelineAt } from '../../data/schedule/timeline'
import { travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { nextShard } from '../../data/schedule/shards'
import { useLocale } from '../../shared/i18n/useLocale'
import { DayRibbon } from '../almanac/DayRibbon'
import { entryName, shardColour, text } from '../almanac/copy'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { Countdown, useNow, useZone } from '../almanac/time'

/** Loaded on demand: the archive behind these lines is too large for the entry bundle. */
export function HubRibbon() {
  const now = useNow(60_000), [zone] = useZone()
  return <DayRibbon now={now} zone={zone} />
}
export function HubShard() {
  const { locale } = useLocale(), now = useNow(10_000), { shard, eruption, active } = nextShard(now)
  return <ul className="hub-today">
    <li><strong>{shardColour(shard, locale)}, {shard.area}</strong> {active ? <Countdown key={eruption.end} to={eruption.end!} prefix={text(locale, 'đang rơi, còn', 'down now, ends in')} /> : <Countdown key={eruption.start} to={eruption.start} prefix={text(locale, 'rơi sau', 'lands in')} />}</li>
  </ul>
}
export function HubSeason() {
  const { locale } = useLocale(), now = useNow(10_000)
  const running = timelineAt(now).current.filter(({ kind }) => kind !== 'traveling-spirit' && kind !== 'returning-spirits')
  if (!running.length) return <p>{text(locale, 'Không có mùa hoặc sự kiện nào đang mở.', 'No season or event is running.')}</p>
  return <ul className="hub-today">
    {running.map(entry => <li key={entry.id}><strong>{entryName(entry, locale)}</strong> <Countdown key={entry.end} to={entry.end!} prefix={text(locale, 'còn', 'ends in')} rough /></li>)}
  </ul>
}
export function HubSpirit() {
  const { locale } = useLocale(), now = useNow(10_000), { current, next } = travelingSpiritAt(now), visit = current ?? next
  if (!visit) return <p>{text(locale, 'Đợt kế tiếp chưa được công bố.', 'The next visit has not been announced.')}</p>
  return <ul className="hub-today"><li><strong>{visit.spiritIds.length ? <SpiritLinks ids={visit.spiritIds} /> : entryName(visit, locale)}</strong> {current ? <Countdown key={visit.end} to={visit.end!} prefix={text(locale, 'còn', 'leaves in')} /> : <Countdown key={visit.start} to={visit.start} prefix={text(locale, 'tới sau', 'arrives in')} />}</li></ul>
}
