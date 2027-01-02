import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { archive, archiveManifest, liveSource, spiritById as archiveSpiritById } from '../../data/archive/archive'
import { timeline } from '../../data/schedule/timeline'
import type { TimelineEntry } from '../../data/schedule/timeline'
import { skyDayOf } from '../../data/schedule/zone'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard, TextInput } from '../../shared/ui/primitives'
import { AuthorityBadge } from '../almanac/TimelineList'
import { choose, entryName, kindCopy, text } from '../almanac/copy'
import { clock, skyDates, useNow } from '../almanac/time'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { liveOriginFor, liveSpiritFor } from '../spirits/liveLookup'
import { SpiritFace } from '../stage/ItemCard'
import { Emblem } from '../stage/OriginPicker'

const SKY = 'America/Los_Angeles'
const yearOf = ({ start }: TimelineEntry) => skyDayOf(start).slice(0, 4)
const notes = new Map([...archive.seasons, ...archive.events, ...archive.visits].map(record => [record.id, record.crossCheckNote]))
type Kind = 'all' | 'season' | 'event' | 'bonus' | 'spirits'
const matchesKind = (entry: TimelineEntry, kind: Kind) => kind === 'all' || entry.kind === kind || (kind === 'spirits' && (entry.kind === 'traveling-spirit' || entry.kind === 'returning-spirits'))

export function Archive() {
  const { locale } = useLocale(), id = useId(), now = useNow(60_000)
  const past = timeline.filter(({ start }) => start <= now), years = [...new Set(past.map(yearOf))].reverse()
  const [year, setYear] = useState('latest'), [kind, setKind] = useState<Kind>('all'), [query, setQuery] = useState('')
  const search = query.trim().toLocaleLowerCase(), selected = year === 'latest' ? years[0] : year
  const rows = past.filter(entry => (search || selected === 'all' || yearOf(entry) === selected) && matchesKind(entry, kind) && entryName(entry, locale).toLocaleLowerCase().includes(search)).reverse()

  return (
    <div className="almanac-page">
      <section className="scene scene--melts read-head">
        <Sky />
        <div className="intro">
          <Link className="text-link" to="/events">← {text(locale, 'Lịch Sky', 'Sky calendar')}</Link>
          <h1 id="page-title" className="title" tabIndex={-1}>{text(locale, 'Kho lịch sử Sky', 'Sky archive')}</h1>
          <p>{text(locale, `${archive.seasons.length} mùa, ${archive.events.length} sự kiện, ${archive.bonuses.length} đợt nhân thưởng và ${archive.visits.length} đợt spirit ghé, từ 2019 đến nay.`, `${archive.seasons.length} seasons, ${archive.events.length} events, ${archive.bonuses.length} bonus periods and ${archive.visits.length} spirit visits since 2019.`)}</p>
        </div>
      </section>

      <div className="ground reading reading--wide">
        <SectionCard id="archive-list" title={search ? text(locale, 'Kết quả trong mọi năm', 'Results from every year') : selected === 'all' ? text(locale, 'Mọi năm', 'Every year') : text(locale, `Năm ${selected}`, selected)}>
          <div className="almanac-filters">
            <TextInput id={`${id}-query`} type="search" label={text(locale, 'Tên mùa, sự kiện hoặc spirit', 'Season, event or spirit')} value={query} onChange={event => setQuery(event.target.value)} />
            <div className="input-field"><label htmlFor={`${id}-year`}>{text(locale, 'Năm', 'Year')}</label><select id={`${id}-year`} value={selected} onChange={event => setYear(event.target.value)}>{years.map(value => <option key={value}>{value}</option>)}<option value="all">{text(locale, 'Tất cả', 'All')}</option></select></div>
            <div className="input-field"><label htmlFor={`${id}-kind`}>{text(locale, 'Loại', 'Type')}</label><select id={`${id}-kind`} value={kind} onChange={event => setKind(event.target.value as Kind)}><option value="all">{text(locale, 'Tất cả', 'All')}</option><option value="season">{choose(locale, kindCopy.season)}</option><option value="event">{choose(locale, kindCopy.event)}</option><option value="bonus">{choose(locale, kindCopy.bonus)}</option><option value="spirits">{text(locale, 'Spirit ghé', 'Spirit visits')}</option></select></div>
          </div>
          <p role="status">{text(locale, `${rows.length} mục`, `${rows.length} entries`)}</p>
          {!rows.length ? <Button className="button--quiet" onClick={() => { setQuery(''); setKind('all') }}>{text(locale, 'Xóa bộ lọc', 'Clear filters')}</Button> : (
            <ul className="timeline-list timeline-list--archive">
              {rows.map(entry => {
                const firstSpirit = entry.spiritIds.length ? archiveSpiritById.get(entry.spiritIds[0]) : undefined
                const liveSpirit = firstSpirit ? liveSpiritFor({ name: firstSpirit.name, seasonId: firstSpirit.seasonId, realm: null }) : undefined
                const liveOrigin = !liveSpirit && entry.name ? liveOriginFor(entry.name) : undefined
                return (
                  <li key={entry.id}>
                    <div className="archive-row__who">
                      {liveSpirit ? <SpiritFace spirit={liveSpirit} /> : liveOrigin ? <Emblem origin={liveOrigin} /> : <span className={`archive-row__mark archive-row__mark--${entry.kind}`} aria-hidden="true">✦</span>}
                      <div>
                        <h3>{entry.spiritIds.length ? <SpiritLinks ids={entry.spiritIds} /> : entryName(entry, locale)}</h3>
                        <p>{choose(locale, kindCopy[entry.kind])}</p>
                      </div>
                    </div>
                    <span>{skyDates(entry.start, entry.end, locale)}{entry.clock === 'stated' ? `, ${clock(entry.start, SKY, locale)}` : ''}</span>
                    <a className="timeline-list__source" href={entry.sourceUrl} target="_blank" rel="noopener noreferrer"><AuthorityBadge entry={entry} /><span className="visually-hidden">{text(locale, 'Mở nguồn của', 'Open the source for')} {entryName(entry, locale)}</span></a>
                    {notes.get(entry.id) ? <p className="timeline-list__note" lang="en">{notes.get(entry.id)}</p> : null}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="section-note">{text(locale, '“Ngày chính thức” nghĩa là TGC đã công bố ngày, còn tên spirit hoặc màu do cộng đồng ghi lại.', '“Official dates” means TGC published the dates, while the spirit or colours were recorded by the community.')} {text(locale, 'Ngày theo lịch Los Angeles, như trong thông báo của game. K17 là SkyGame-Data, nguồn dùng để đối chiếu.', 'Dates follow the Los Angeles calendar, as the game announces them. K17 is SkyGame-Data, the source used for cross-checking.')}</p>
        </SectionCard>

        <SectionCard id="archive-source" title={text(locale, 'Kho này từ đâu ra', 'Where this comes from')}>
          <p><a href={`https://github.com/${archiveManifest.source.repository}/tree/${archiveManifest.source.revision}/packages/utility`} target="_blank" rel="noopener noreferrer">ThatSkyApplication</a>, {text(locale, 'đối chiếu với', 'checked against')} <a href={`https://github.com/${archiveManifest.crossCheck.repository}`} target="_blank" rel="noopener noreferrer">SkyGame-Data {archiveManifest.crossCheck.version}</a>. {text(locale, 'Cả hai dùng giấy phép MIT.', 'Both are MIT licensed.')} <a href="/licenses/sky-archive-sources.txt">{text(locale, 'Đọc giấy phép', 'Read the licences')}</a></p>
          <p>{text(locale, `Khi hai nguồn khác nhau, kho giữ nguyên cả hai và ghi rõ. ${archiveManifest.crossCheck.onlyInCrossCheck.length} đợt ghé chỉ có ở SkyGame-Data nên chưa được đưa vào bảng.`, `Where the sources differ, both values are kept and shown. ${archiveManifest.crossCheck.onlyInCrossCheck.length} visits appear only in SkyGame-Data, so they are not in the table.`)} {text(locale, `Mốc mới hơn ngày ${archiveManifest.generatedAt.slice(0, 10)} lấy từ`, `Dates newer than ${archiveManifest.generatedAt.slice(0, 10)} come from`)} <a href={liveSource.url} target="_blank" rel="noopener noreferrer">SkyGame-Data {liveSource.version}</a>{text(locale, ', chỉ có một nguồn.', ', a single source.')}</p>
        </SectionCard>
      </div>
    </div>
  )
}
