import { Component, lazy, Suspense } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { castOf, items as liveItems, origins, pictureUrl } from '../../data/live/catalog'
import { officialEditions } from '../../data/events/officialEditions'
import { catalogueSummary } from '../../data/itemLookup/summary.ts'
import type { Category } from '../../data/itemLookup/model.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { Button, StatusBadge, TextInput } from '../../shared/ui/primitives'
import { itemCopy } from '../items/copy.ts'
import { CategoryGlyph } from '../items/CategoryGlyph.tsx'
import { SourceCredits } from '../items/SourceCredits.tsx'
import { skyVars } from '../stage/skies'
import { groupName, groupOf } from '../stage/words'
import type { ItemGroup } from '../stage/words'

const quickKinds: [group: ItemGroup, glyph: Category][] = [
  ['cape', 'cape'], ['hair', 'hair'], ['mask', 'mask'],
  ['outfit', 'outfit'], ['held', 'prop'], ['emote', 'expression'],
]

function sampleForGroup(group: ItemGroup) {
  const preferIcon = group === 'emote'
  return liveItems.find(item => groupOf(item.type) === group && (preferIcon ? item.icon : item.picture))
}

const kindSamples = quickKinds.map(([group, glyph]) => ({ group, glyph, sample: sampleForGroup(group) }))
const seasonDoorCast = castOf('season-abyss').filter(spirit => spirit.picture).slice(0, 5)
const musicDoorItems = liveItems.filter(item => groupOf(item.type) === 'held' && item.picture && /harp|lyre|horn|piano|guitar|violin|flute|drum|bell|cello|ukulele/i.test(item.name)).slice(0, 4)
const seasonCount = origins.filter(origin => origin.kind === 'season').length

const live = () => import('./HubToday')
const HubDayScene = lazy(() => live().then(module => ({ default: module.HubDayScene })))
const HubOnNow = lazy(() => live().then(module => ({ default: module.HubOnNow })))

/** The live sections are an extra: if their chunk fails, the links below still work. */
class Optional extends Component<{ children: ReactNode; fallback?: ReactNode; className?: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return this.props.fallback ?? null
    return <div className={this.props.className}><Suspense fallback={this.props.fallback ?? null}>{this.props.children}</Suspense></div>
  }
}

export function Hub() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const copy = itemCopy[locale]
  const latest = officialEditions.slice(0, 3)
  const totalCount = liveItems.length.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')

  const moreShortcuts = [
    { to: '/wardrobe', label: t('nav.wardrobe') },
    { to: '/spirits', label: t('nav.spirits') },
    { to: '/traveling-spirits', label: t('hub.ts') },
    { to: '/events', label: t('nav.events') },
    { to: '/archive', label: t('nav.archive') },
    { to: '/media', label: t('nav.media') },
    { to: '/leaks', label: t('nav.leaks') },
    { to: '/about', label: t('nav.about') },
  ]

  const dayFallback = (
    <section className="scene scene--melts day">
      <Sky />
      <div className="intro day__head">
        <div>
          <h1 id="page-title" className="title" tabIndex={-1}>{t('hub.title')}</h1>
          <p>{t('hub.subtitle')}</p>
        </div>
      </div>
    </section>
  )

  return (
    <div className="hub-page">
      <Optional fallback={dayFallback}>
        <HubDayScene />
      </Optional>

      <div className="ground">
        <Optional className="hub-on-now" fallback={<div className="on-now on-now--waiting"><div className="panel" /><div className="panel" /><div className="panel" /></div>}>
          <HubOnNow />
        </Optional>

        <section id="item-lookup" className="by-eye" aria-labelledby="by-eye-title" tabIndex={-1}>
          <div className="by-eye__head">
            <h2 id="by-eye-title" className="section">{locale === 'vi' ? 'Tìm món bằng mắt' : 'Browse items by sight'}</h2>
            <Link className="link" to="/items">{locale === 'vi' ? `Xem cả ${totalCount} món` : `See all ${totalCount} items`}</Link>
          </div>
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
          {catalogueSummary ? (
            <form className="hub-search" onSubmit={event => {
              event.preventDefault()
              const query = String(new FormData(event.currentTarget).get('q') ?? '').trim()
              navigate(query ? `/items?${new URLSearchParams({ q: query }).toString()}` : '/items')
            }}>
              <TextInput id="item-query" name="q" label={t('hub.items.name')} type="search" placeholder={copy.placeholder} />
              <Button type="submit">{t('hub.items.search')}</Button>
            </form>
          ) : null}
        </section>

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
        </section>

        <section id="official-news" className="news" aria-labelledby="official-news-title" tabIndex={-1}>
          <div>
            <h2 id="official-news-title" className="section">{t('hub.news')}</h2>
            <p className="news__more"><Link className="link" to="/news">{locale === 'vi' ? 'Xem mọi tin đã đối chiếu' : 'Browse all reviewed news'}</Link></p>
          </div>
          <ul>
            {latest.map(edition => (
              <li key={edition.id}>
                <a className="link" href={edition.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{edition.title} ↗</a>
                <time dateTime={edition.publishedOn}>
                  {new Date(`${edition.publishedOn}T12:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })}
                </time>
              </li>
            ))}
          </ul>
        </section>

        <nav className="hub-more" aria-label={t('nav.more')}>
          <span className="hub-more__label">{t('nav.more')}</span>
          <div className="hub-more__links">
            {moreShortcuts.map(item => <Link key={item.to} className="button button--quiet" to={item.to}>{item.label}</Link>)}
          </div>
        </nav>

        <details className="community-panel">
          <summary>
            <span className="community-panel__title">{t('hub.community')} <span>{t('hub.community.label')}</span></span>
            <StatusBadge>{locale === 'vi' ? 'Có người duyệt' : 'Reviewed by a person'}</StatusBadge>
          </summary>
          <div className="community-panel__body">
            <p>{t('hub.community.reason')}</p>
            <Link className="link" to="/leaks">{t('nav.leaks')}</Link>
          </div>
        </details>

        <p id="maps-routes" className="section-note" tabIndex={-1}>{t('hub.maps.reason')}</p>
        <SourceCredits />
      </div>
    </div>
  )
}
