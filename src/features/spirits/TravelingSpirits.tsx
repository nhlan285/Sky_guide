import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { treeSpiritById } from '../../data/spiritTrees/trees'
import { archive, archiveManifest, pinnedArchive, seasonById } from '../../data/archive/archive'
import { intelForWindow, publishedIntel } from '../../data/intel/intel'
import { estimateNextWindow, spiritRecords, travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { addDays, skyDayOf, startOfSkyDay } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard, StatusBadge, TextInput } from '../../shared/ui/primitives'
import { TimelineList } from '../almanac/TimelineList'
import { entryName, text } from '../almanac/copy'
import { Countdown, ZoneSelect, moment, skyDates, useNow, useZone } from '../almanac/time'
import { IntelCard } from '../intel/IntelCard'
import { SpiritLinks, spiritUrl } from './SpiritLinks'
import { SpiritTree } from './SpiritTree'
import { VisitPath } from './VisitPath'

type Order = 'away' | 'recent' | 'visits' | 'name'
const PAGE = 24

export function TravelingSpirits() {
  const { locale } = useLocale(), id = useId(), now = useNow(10_000), [zone, setZone] = useZone()
  const [query, setQuery] = useState(''), [season, setSeason] = useState('all'), [order, setOrder] = useState<Order>('away'), [shown, setShown] = useState(PAGE)
  const { current, next, previous } = travelingSpiritAt(now), estimate = estimateNextWindow(now)
  const news = next ? intelForWindow(publishedIntel, skyDayOf(next.start)) : []
  const records = spiritRecords(now), search = query.trim().toLocaleLowerCase()
  const matches = records.filter(({ spirit }) => (season === 'all' || spirit.seasonId === season) && spirit.name.toLocaleLowerCase().includes(search))
  if (order === 'recent') matches.reverse()
  if (order === 'visits') matches.sort((a, b) => b.visits.length - a.visits.length || a.spirit.name.localeCompare(b.spirit.name))
  if (order === 'name') matches.sort((a, b) => a.spirit.name.localeCompare(b.spirit.name))
  const narrow = (change: () => void) => { change(); setShown(PAGE) }
  const last = current ?? previous
  // The tree shown first: who is here, else who is announced, else the latest visitor.
  const [picked, setPicked] = useState(''), featured = [current, next, previous].find(entry => entry?.spiritIds.length)?.spiritIds[0], treeId = picked || featured
  const returned = records.filter(({ spirit, visits }) => visits.length && treeSpiritById.get(spirit.id)?.trees.length).sort((a, b) => a.spirit.name.localeCompare(b.spirit.name))

  return (
    <div className="almanac-page">
      <section className="scene scene--melts read-head">
        <Sky />
        <div className="intro day__head">
          <div>
            <Link className="text-link" to="/events">← {text(locale, 'Lịch Sky', 'Sky calendar')}</Link>
            <h1 id="page-title" className="title" tabIndex={-1}>Traveling Spirit</h1>
            <p>{text(locale, `Ai đang ghé, khi nào tới lượt kế tiếp và ${archive.visits.length} đợt ghé từ năm 2020.`, `Who is here, when the next one arrives, and ${archive.visits.length} visits since 2020.`)}</p>
            <div className="events-zone"><ZoneSelect zone={zone} onChange={setZone} /></div>
          </div>
          {current ? (
            <div className="day__fact">
              <strong><Countdown key={current.end} to={current.end!} prefix={text(locale, `${entryName(current, locale)} đang ghé, còn`, `${entryName(current, locale)} is here, leaves in`)} /></strong>
            </div>
          ) : next ? (
            <div className="day__fact">
              <strong><Countdown key={next.start} to={next.start} prefix={text(locale, 'Đợt kế tiếp tới sau', 'The next visit starts in')} /></strong>
            </div>
          ) : null}
        </div>
      </section>

      <div className="ground reading reading--wide">
        <div className="panel"><VisitPath now={now} /></div>

        <SectionCard id="ts-now" title={current ? text(locale, 'Đang ghé', 'Here now') : text(locale, 'Đợt kế tiếp', 'Next visit')}>
          {current ? <TimelineList entries={[current]} now={now} zone={zone} /> : null}
          {next ? <TimelineList entries={[next]} now={now} zone={zone} /> : <p>{text(locale, 'TGC chưa công bố đợt kế tiếp trong các thông báo đã đối chiếu.', 'TGC has not announced the next visit in the posts reviewed so far.')}</p>}
          {next && !next.spiritIds.length && !news.length ? <p>{text(locale, 'Mới có ngày, chưa có tên. Tên spirit thường được công bố sát ngày tới.', 'Only the dates are known. The spirit is usually named shortly before it arrives.')}</p> : null}
          {news.map(record => <IntelCard key={record.id} record={record} />)}
          {!current && last ? <p>{text(locale, 'Gần nhất:', 'Most recent:')} <strong><SpiritLinks ids={last.spiritIds} /></strong>, {skyDates(last.start, last.end, locale)}.</p> : null}
        </SectionCard>

        {treeId ? (
          <SectionCard id="ts-tree" title={text(locale, 'Cây và tính nến', 'Tree and candle count')}>
            <div className="input-field tree-picker">
              <label htmlFor={`${id}-tree`}>{text(locale, 'Spirit từng quay lại', 'Spirits that have returned')}</label>
              <select id={`${id}-tree`} value={treeId} onChange={event => setPicked(event.target.value)}>
                {treeId === featured && !returned.some(({ spirit }) => spirit.id === treeId) ? <option value={treeId}>{treeSpiritById.get(treeId)!.name}</option> : null}
                {returned.map(({ spirit }) => <option key={spirit.id} value={spirit.id}>{spirit.name}</option>)}
              </select>
            </div>
            <SpiritTree key={treeId} spirit={treeSpiritById.get(treeId)!} now={now} />
            <p><Link to={spiritUrl(treeId)}>{text(locale, `Trang của ${treeSpiritById.get(treeId)!.name}: từng món, giá trong mùa và các lần quay lại`, `${treeSpiritById.get(treeId)!.name}: every item, in-season prices and past visits`)}</Link></p>
          </SectionCard>
        ) : null}

        <SectionCard id="ts-estimate" title={text(locale, 'Sau đó thì sao?', 'And after that?')} badge={<StatusBadge tone="warning">{text(locale, 'Ước tính', 'Estimate')}</StatusBadge>}>
          <p>{text(locale, 'Nếu nhịp hai tuần tiếp tục, đợt chưa công bố gần nhất sẽ là', 'If the two-week rhythm continues, the first unannounced visit would be')} <strong>{skyDates(startOfSkyDay(estimate.startsOn), startOfSkyDay(addDays(estimate.endsOn, 1)), locale)}</strong> ({text(locale, 'từ', 'from')} {moment(startOfSkyDay(estimate.startsOn), zone, locale)}).</p>
          <p className="section-note">{text(locale, `${estimate.regularGaps} trong ${estimate.observedGaps} khoảng cách gần nhất đúng 14 ngày. Đây là phép tính, không phải thông báo, và không đoán được spirit nào sẽ tới.`, `${estimate.regularGaps} of the last ${estimate.observedGaps} gaps were exactly 14 days. This is arithmetic, not an announcement, and it cannot tell which spirit comes.`)}</p>
        </SectionCard>

        <SectionCard id="ts-history" title={text(locale, 'Lịch sử từng spirit', 'History by spirit')}>
          <div className="almanac-filters">
            <TextInput id={`${id}-query`} type="search" label={text(locale, 'Tên spirit', 'Spirit name')} value={query} onChange={event => narrow(() => setQuery(event.target.value))} />
            <div className="input-field"><label htmlFor={`${id}-season`}>{text(locale, 'Mùa', 'Season')}</label><select id={`${id}-season`} value={season} onChange={event => narrow(() => setSeason(event.target.value))}>
              <option value="all">{text(locale, 'Tất cả', 'All')}</option>{archive.seasons.filter(value => Date.parse(value.endsAt) <= now).map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select></div>
            <div className="input-field"><label htmlFor={`${id}-order`}>{text(locale, 'Sắp xếp', 'Sort by')}</label><select id={`${id}-order`} value={order} onChange={event => narrow(() => setOrder(event.target.value as Order))}>
              <option value="away">{text(locale, 'Vắng lâu nhất', 'Longest away')}</option><option value="recent">{text(locale, 'Mới ghé nhất', 'Most recent')}</option><option value="visits">{text(locale, 'Ghé nhiều nhất', 'Most visits')}</option><option value="name">{text(locale, 'Tên', 'Name')}</option></select></div>
          </div>
          <p role="status">{text(locale, `${matches.length} spirit`, `${matches.length} spirits`)}</p>
          {!matches.length ? <Button className="button--quiet" onClick={() => narrow(() => { setQuery(''); setSeason('all') })}>{text(locale, 'Xóa bộ lọc', 'Clear filters')}</Button> : (
            <ul className="spirit-ledger">
              {matches.slice(0, shown).map(({ spirit, visits, daysAway }) => (
                <li key={spirit.id}>
                  <Link to={spiritUrl(spirit.id)}>
                    <span className="spirit-ledger__name">{spirit.name}</span>
                    <span className="spirit-ledger__season">{seasonById.get(spirit.seasonId)!.name}</span>
                    <span className="spirit-ledger__away">{visits.length ? text(locale, `Ghé ${visits.length} lần, vắng ${daysAway} ngày`, `${visits.length} ${visits.length === 1 ? 'visit' : 'visits'}, away ${daysAway} days`) : text(locale, `Chưa trở lại, ${daysAway} ngày từ khi mùa kết thúc`, `Never returned, ${daysAway} days since its season`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {shown < matches.length ? <Button className="button--quiet spirit-more" onClick={() => setShown(shown + PAGE)}>{text(locale, `Xem thêm ${Math.min(PAGE, matches.length - shown)}`, `Show ${Math.min(PAGE, matches.length - shown)} more`)}</Button> : null}
          <p className="section-note">{text(locale, '“Ngày chính thức” nghĩa là TGC đã công bố ngày, còn tên spirit hoặc màu do cộng đồng ghi lại.', '“Official dates” means TGC published the dates, while the spirit or colours were recorded by the community.')} {text(locale, 'Vắng lâu không có nghĩa là sắp trở lại.', 'A long absence does not mean a spirit is due.')} {archiveManifest.crossCheck.visits.match}/{pinnedArchive.visits.length} {text(locale, `đợt ghé tới ngày ${archiveManifest.generatedAt.slice(0, 10)} khớp giữa hai nguồn cộng đồng.`, `visits up to ${archiveManifest.generatedAt.slice(0, 10)} agree between two community sources.`)} <Link to="/spirits">{text(locale, 'Tính đường mở khóa cây spirit', 'Estimate a spirit unlock path')}</Link></p>
        </SectionCard>
      </div>
    </div>
  )
}
