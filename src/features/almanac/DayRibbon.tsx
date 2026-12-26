import { memo } from 'react'
import type { Occurrence } from '../../data/schedule/rules'
import { SHARD_SCHEDULE_START, shardOn } from '../../data/schedule/shards'
import { DAY, HOUR, MINUTE, addDays, skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { ShardGem } from './ShardGem'
import { text } from './copy'
import { clock } from './time'

function wallClock(zone: string): (epoch: number) => number {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return epoch => { const [hour, minute] = format.format(epoch).split(':').map(Number); return hour + minute / 60 }
}
const tone = (hour: number) => hour >= 7 && hour < 17 ? 'var(--scene-day)' : hour >= 5 && hour < 20 ? 'var(--scene-dusk)' : 'var(--scene-night)'
/** Height of the sun, or of the moon at night: overhead at noon and midnight, on the horizon at six. */
const altitude = (hour: number) => Math.abs(Math.cos((hour - 12) / 12 * Math.PI))
/** Distance from the top of the scene in percent. The lowest point still clears a landed shard. */
const height = (hour: number) => 48 - altitude(hour) * 34

/**
 * The next 24 hours as a landscape, starting an hour back so a shard that is
 * already down stays visible. The sky follows the visitor's own night and day,
 * which shows at a glance which shards they can be awake for.
 */
export const DayRibbon = memo(function DayRibbon({ now, zone }: { now: number; zone: string }) {
  const { locale } = useLocale(), wallHour = wallClock(zone)
  const start = Math.floor(now / HOUR) * HOUR - HOUR, end = start + DAY
  // The window can touch three Sky days, and an eruption can run past its own.
  const days = [...new Set([addDays(skyDayOf(start), -1), skyDayOf(start), skyDayOf(end)])]
  const share = (epoch: number) => (Math.min(end, Math.max(start, epoch)) - start) / DAY * 100
  const inside = ({ start: from, end: to }: Occurrence) => to !== null && to > start && from < end
  const shards = days.filter(value => value >= SHARD_SCHEDULE_START).map(shardOn).flatMap(shard => shard ? shard.eruptions.filter(inside).map(eruption => ({ ...eruption, strong: shard.strong })) : [])
  const hours = Array.from({ length: 24 }, (_, index) => start + index * HOUR)
  const orbit = Array.from({ length: 97 }, (_, index) => start + index * 15 * MINUTE).map((epoch, index) => `${index ? 'L' : 'M'}${(index / 96 * 100).toFixed(2)} ${height(wallHour(epoch)).toFixed(2)}`).join('')
  const hour = wallHour(now), daytime = hour >= 6 && hour < 18
  const range = ({ start: from, end: to }: Occurrence) => `${clock(from, zone, locale)}–${clock(to!, zone, locale)}`
  const summary = shards.length ? `${text(locale, 'Mảnh vỡ rơi lúc', 'Shards land at')} ${shards.map(range).join(', ')}` : text(locale, 'Không có mảnh vỡ', 'No shard')
  return <div className="panorama" role="img" aria-label={`${text(locale, '24 giờ tới', 'The next 24 hours')}. ${summary}.`}>
    <div className="panorama__scene" style={{ backgroundImage: `linear-gradient(90deg, ${hours.map((value, index) => `${tone(wallHour(value))} ${((index + .5) / 24 * 100).toFixed(1)}%`).join(', ')})` }}>
      <svg className="panorama__land" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path className="panorama__orbit" d={orbit} />
        <path className="panorama__hill panorama__hill--far" d="M0 76C9 66 15 70 23 74S39 62 49 68 63 77 72 70 90 62 100 71V100H0Z" />
        <path className="panorama__hill" d="M0 88C12 79 21 84 33 86S52 78 64 82 84 91 100 81V100H0Z" />
      </svg>
      {shards.map(value => {
        const from = share(value.start), width = share(value.end!) - from, middle = from + width / 2
        const room = Math.min(middle, 100 - middle), side = middle > 50 ? 'end' : 'start'
        const edge = room < 4 ? ` shard-fall--${side}` : room < 10 ? ` shard-fall--near-${side}` : ''
        return <span key={value.start} className={`shard-fall shard-fall--${value.strong ? 'red' : 'black'}${edge}`} style={{ left: `${from}%`, width: `${width}%` }} title={range(value)}>
          {width > 9 ? <span className="shard-fall__time">{clock(value.start, zone, locale)}</span> : null}<ShardGem strong={value.strong} />
        </span>
      })}
      <span className="panorama__now" style={{ left: `${share(now)}%` }}><span className={`panorama__orb panorama__orb--${daytime ? 'sun' : 'moon'}`} style={{ top: `${height(hour)}%` }} /></span>
    </div>
    <div className="panorama__hours">{hours.filter((_, index) => index % 3 === 0).map(value => <span key={value} style={{ left: `${share(value)}%` }}>{clock(value, zone, locale)}</span>)}</div>
  </div>
})
