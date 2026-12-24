import { Link } from 'react-router-dom'
import { archiveManifest } from '../../data/archive/archive'
import { officialEditions } from '../../data/events/officialEditions'
import { recurringRules, resolveRule } from '../../data/schedule/rules'
import { SHARD_SOURCE_URL, nextShard, shardOn } from '../../data/schedule/shards'
import type { ShardDay } from '../../data/schedule/shards'
import { timelineAt } from '../../data/schedule/timeline'
import { addDays, skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { SectionCard } from '../../shared/ui/primitives'
import { DayRibbon } from '../almanac/DayRibbon'
import { TimelineList } from '../almanac/TimelineList'
import { activityCopy, choose, text } from '../almanac/copy'
import { Countdown, ZoneSelect, clock, moment, useNow, useZone } from '../almanac/time'

export function Events() {
  const { locale } = useLocale(), now = useNow(10_000), [zone, setZone] = useZone()
  const { current, upcoming } = timelineAt(now), today = skyDayOf(now)
  const { shard, eruption, active } = nextShard(now)
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index)).map(day => ({ day, shard: shardOn(day) }))
  const reward = ({ strong, reward: amount }: ShardDay) => strong
    ? `${amount.toLocaleString(locale)} ${text(locale, 'nến thăng thiên', 'ascended candles')}` : `${amount.toLocaleString(locale)} ${text(locale, 'mảnh ánh sáng', 'pieces of light')}`
  const colour = ({ strong }: ShardDay) => strong ? text(locale, 'Mảnh đỏ', 'Red shard') : text(locale, 'Mảnh đen', 'Black shard')
  const activities = recurringRules.map(rule => ({ rule, ...resolveRule(rule, now) })).filter(({ next }) => next)
    .sort((a, b) => Number(Boolean(b.current)) - Number(Boolean(a.current)) || a.next!.start - b.next!.start)
  const latest = officialEditions[0]
  return <div className="information-page almanac-page">
    <Link className="text-link" to="/hub">← {text(locale, 'Về Khám phá', 'Back to Explore')}</Link>
    <div className="page-intro almanac-intro">
      <div><h1 id="page-title" tabIndex={-1}>{text(locale, 'Lịch Sky', 'Sky calendar')}</h1><p>{text(locale, 'Hôm nay có gì, còn bao lâu và nguồn từ đâu.', 'What is on today, how long it lasts and where each date comes from.')}</p></div>
      <ZoneSelect zone={zone} onChange={setZone} />
      <DayRibbon now={now} zone={zone} />
    </div>

    <SectionCard id="shard-now" title={active ? text(locale, 'Mảnh vỡ đang rơi', 'A shard is down now') : text(locale, 'Mảnh vỡ sắp tới', 'Next shard')}>
      <p className={`shard-now shard-now--${shard.strong ? 'red' : 'black'}`}><strong>{shard.area}</strong> <span>{shard.realm}</span></p>
      <p>{colour(shard)}, {text(locale, 'tối đa', 'up to')} {reward(shard)}. {active ? <Countdown key={eruption.end} to={eruption.end!} prefix={text(locale, 'Còn', 'Ends in')} /> : <Countdown key={eruption.start} to={eruption.start} prefix={text(locale, 'Rơi sau', 'Lands in')} />} ({moment(active ? eruption.end! : eruption.start, zone, locale)})</p>
      <details><summary>{text(locale, 'Bảy ngày tới', 'Next seven days')}</summary>
        <div className="table-scroll" tabIndex={0} role="group" aria-label={text(locale, 'Bảng mảnh vỡ bảy ngày tới', 'Shard table for the next seven days')}><table className="almanac-table">
          <thead><tr><th scope="col">{text(locale, 'Ngày Sky', 'Sky day')}</th><th scope="col">{text(locale, 'Nơi rơi', 'Where')}</th><th scope="col">{text(locale, 'Giờ rơi', 'Times')}</th></tr></thead>
          <tbody>{week.map(({ day, shard: value }) => <tr key={day}><th scope="row"><time dateTime={day}>{new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'numeric' }).format(new Date(day))}</time></th>
            {value ? <><td>{colour(value)}<br />{value.area}, {value.realm}</td><td>{value.eruptions.map(({ start, end }) => <span className="time-range" key={start}>{clock(start, zone, locale)}–{clock(end!, zone, locale)}</span>)}</td></> : <td colSpan={2}>{text(locale, 'Không có mảnh vỡ', 'No shard')}</td>}</tr>)}</tbody>
        </table></div>
      </details>
      <p className="section-note">{text(locale, 'Tính theo quy luật cộng đồng đã đối chiếu, không phải lịch của TGC. Một sự kiện có thể dời hoặc hủy mảnh vỡ.', 'Calculated from a community pattern, not a TGC timetable. An event can move or cancel a shard.')} <a href={SHARD_SOURCE_URL} target="_blank" rel="noopener noreferrer">{text(locale, 'Xem quy luật', 'See the pattern')}</a></p>
    </SectionCard>

    <SectionCard id="current-events" title={text(locale, 'Đang diễn ra', 'On now')}>
      {current.length ? <TimelineList entries={current} now={now} zone={zone} /> : <p>{text(locale, 'Không có mùa hoặc sự kiện nào trong dữ liệu đã đối chiếu.', 'No season or event is running in the reviewed data.')}</p>}
    </SectionCard>
    <SectionCard id="upcoming-events" title={text(locale, 'Sắp tới', 'Coming up')}>
      {upcoming.length ? <TimelineList entries={upcoming} now={now} zone={zone} /> : <p>{text(locale, `Chưa có mốc mới sau thông báo ngày ${latest.publishedOn}.`, `Nothing dated after the ${latest.publishedOn} announcement yet.`)}</p>}
      <p className="section-note">{text(locale, 'Mốc chỉ có ngày được đếm từ lúc đổi ngày, 00:00 ở Los Angeles.', 'Dates without a printed time are counted from the daily reset, midnight in Los Angeles.')}</p>
      <p><Link to="/traveling-spirits">{text(locale, 'Traveling Spirit và lịch sử ghé', 'Traveling Spirits and past visits')}</Link>, <Link to="/leaks">{text(locale, 'tin nhanh và tin rò rỉ', 'quick news and leaks')}</Link></p>
    </SectionCard>

    <SectionCard id="recurring" title={text(locale, 'Hoạt động lặp lại', 'Recurring activities')}>
      <ul className="activity-list">{activities.map(({ rule, current: running, next }) => <li key={rule.id} className={running ? 'is-running' : undefined}>
        <div><h3>{choose(locale, activityCopy[rule.id].name)}</h3><p>{choose(locale, activityCopy[rule.id].note)}</p></div>
        <div className="timeline-list__when">{running ? <Countdown key={running.end} to={running.end!} prefix={text(locale, 'Đang mở, còn', 'Open, ends in')} /> : <Countdown key={next!.start} to={next!.start} prefix={text(locale, 'Sau', 'In')} />}
          <span className="timeline-list__clock">{running ? `${text(locale, 'đợt kế', 'next')} ${moment(next!.start, zone, locale)}` : moment(next!.start, zone, locale)}</span></div>
      </li>)}</ul>
      <p className="section-note">{text(locale, 'Nhịp do người chơi quan sát và ghi lại.', 'Cadences observed and recorded by players.')} <a href={recurringRules[0].sourceUrl} target="_blank" rel="noopener noreferrer">ThatSkyApplication</a></p>
    </SectionCard>

    <SectionCard id="event-source" title={text(locale, 'Nguồn và độ mới', 'Sources and freshness')}>
      <p>{text(locale, 'Thông báo chính thức mới nhất đã đối chiếu:', 'Latest official post reviewed:')} <a href={latest.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{latest.title}</a> ({latest.publishedOn}).</p>
      <p>{text(locale, 'Các mốc còn lại lấy từ ThatSkyApplication và đối chiếu với SkyGame-Data, chụp ngày', 'Other dates come from ThatSkyApplication and are checked against SkyGame-Data, captured on')} {archiveManifest.generatedAt.slice(0, 10)}. <a href="/licenses/sky-archive-sources.txt">{text(locale, 'Giấy phép', 'Licences')}</a></p>
      <p>{text(locale, 'Trang không tự tải tin mới. Đếm ngược dùng đồng hồ trên thiết bị của bạn.', 'This page does not fetch news by itself. Countdowns use your device clock.')}</p>
      <Link className="button button--quiet" to="/archive">{text(locale, 'Mở kho lịch sử', 'Open the archive')}</Link>
    </SectionCard>
  </div>
}
