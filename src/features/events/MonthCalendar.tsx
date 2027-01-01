import { useEffect, useMemo, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { calendarPeriods, isBrowsable, monthOf, monthWeeks, periodsOn, shiftMonth, weekBars } from '../../data/schedule/month'
import type { CalendarPeriod, PeriodGroup } from '../../data/schedule/month'
import { occurrencesOn, recurringRules } from '../../data/schedule/rules'
import { SHARD_SCHEDULE_START, SHARD_SOURCE_URL, shardOn } from '../../data/schedule/shards'
import type { ShardDay } from '../../data/schedule/shards'
import { estimateNextWindow } from '../../data/schedule/travelingSpirits'
import { addDays, skyDayOf, startOfSkyDay, weekday } from '../../data/schedule/zone'
import type { SkyDay } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import type { Locale } from '../../shared/i18n/translations'
import { ShardGem } from '../almanac/ShardGem'
import { AuthorityBadge } from '../almanac/TimelineList'
import { activityCopy, choose, entryName, shardColour, shardReward, text } from '../almanac/copy'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { clock, moment, skyDates } from '../almanac/time'

const groupCopy: Record<PeriodGroup, readonly [string, string]> = {
  season: ['Mùa', 'Season'], event: ['Sự kiện', 'Event'], spirit: ['Spirit ghé', 'Spirit visit'], bonus: ['Nhân thưởng', 'Bonus'],
}
const dayFormat = (locale: Locale, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...options })
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)
const periodName = ({ entries, estimate }: CalendarPeriod, locale: Locale) => estimate ? text(locale, 'Traveling Spirit, dự đoán', 'Traveling Spirit, estimate') : entries.map(entry => entryName(entry, locale)).join(', ')
const shardFor = (day: SkyDay) => day < SHARD_SCHEDULE_START ? null : shardOn(day)

export function MonthCalendar({ now, zone, day, onSelect }: { now: number; zone: string; day: SkyDay; onSelect: (day: SkyDay) => void }) {
  const { locale } = useLocale(), today = skyDayOf(now), month = monthOf(day)
  const grid = useRef<HTMLDivElement>(null), follow = useRef(false)
  // The focused day can move to another month, which replaces its button.
  useEffect(() => {
    if (!follow.current) return
    follow.current = false
    const button = grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest' })
  }, [day])

  const periods = useMemo(() => {
    const { startsOn, endsOn } = estimateNextWindow(startOfSkyDay(today))
    return [...calendarPeriods, { id: 'estimate', group: 'spirit', first: startsOn, last: endsOn, entries: [], estimate: true } satisfies CalendarPeriod]
  }, [today])
  const weeks = useMemo(() => {
    const days = monthWeeks(month), shown = periods.filter(({ first, last }) => first <= days.at(-1)![6] && last >= days[0][0])
    const long = dayFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    const label = (value: SkyDay, shard: ShardDay | null) => [long.format(new Date(value)), shard ? `${shardColour(shard, locale)}, ${shard.area}` : value < SHARD_SCHEDULE_START ? '' : text(locale, 'Không có mảnh vỡ', 'No shard'),
      ...periodsOn(value, shown).map(period => periodName(period, locale))].filter(Boolean).join('. ')
    return days.map(week => ({ days: week.map(value => { const shard = shardFor(value); return { day: value, shard, label: label(value, shard) } }), bars: weekBars(week, shown) }))
  }, [month, periods, locale])

  const move = (target: SkyDay, focus: boolean) => { if (target !== day && isBrowsable(target, today)) { follow.current = focus; onSelect(target) } }
  const openMonth = (count: number) => { const first = `${monthOf(shiftMonth(day, count))}-01`; move(monthOf(first) === monthOf(today) ? today : first, false) }
  const onKeyDown = (event: KeyboardEvent) => {
    const targets: Record<string, SkyDay> = {
      ArrowLeft: addDays(day, -1), ArrowRight: addDays(day, 1), ArrowUp: addDays(day, -7), ArrowDown: addDays(day, 7),
      Home: addDays(day, 1 - weekday(day)), End: addDays(day, 7 - weekday(day)), PageUp: shiftMonth(day, -1), PageDown: shiftMonth(day, 1),
    }
    if (!targets[event.key] || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    move(targets[event.key], true)
  }

  return (
    <div id="month" className="plan">
      <section className="panel month" aria-labelledby="month-title">
        <div className="month__head">
          <h2 id="month-title" className="section">{capital(dayFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(`${month}-01`)))}</h2>
          <div className="month__nav">
            <button type="button" className="round round--plain" disabled={!isBrowsable(shiftMonth(`${month}-01`, -1), today)} aria-label={text(locale, 'Tháng trước', 'Previous month')} onClick={() => openMonth(-1)}>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" /></svg>
            </button>
            <button type="button" className="button button--quiet" disabled={day === today} onClick={() => move(today, false)}>{text(locale, 'Hôm nay', 'Today')}</button>
            <button type="button" className="round round--plain" disabled={!isBrowsable(shiftMonth(`${month}-01`, 1), today)} aria-label={text(locale, 'Tháng sau', 'Next month')} onClick={() => openMonth(1)}>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5 16 12l-6.5 7" /></svg>
            </button>
          </div>
        </div>

        <div className="month-grid" role="grid" aria-labelledby="month-title" ref={grid} onKeyDown={onKeyDown}>
          <div className="month-grid__weekdays" role="row">
            {weeks[0].days.map(({ day: value }) => (
              <span key={value} role="columnheader" aria-label={dayFormat(locale, { weekday: 'long' }).format(new Date(value))}>
                {dayFormat(locale, { weekday: 'short' }).format(new Date(value))}
              </span>
            ))}
          </div>
          {weeks.map(({ days, bars }) => (
            <div key={days[0].day} className="month-week" role="row" style={{ gridTemplateRows: `var(--date-row) repeat(${Math.max(1, ...bars.map(({ lane }) => lane + 1))}, var(--bar-row)) minmax(var(--shard-row), 1fr)` }}>
              {days.map(({ day: value, shard, label }, index) => (
                <div key={value} role="gridcell" aria-selected={value === day} className={`month-day${monthOf(value) === month ? '' : ' month-day--outside'}`} style={{ gridColumn: index + 1 }}>
                  <button type="button" tabIndex={value === day ? 0 : -1} aria-current={value === today ? 'date' : undefined} aria-label={label} disabled={!isBrowsable(value, today)} onClick={() => move(value, true)}>
                    <span className="month-day__top">
                      <span className="month-day__date">{Number(value.slice(8))}</span>
                      {shard ? <span className="month-day__shard"><ShardGem strong={shard.strong} /></span> : null}
                    </span>
                  </button>
                </div>
              ))}
              {bars.map(({ period, from, to, lane, opens, closes }) => (
                <span key={period.id} aria-hidden="true" className={`month-bar month-bar--${period.group}${period.estimate ? ' month-bar--estimate' : ''}${opens ? ' month-bar--opens' : ''}${closes ? ' month-bar--closes' : ''}`} style={{ gridColumn: `${from + 1} / ${to + 2}`, gridRow: lane + 2 }}>
                  <span>{periodName(period, locale)}</span>
                </span>
              ))}
            </div>
          ))}
        </div>

        <DayStrip day={day} periods={periods} />

        <ul className="month-key">
          {(Object.keys(groupCopy) as PeriodGroup[]).map(group => <li key={group}><span className={`month-swatch month-swatch--${group}`} aria-hidden="true" />{choose(locale, groupCopy[group])}</li>)}
          <li><span className="month-swatch month-swatch--estimate" aria-hidden="true" />{text(locale, 'Dự đoán', 'Estimate')}</li>
          <li><ShardGem strong />{text(locale, 'Mảnh đỏ', 'Red shard')}</li>
          <li><ShardGem strong={false} />{text(locale, 'Mảnh đen', 'Black shard')}</li>
        </ul>
      </section>

      <DayDetails now={now} zone={zone} day={day} periods={periods} />
    </div>
  )
}

/** Where the details sit below the grid, this keeps the chosen day on screen. */
function DayStrip({ day, periods }: { day: SkyDay; periods: readonly CalendarPeriod[] }) {
  const { locale } = useLocale(), shard = shardFor(day)
  const count = periodsOn(day, periods).reduce((sum, { entries }) => sum + entries.length, 0)
  const openDetails = () => {
    const title = document.getElementById('day-title')
    title?.focus({ preventScroll: true })
    title?.scrollIntoView({ block: 'start' })
  }
  return <div className="day-strip">
    {shard ? <ShardGem strong={shard.strong} /> : null}
    <p><strong>{capital(dayFormat(locale, { weekday: 'long', day: 'numeric', month: 'numeric' }).format(new Date(day)))}</strong>
      <span>{shard ? shardColour(shard, locale) : text(locale, 'Không có mảnh vỡ', 'No shard')}, {text(locale, `${count} mục diễn ra`, `${count} running`)}</span></p>
    <button type="button" className="button button--quiet" onClick={openDetails}>{text(locale, 'Chi tiết', 'Details')}</button>
  </div>
}

function DayDetails({ now, zone, day, periods }: { now: number; zone: string; day: SkyDay; periods: readonly CalendarPeriod[] }) {
  const { locale } = useLocale(), shard = shardFor(day), today = skyDayOf(now)
  const running = periodsOn(day, periods)
  const special = recurringRules.filter(rule => (rule.weekdays || rule.monthDays) && occurrencesOn(rule, day).length)
  const localDay = (epoch: number) => new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'numeric' }).format(epoch)
  return (
    <aside className="day-details" aria-labelledby="day-title">
      <h3 id="day-title" className="day-details__title panel-title" tabIndex={-1} aria-live="polite">{capital(dayFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(day)))}</h3>
      <p className="day-details__reset">{day === today ? `${text(locale, 'Hôm nay trong Sky, bắt đầu', 'Today in Sky, started')} ` : `${text(locale, 'Ngày Sky bắt đầu', 'This Sky day starts')} `}{moment(startOfSkyDay(day), zone, locale)}</p>
      {shard ? (
        <div className={`day-shard day-shard--${shard.strong ? 'red' : 'black'}`}>
          <ShardGem strong={shard.strong} />
          <div>
            <p className="day-shard__place"><strong>{shard.area}</strong><br />{shard.realm}</p>
            <p>{shardColour(shard, locale)}, {text(locale, 'tối đa', 'up to')} {shardReward(shard, locale)}</p>
            <ul>
              {shard.eruptions.map(({ start, end }) => (
                <li key={start} className={end! <= now ? 'is-past' : start <= now ? 'is-running' : undefined}>
                  <strong>{clock(start, zone, locale)}–{clock(end!, zone, locale)}</strong>{' '}
                  <span>{start <= now && now < end! ? text(locale, 'đang rơi', 'down now') : localDay(start)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <p>{day < SHARD_SCHEDULE_START ? text(locale, 'Chưa có dữ liệu mảnh vỡ trước tháng 10/2022.', 'No shard data before October 2022.') : text(locale, 'Không có mảnh vỡ.', 'No shard falls.')}</p>
      )}
      {running.length ? (
        <ul className="day-periods">
          {running.map(period => (
            <li key={period.id}>
              <span className={`month-swatch month-swatch--${period.estimate ? 'estimate' : period.group}`} aria-hidden="true" />
              {period.estimate ? (
                <div>
                  <strong>{text(locale, 'Có thể có Traveling Spirit', 'A Traveling Spirit may visit')}</strong>
                  <p>{text(locale, 'Dự đoán theo nhịp 14 ngày, không phải thông báo.', 'Estimated from the 14-day rhythm, not announced.')} <Link to="/traveling-spirits">{text(locale, 'Cách tính', 'How it is worked out')}</Link></p>
                </div>
              ) : (
                <div>
                  {period.entries.map(entry => (
                    <div key={entry.id} className="day-periods__entry">
                      <strong>{entry.spiritIds.length ? <SpiritLinks ids={entry.spiritIds} /> : entryName(entry, locale)}</strong>
                      <p>
                        {entry.clock === 'stated' ? `${moment(entry.start, zone, locale)}${entry.end ? ` – ${moment(entry.end, zone, locale)}` : ''}` : skyDates(entry.start, entry.end, locale)}
                        {period.first === period.last ? '' : period.first === day ? text(locale, ', ngày đầu', ', first day') : period.last === day ? text(locale, ', ngày cuối', ', last day') : ''}
                      </p>
                      <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
                        <AuthorityBadge entry={entry} />
                        <span className="visually-hidden">{text(locale, 'Mở nguồn của', 'Open the source for')} {entryName(entry, locale)}</span>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{day > today ? text(locale, 'Chưa có mùa hay sự kiện nào được công bố cho ngày này.', 'No season or event has been announced for this day.') : text(locale, 'Không ghi nhận mùa hay sự kiện nào.', 'No season or event on record.')}</p>
      )}
      {special.length ? <ul className="day-specials">{special.map(rule => <li key={rule.id}><strong>{choose(locale, activityCopy[rule.id].name)}</strong> {choose(locale, activityCopy[rule.id].note)}</li>)}</ul> : null}
      <p className="section-note">{text(locale, 'Mảnh vỡ tính theo quy luật cộng đồng, không phải lịch của TGC. Một sự kiện có thể dời hoặc hủy.', 'Shards are calculated from a community pattern, not a TGC timetable. An event can move or cancel one.')} <a href={SHARD_SOURCE_URL} target="_blank" rel="noopener noreferrer">{text(locale, 'Xem quy luật', 'See the pattern')}</a></p>
    </aside>
  )
}
