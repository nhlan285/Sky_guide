import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { castOf, items as liveItems, itemsByOrigin, origins, pictureUrl, spirits } from '../../data/live/catalog'
import type { Category } from '../../data/itemLookup/model.ts'
import { spiritById as archiveSpiritById } from '../../data/archive/archive'
import { recurringRules, resolveRule } from '../../data/schedule/rules'
import { nextShard } from '../../data/schedule/shards'
import { timelineAt } from '../../data/schedule/timeline'
import { travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { useLocale } from '../../shared/i18n/useLocale'
import { SHOW_MUSIC } from '../../shared/config/experimental'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { DayRibbon, DayScene } from '../almanac/DayRibbon'
import { activityCopy, choose, entryName, shardColour, text } from '../almanac/copy'
import { Countdown, useNow, useZone } from '../almanac/time'
import { CategoryGlyph } from '../items/CategoryGlyph.tsx'
import { itemCopy } from '../items/copy.ts'
import { SpiritLinks } from '../spirits/SpiritLinks'
import { isWholeSpiritPicture } from '../stage/ItemCard'
import { skyVars } from '../stage/skies'
import { groupName, groupOf } from '../stage/words'
import type { ItemGroup } from '../stage/words'

const quickKinds: [group: ItemGroup, glyph: Category][] = [
  ['cape', 'cape'], ['hair', 'hair'], ['mask', 'mask'],
  ['outfit', 'outfit'], ['held', 'prop'], ['emote', 'expression'],
]
const kindSamples = quickKinds.map(([group, glyph]) => ({
  group,
  glyph,
  sample: liveItems.find(item => groupOf(item.type) === group && (group === 'emote' ? item.icon : item.picture)),
}))
const seasonDoorCast = castOf('season-abyss').filter(spirit => spirit.picture).slice(0, 5)
const spiritDoorCast = castOf('season-sanctuary').filter(spirit => spirit.picture).slice(0, 5)
const musicDoorItems = liveItems.filter(item => groupOf(item.type) === 'held' && item.picture && /harp|lyre|horn|piano|guitar|violin|flute|drum|bell|cello|ukulele/i.test(item.name)).slice(0, 4)
const seasonCount = origins.filter(origin => origin.kind === 'season').length

const waxRules = recurringRules.filter(rule => rule.category === 'wax')

function findLiveSpirit(archiveId: string | undefined) {
  if (!archiveId) return undefined
  const archived = archiveSpiritById.get(archiveId)
  if (!archived) return undefined
  const target = archived.name.toLowerCase()
  return spirits.find(spirit => spirit.name.toLowerCase() === target)
}

function findOriginItems(name: string | null) {
  if (!name) return []
  const needle = name.toLowerCase()
  const match = origins.find(origin => origin.name.toLowerCase() === needle || origin.name.toLowerCase().includes(needle) || needle.includes(origin.name.toLowerCase()))
  if (!match) return []
  return itemsByOrigin(match.id).filter(item => item.picture || item.icon).slice(0, 4)
}

/** Loaded on demand: the archive behind these lines is too large for the entry bundle. */
export function HubRibbon() {
  const now = useNow(60_000), [zone] = useZone()
  return <DayRibbon now={now} zone={zone} />
}

export function HubDayScene() {
  const { locale, t } = useLocale()
  const now = useNow(30_000)
  const [zone] = useZone()
  const { shard, eruption, active } = nextShard(now)
  const reward = shard.strong
    ? text(locale, `tối đa ${shard.reward} nến thăng hoa`, `up to ${shard.reward} ascended candles`)
    : text(locale, 'sáp thường', 'regular wax')
  return (
    <DayScene
      now={now}
      zone={zone}
      head={
        <>
          <div>
            <h1 id="page-title" className="title" tabIndex={-1}>{t('hub.title')}</h1>
            <p>{t('hub.subtitle')}</p>
          </div>
          <div className="day__fact">
            <strong>
              {shardColour(shard, locale)}{' '}
              {active
                ? <Countdown key={eruption.end} to={eruption.end!} prefix={text(locale, 'đang rơi, còn', 'down now,')} />
                : <Countdown key={eruption.start} to={eruption.start} prefix={text(locale, 'rơi sau', 'in')} />}
            </strong>
            <span>{shard.area}, {reward}</span>
          </div>
        </>
      }
    />
  )
}

export function HubOnNow() {
  const { locale } = useLocale()
  const now = useNow(15_000)
  const { current: currentVisit, next: nextVisit, previous: lastVisit } = travelingSpiritAt(now)
  const visit = currentVisit ?? nextVisit
  const featuredSpiritId = visit?.spiritIds[0] ?? lastVisit?.spiritIds[0]
  const archivedSpirit = featuredSpiritId ? archiveSpiritById.get(featuredSpiritId) : undefined
  const liveSpirit = findLiveSpirit(featuredSpiritId)
  const wholeSprite = liveSpirit ? isWholeSpiritPicture(liveSpirit) : false

  const running = timelineAt(now).current.filter(({ kind }) => kind !== 'traveling-spirit' && kind !== 'returning-spirits')
  const featuredEvent = running.find(({ kind }) => kind === 'event') ?? running[0] ?? null
  const eventThumbs = findOriginItems(featuredEvent?.name ?? null)

  return (
    <div className="on-now">
      <section id="traveling-spirit" className="panel visitor" tabIndex={-1}>
        <div>
          <h2>{currentVisit ? text(locale, 'Traveling Spirit đang ghé', 'Visiting Traveling Spirit') : text(locale, 'Traveling Spirit kế tiếp', 'Next Traveling Spirit')}</h2>
          <p className="big">
            {visit?.spiritIds.length
              ? archivedSpirit?.name ?? entryName(visit, locale)
              : visit
                ? entryName(visit, locale)
                : text(locale, 'Chưa công bố spirit', 'Spirit not announced yet')}
          </p>
          <p className="left">
            {visit
              ? currentVisit
                ? <Countdown key={visit.end} to={visit.end!} prefix={text(locale, 'Còn', 'Leaves in')} />
                : <Countdown key={visit.start} to={visit.start} prefix={text(locale, 'Tới sau', 'Arrives in')} />
              : archivedSpirit
                ? text(locale, `Gần nhất: ${archivedSpirit.name}`, `Most recent: ${archivedSpirit.name}`)
                : text(locale, 'Xem lịch sử các lượt ghé', 'See visit history')}
          </p>
          <Link className="button" to={featuredSpiritId ? `/spirits/${featuredSpiritId}` : '/traveling-spirits'}>
            {featuredSpiritId ? text(locale, 'Xem cây và tính nến', 'See tree & costs') : text(locale, 'Lịch sử Traveling Spirit', 'Traveling Spirit history')}
          </Link>
        </div>
        {liveSpirit?.picture ? (
          <FittedPicture
            className={wholeSprite ? 'visitor__whole' : undefined}
            src={pictureUrl(liveSpirit.picture, 'detail')}
            box={wholeSprite ? undefined : liveSpirit.box}
          />
        ) : null}
      </section>

      <section id="season-event" className="panel" tabIndex={-1}>
        <h2>{featuredEvent?.kind === 'season' ? text(locale, 'Mùa đang mở', 'Current season') : text(locale, 'Sự kiện đang mở', 'Current event')}</h2>
        {featuredEvent ? (
          <>
            <p className="big">{entryName(featuredEvent, locale)}</p>
            {featuredEvent.end ? (
              <p className="left"><Countdown key={featuredEvent.end} to={featuredEvent.end} prefix={text(locale, 'Còn', 'Ends in')} rough /></p>
            ) : null}
            {eventThumbs.length ? (
              <div className="thumbs">
                {eventThumbs.map(item => (
                  <Link key={item.id} to={`/items?q=${encodeURIComponent(item.name)}`} aria-label={item.name}>
                    <FittedPicture src={pictureUrl((item.picture ?? item.icon)!, 'cards')} box={item.picture ? item.box : undefined} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="hub-card-note"><Link className="link" to="/events">{text(locale, 'Xem chi tiết trên lịch Sky', 'See details on Sky calendar')}</Link></p>
            )}
          </>
        ) : (
          <>
            <p className="big">{text(locale, 'Chưa có sự kiện đang mở', 'No event running right now')}</p>
            <p className="hub-card-note"><Link className="link" to="/events">{text(locale, 'Mở lịch Sky', 'Open Sky calendar')}</Link></p>
          </>
        )}
      </section>

      <section className="panel">
        <h2>{text(locale, 'Lượt sáp kế tiếp', 'Next wax events')}</h2>
        <ul className="timers">
          {waxRules.map(rule => {
            const { current, next } = resolveRule(rule, now)
            const copy = activityCopy[rule.id]
            const label = copy ? choose(locale, copy.name) : rule.id
            return (
              <li key={rule.id}>
                <strong>{label}</strong>
                <span>
                  {current?.end
                    ? <Countdown key={current.end} to={current.end} prefix={text(locale, 'đang mở, còn', 'live,')} />
                    : next
                      ? <Countdown key={next.start} to={next.start} prefix={text(locale, 'sau', 'in')} />
                      : '—'}
                </span>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

export function HubVisualKinds() {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  return (
    <nav className="kinds" aria-label={copy.category}>
      {kindSamples.map(({ group, glyph, sample }) => {
        const hash = sample ? (group === 'emote' ? (sample.icon ?? sample.picture) : (sample.picture ?? sample.icon)) : undefined
        const box = sample && group !== 'emote' && sample.picture ? sample.box : undefined
        return (
          <Link key={group} to={`/items?type=${group}`}>
            {hash ? (
              <FittedPicture src={pictureUrl(hash, 'cards')} box={box} />
            ) : (
              <span className="fitted"><CategoryGlyph category={glyph} /></span>
            )}
            <span>{groupName(group, locale)}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function HubDoors() {
  const { locale, t } = useLocale()
  return (
    <section className="doors" aria-label={locale === 'vi' ? 'Lối vào nhanh' : 'Featured places'}>
      <Link className="scene door" style={skyVars({ id: 'season-abyss' }) as CSSProperties} to="/seasons">
        <Sky drift={false} towers={false} mist={false} />
        <h2 className="section">{locale === 'vi' ? 'Sân khấu mùa' : 'Season stage'}</h2>
        <p>{locale === 'vi' ? `${seasonCount} mùa. Chọn mùa, nhận ra spirit bằng hình, chạm vào là thấy món đồ.` : `${seasonCount} seasons. Pick a season, recognise spirits by sight, and tap to inspect their items.`}</p>
        <div className="door__cast">
          {seasonDoorCast.map(spirit => (
            <FittedPicture key={spirit.id} src={pictureUrl(spirit.picture!, 'cards')} box={spirit.box} />
          ))}
        </div>
      </Link>

      {SHOW_MUSIC ? (
        <Link className="scene door" style={skyVars({ id: 'season-aurora' }) as CSSProperties} to="/music">
          <Sky drift={false} towers={false} mist={false} />
          <h2 className="section">{t('nav.music')}</h2>
          <p>{locale === 'vi' ? '32 nhạc cụ và 12 tiếng gọi, chơi bằng phím máy hoặc ngón tay.' : '32 instruments and 12 calls, playable by keyboard or touch.'}</p>
          <div className="door__cast door__cast--items">
            {musicDoorItems.map(item => (
              <FittedPicture key={item.id} src={pictureUrl(item.picture!, 'cards')} box={item.box} />
            ))}
          </div>
        </Link>
      ) : (
        <Link className="scene door" style={skyVars({ id: 'season-sanctuary' }) as CSSProperties} to="/spirits">
          <Sky drift={false} towers={false} mist={false} />
          <h2 className="section">{t('nav.spirits')}</h2>
          <p>{locale === 'vi' ? 'Mọi cây spirit theo từng mùa — chạm món muốn mua để tính đường mở và số ngày chạy sáp.' : 'Every seasonal spirit tree — tap what you want to tally the path and wax-run days.'}</p>
          <div className="door__cast">
            {spiritDoorCast.map(spirit => (
              <FittedPicture key={spirit.id} src={pictureUrl(spirit.picture!, 'cards')} box={spirit.box} />
            ))}
          </div>
        </Link>
      )}
    </section>
  )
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
