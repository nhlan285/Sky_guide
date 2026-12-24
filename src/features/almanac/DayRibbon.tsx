import type { CSSProperties } from 'react'
import { occurrencesOn, recurringRules } from '../../data/schedule/rules'
import type { Occurrence } from '../../data/schedule/rules'
import { SHARD_SCHEDULE_START, shardOn } from '../../data/schedule/shards'
import { DAY, HOUR, addDays, skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { choose, activityCopy, text } from './copy'
import { clock } from './time'

const localHour = (epoch: number, zone: string) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(epoch))
const tone = (hour: number) => hour >= 7 && hour < 17 ? 'var(--ribbon-day)' : hour >= 5 && hour < 20 ? 'var(--ribbon-dusk)' : 'var(--ribbon-night)'

/**
 * The next day of eruptions, starting an hour back so a running one stays visible.
 * The strip is shaded by the visitor's own night and day, so it shows which
 * eruptions they can be awake for.
 */
export function DayRibbon({ now, zone }: { now: number; zone: string }) {
  const { locale } = useLocale()
  const start = Math.floor(now / HOUR) * HOUR - HOUR, end = start + DAY, length = DAY
  // The window can touch three Sky days, and an eruption can run past its own.
  const days = [...new Set([addDays(skyDayOf(start), -1), skyDayOf(start), skyDayOf(end)])]
  const at = (epoch: number) => `${((Math.min(end, Math.max(start, epoch)) - start) / length) * 100}%`
  const inside = ({ start: from, end: to }: Occurrence) => to !== null && to > start && from < end
  const shards = days.filter(value => value >= SHARD_SCHEDULE_START).map(shardOn).flatMap(shard => shard ? shard.eruptions.filter(inside).map(eruption => ({ ...eruption, strong: shard.strong })) : [])
  const wax = recurringRules.filter(({ category }) => category === 'wax')
  const visits = wax.map(rule => ({ rule, marks: days.flatMap(day => occurrencesOn(rule, day)).filter(inside) }))
  const hours = Array.from({ length: length / HOUR }, (_, index) => start + index * HOUR)
  const mark = ({ start: from, end: to }: Occurrence): CSSProperties => ({ left: at(from), width: `calc(${at(to!)} - ${at(from)})` })
  const range = ({ start: from, end: to }: Occurrence) => `${clock(from, zone, locale)}–${clock(to!, zone, locale)}`
  const summary = [shards.length ? `${text(locale, 'Mảnh vỡ', 'Shards')}: ${shards.map(range).join(', ')}` : text(locale, 'Không có mảnh vỡ', 'No shard'),
    ...visits.map(({ rule, marks }) => `${choose(locale, activityCopy[rule.id].name)}: ${text(locale, 'mỗi 2 giờ, đợt tới', 'every 2 hours, next at')} ${clock(marks.find(({ start: from }) => from > now)!.start, zone, locale)}`)].join('. ')
  return <figure className="day-ribbon">
    <div className="day-ribbon__chart" role="img" aria-label={`${text(locale, '24 giờ tới', 'The next 24 hours')}. ${summary}.`}>
      <div className="day-ribbon__sky" style={{ background: `linear-gradient(90deg, ${hours.map((hour, index) => `${tone(localHour(hour, zone))} ${((index + .5) / hours.length) * 100}%`).join(', ')})` }} />
      <div className="day-ribbon__hours">{hours.filter((_, index) => index % 3 === 0).map(hour => <span key={hour} style={{ left: at(hour) }}>{clock(hour, zone, locale)}</span>)}</div>
      <div className="day-ribbon__lane">{shards.map(value => <span key={value.start} className={`ribbon-mark ribbon-mark--${value.strong ? 'red' : 'black'}`} style={mark(value)} title={range(value)} />)}</div>
      {visits.map(({ rule, marks }) => <div key={rule.id} className="day-ribbon__lane day-ribbon__lane--thin">{marks.map(value => <span key={value.start} className="ribbon-mark ribbon-mark--wax" style={mark(value)} title={range(value)} />)}</div>)}
      <span className="day-ribbon__now" style={{ left: at(now) }} />
    </div>
    <figcaption>
      <span className="ribbon-key ribbon-key--shard">{shards.length ? text(locale, 'Hàng trên: mảnh vỡ', 'Top row: shards') : text(locale, 'Hàng trên: không có mảnh vỡ trong 24 giờ tới', 'Top row: no shard in the next 24 hours')}</span>
      <span className="ribbon-key ribbon-key--wax">{text(locale, 'Ba hàng dưới: Polluted Geyser, Grandma, rùa', 'Lower rows: Polluted Geyser, Grandma, turtle')}</span>
      <span>{text(locale, 'Dải màu tối là ban đêm theo giờ bạn chọn. Vạch đứng là bây giờ.', 'The strip darkens for night in your chosen time. The vertical line is now.')}</span>
    </figcaption>
  </figure>
}
