import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { archiveManifest, liveSource } from '../../data/archive/archive'
import { officialEditions } from '../../data/events/officialEditions'
import { readDay } from '../../data/schedule/month'
import { recurringRules, resolveRule } from '../../data/schedule/rules'
import { nextShard } from '../../data/schedule/shards'
import { timelineAt } from '../../data/schedule/timeline'
import { skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { SectionCard } from '../../shared/ui/primitives'
import { DayScene } from '../almanac/DayRibbon'
import { TimelineList } from '../almanac/TimelineList'
import { activityCopy, choose, shardColour, shardReward, text } from '../almanac/copy'
import { Countdown, ZoneSelect, moment, useNow, useZone } from '../almanac/time'
import { MonthCalendar } from './MonthCalendar'

export function Events() {
  const { locale } = useLocale(), now = useNow(10_000), [zone, setZone] = useZone()
  const today = skyDayOf(now)
  // Choosing a day re-renders the page; none of this depends on that choice.
  const { current, upcoming, shard, eruption, active, activities, wax } = useMemo(() => {
    const rules = recurringRules.map(rule => ({ rule, ...resolveRule(rule, now) }))
    return {
      ...timelineAt(now),
      ...nextShard(now),
      wax: rules.filter(({ rule }) => rule.category === 'wax'),
      activities: rules.filter(({ next }) => next).sort((a, b) => Number(Boolean(b.current)) - Number(Boolean(a.current)) || a.next!.start - b.next!.start),
    }
  }, [now])
  // The address only mirrors the choice, so a day can be shared.
  const [search, setSearch] = useSearchParams(), [picked, setPicked] = useState(() => search.get('day')), day = readDay(picked, today)
  const selectDay = (value: string) => { setPicked(value === today ? null : value); setSearch(value === today ? {} : { day: value }, { replace: true, preventScrollReset: true }) }
  const latest = officialEditions[0]

  const head = (
    <>
      <div>
        <h1 id="page-title" className="title" tabIndex={-1}>{text(locale, 'Lịch Sky', 'Sky calendar')}</h1>
        <div className="events-sub">
          <p>{text(locale, '24 giờ tới trên bầu trời của bạn.', 'The next 24 hours in your sky.')}</p>
          <div className="events-zone"><ZoneSelect zone={zone} onChange={setZone} /></div>
        </div>
      </div>
      <div className="day__fact">
        <strong>
          {active
            ? <Countdown key={eruption.end} to={eruption.end!} prefix={text(locale, `${shardColour(shard, locale)} đang rơi, còn`, `${shardColour(shard, locale)} down now, ends in`)} />
            : <Countdown key={eruption.start} to={eruption.start} prefix={text(locale, `${shardColour(shard, locale)} rơi sau`, `${shardColour(shard, locale)} lands in`)} />}
        </strong>
        <span>{shard.area}, {text(locale, 'tối đa', 'up to')} {shardReward(shard, locale)}</span>
      </div>
    </>
  )

  return (
    <div className="almanac-page almanac-page--calendar">
      <DayScene now={now} zone={zone} short scrubbable head={head} />

      <div className="ground ground--events">
        <MonthCalendar now={now} zone={zone} day={day} onSelect={selectDay} />

        <div className="events-extra">
          <section className="panel today__wax" aria-labelledby="wax-title">
            <h2 id="wax-title" className="panel-title">{text(locale, 'Lượt sáp kế tiếp', 'Next wax')}</h2>
            <ul>
              {wax.map(({ rule, current: running, next }) => (
                <li key={rule.id} className={running ? 'is-running' : undefined}>
                  <strong>{choose(locale, activityCopy[rule.id].name)}</strong>{' '}
                  {running
                    ? <Countdown key={running.end} to={running.end!} prefix={text(locale, 'đang mở, còn', 'open, ends in')} />
                    : <Countdown key={next!.start} to={next!.start} prefix={text(locale, 'sau', 'in')} />}
                </li>
              ))}
            </ul>
          </section>

          <SectionCard id="current-events" title={text(locale, 'Đang diễn ra', 'On now')}>
            {current.length ? <TimelineList entries={current} now={now} zone={zone} /> : <p>{text(locale, 'Không có mùa hoặc sự kiện nào trong dữ liệu đã đối chiếu.', 'No season or event is running in the reviewed data.')}</p>}
          </SectionCard>

          <SectionCard id="upcoming-events" title={text(locale, 'Sắp tới', 'Coming up')}>
            {upcoming.length ? <TimelineList entries={upcoming} now={now} zone={zone} /> : <p>{text(locale, `Chưa có mốc mới sau thông báo ngày ${latest.publishedOn}.`, `Nothing dated after the ${latest.publishedOn} announcement yet.`)}</p>}
            <p className="section-note">{text(locale, 'Mốc chỉ có ngày được đếm từ lúc đổi ngày, 00:00 ở Los Angeles.', 'Dates without a printed time are counted from the daily reset, midnight in Los Angeles.')}</p>
            <p><Link to="/traveling-spirits">{text(locale, 'Traveling Spirit và lịch sử ghé', 'Traveling Spirits and past visits')}</Link>, <Link to="/leaks">{text(locale, 'tin nhanh và tin rò rỉ', 'quick news and leaks')}</Link></p>
          </SectionCard>

          <SectionCard id="recurring" title={text(locale, 'Hoạt động lặp lại', 'Recurring activities')}>
            <ul className="activity-list">
              {activities.map(({ rule, current: running, next }) => (
                <li key={rule.id} className={running ? 'is-running' : undefined}>
                  <div><h3>{choose(locale, activityCopy[rule.id].name)}</h3><p>{choose(locale, activityCopy[rule.id].note)}</p></div>
                  <div className="timeline-list__when">
                    {running
                      ? <Countdown key={running.end} to={running.end!} prefix={text(locale, 'Đang mở, còn', 'Open, ends in')} />
                      : <Countdown key={next!.start} to={next!.start} prefix={text(locale, 'Sau', 'In')} />}
                    <span className="timeline-list__clock">{running ? `${text(locale, 'đợt kế', 'next')} ${moment(next!.start, zone, locale)}` : moment(next!.start, zone, locale)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="section-note">{text(locale, 'Nhịp do người chơi quan sát và ghi lại.', 'Cadences observed and recorded by players.')} <a href={recurringRules[0].sourceUrl} target="_blank" rel="noopener noreferrer">ThatSkyApplication</a></p>
          </SectionCard>

          <SectionCard id="event-source" title={text(locale, 'Nguồn và độ mới', 'Sources and freshness')}>
            <p>{text(locale, 'Thông báo chính thức mới nhất đã đối chiếu:', 'Latest official post reviewed:')} <a href={latest.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{latest.title}</a> ({latest.publishedOn}).</p>
            <p>{text(locale, 'Các mốc còn lại lấy từ ThatSkyApplication và đối chiếu với SkyGame-Data, chụp ngày', 'Other dates come from ThatSkyApplication and are checked against SkyGame-Data, captured on')} {archiveManifest.generatedAt.slice(0, 10)}. {text(locale, 'Mốc mới hơn lấy từ', 'Newer dates come from')} <a href={liveSource.url} target="_blank" rel="noopener noreferrer">SkyGame-Data {liveSource.version}</a>{text(locale, ', máy kiểm tra mỗi ngày.', ', checked every day.')} <a href="/licenses/sky-archive-sources.txt">{text(locale, 'Giấy phép', 'Licences')}</a></p>
            <p>{text(locale, 'Trang không tự tải tin mới. Đếm ngược dùng đồng hồ trên thiết bị của bạn.', 'This page does not fetch news by itself. Countdowns use your device clock.')}</p>
            <Link className="button button--quiet" to="/archive">{text(locale, 'Mở kho lịch sử', 'Open the archive')}</Link>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
