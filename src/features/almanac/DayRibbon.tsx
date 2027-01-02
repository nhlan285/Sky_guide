import { memo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Sky } from '../../app/scenery/Sky'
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
const skyBandTone = (hour: number) => hour >= 8 && hour < 17 ? 'rgba(126,196,226,.85)' : hour >= 6 && hour < 20 ? 'rgba(214,140,150,.6)' : 'rgba(12,16,52,.75)'
/** Height of the sun, or of the moon at night: overhead at noon and midnight, on the horizon at six. */
const altitude = (hour: number) => Math.abs(Math.cos((hour - 12) / 12 * Math.PI))
/** Distance from the top of the scene in percent. The lowest point still clears a landed shard. */
const height = (hour: number) => 48 - altitude(hour) * 34
/** Orbit vertical position inside the full-bleed DayScene (49% peak to 68% horizon dip). */
const sceneOrbitY = (hour: number) => 68 - altitude(hour) * 19

function useDayTrack(now: number, zone: string, locale: 'vi' | 'en') {
  const wallHour = wallClock(zone)
  const start = Math.floor(now / HOUR) * HOUR - HOUR, end = start + DAY
  const days = [...new Set([addDays(skyDayOf(start), -1), skyDayOf(start), skyDayOf(end)])]
  const share = (epoch: number) => (Math.min(end, Math.max(start, epoch)) - start) / DAY * 100
  const inside = ({ start: from, end: to }: Occurrence) => to !== null && to > start && from < end
  const shards = days.filter(value => value >= SHARD_SCHEDULE_START).map(shardOn).flatMap(shard => shard ? shard.eruptions.filter(inside).map(eruption => ({ ...eruption, strong: shard.strong })) : [])
  const hours = Array.from({ length: 24 }, (_, index) => start + index * HOUR)
  const hour = wallHour(now), daytime = hour >= 6 && hour < 18
  const range = ({ start: from, end: to }: Occurrence) => `${clock(from, zone, locale)}–${clock(to!, zone, locale)}`
  const summary = shards.length ? `${text(locale, 'Mảnh vỡ rơi lúc', 'Shards land at')} ${shards.map(range).join(', ')}` : text(locale, 'Không có mảnh vỡ', 'No shard')
  return { wallHour, start, end, share, shards, hours, hour, daytime, range, summary }
}

/**
 * Full-bleed 24-hour landscape sky used at the top of Explore and Sky Calendar.
 */
export const DayScene = memo(function DayScene({ now, zone, short = false, scrubbable = false, head }: { now: number; zone: string; short?: boolean; scrubbable?: boolean; head: ReactNode }) {
  const { locale } = useLocale()
  const [offsetHours, setOffsetHours] = useState(0)
  const [activeShard, setActiveShard] = useState<number | null>(null)
  const { wallHour, start, share, shards, hours, daytime, range, summary } = useDayTrack(now, zone, locale)
  const orbit = Array.from({ length: 97 }, (_, index) => start + index * 15 * MINUTE)
    .map((epoch, index) => `${index ? 'L' : 'M'}${(index / 96 * 100).toFixed(2)} ${sceneOrbitY(wallHour(epoch)).toFixed(2)}`).join('')
  const gradient = `linear-gradient(90deg, ${hours.map((value, index) => `${skyBandTone(wallHour(value))} ${((index + .5) / 24 * 100).toFixed(1)}%`).join(', ')})`
  const previewEpoch = now + offsetHours * HOUR
  const previewHour = wallHour(previewEpoch)
  const previewDaytime = previewHour >= 6 && previewHour < 18
  const nowShare = Math.min(98, Math.max(2, share(previewEpoch)))
  const nowTop = sceneOrbitY(previewHour)
  const activeHit = offsetHours > 0 ? shards.find(shard => previewEpoch >= shard.start && previewEpoch < shard.end!) : undefined
  return (
    <section className={`scene scene--melts day${short ? ' day--short' : ''}${scrubbable ? ' day--scrub' : ''}`}>
      <Sky>
        <div className="day__hours" style={{ background: gradient }} />
        <svg className="day__orbit" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
          <path d={orbit} />
        </svg>
      </Sky>
      <div className="intro day__head">{head}</div>
      <div className="day__track" role="img" aria-label={`${text(locale, '24 giờ tới', 'The next 24 hours')}. ${summary}.`}>
        <div className="now" style={{ '--at': `${nowShare.toFixed(2)}%`, '--up': `${nowTop.toFixed(1)}%` } as CSSProperties}>
          <i className={(offsetHours ? previewDaytime : daytime) ? 'now__orb now__orb--sun' : 'now__orb now__orb--moon'} />
        </div>
        {shards.map(value => {
          const mid = (share(value.start) + share(value.end!)) / 2
          const clamped = Math.min(93, Math.max(7, mid))
          const edgeClass = clamped <= 15 ? ' fall--edge-start' : clamped >= 85 ? ' fall--edge-end' : ''
          const isOpen = activeShard === value.start
          const isHot = previewEpoch >= value.start && previewEpoch < value.end!
          return (
            <button
              key={value.start}
              type="button"
              className={`fall fall--${value.strong ? 'red' : 'black'}${edgeClass}${isOpen ? ' is-open' : ''}${isHot ? ' is-active-window' : ''}`}
              style={{ '--at': `${clamped.toFixed(2)}%` } as CSSProperties}
              aria-expanded={isOpen}
              title={range(value)}
              onClick={() => setActiveShard(isOpen ? null : value.start)}
            >
              <span>{clock(value.start, zone, locale)}</span>
              <ShardGem strong={value.strong} />
              <span className="fall__tip" role="tooltip">
                <strong>{value.strong ? text(locale, 'Mảnh đỏ', 'Red shard') : text(locale, 'Mảnh đen', 'Black shard')}</strong>
                <span>{range(value)}</span>
              </span>
            </button>
          )
        })}
        <div className="hours">
          {hours.filter((_, index) => index % 3 === 1).map(value => (
            <span key={value} style={{ '--at': `${Math.min(94, Math.max(6, share(value))).toFixed(3)}%` } as CSSProperties}>{clock(value, zone, locale)}</span>
          ))}
        </div>
      </div>
      {scrubbable ? (
        <div className="day__scrubber">
          <label htmlFor="sky-time-scrub">
            <span>{offsetHours === 0 ? text(locale, 'Trượt xem 24h tới', 'Scrub next 24h') : text(locale, `+${offsetHours} giờ (${clock(previewEpoch, zone, locale)})`, `+${offsetHours}h (${clock(previewEpoch, zone, locale)})`)}</span>
            <input
              id="sky-time-scrub"
              type="range"
              min="0"
              max="23"
              step="1"
              value={offsetHours}
              onChange={event => setOffsetHours(Number(event.target.value))}
            />
          </label>
          {offsetHours > 0 ? (
            <>
              <span className={`day__scrubber-state${activeHit ? (activeHit.strong ? ' day__scrubber-state--red' : ' day__scrubber-state--black') : ''}`}>
                {activeHit
                  ? (activeHit.strong ? text(locale, 'Mảnh đỏ đang rơi', 'Red shard') : text(locale, 'Mảnh đen đang rơi', 'Black shard'))
                  : text(locale, 'Trời yên', 'Clear sky')}
              </span>
              <button type="button" className="day__scrubber-reset" onClick={() => setOffsetHours(0)}>
                {text(locale, 'Hiện tại', 'Now')}
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  )
})

/** Compact 24-hour ribbon preserved for compatibility. */
export const DayRibbon = memo(function DayRibbon({ now, zone }: { now: number; zone: string }) {
  const { locale } = useLocale()
  const { wallHour, start, share, shards, hours, hour, daytime, range, summary } = useDayTrack(now, zone, locale)
  const orbit = Array.from({ length: 97 }, (_, index) => start + index * 15 * MINUTE).map((epoch, index) => `${index ? 'L' : 'M'}${(index / 96 * 100).toFixed(2)} ${height(wallHour(epoch)).toFixed(2)}`).join('')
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
