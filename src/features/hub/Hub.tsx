import { Component, lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, SectionCard, StatusBadge, TextInput } from '../../shared/ui/primitives'
import { useLocale } from '../../shared/i18n/useLocale'
import { catalogueSummary } from '../../data/itemLookup/summary.ts'
import type { Category } from '../../data/itemLookup/model.ts'
import { itemCopy } from '../items/copy.ts'
import { CategoryGlyph } from '../items/CategoryGlyph.tsx'
import { SourceCredits } from '../items/SourceCredits.tsx'
import { groupName } from '../stage/words'
import type { ItemGroup } from '../stage/words'
import { officialEditions } from '../../data/events/officialEditions'

const quickKinds: [group: ItemGroup, glyph: Category][] = [['cape', 'cape'], ['hair', 'hair'], ['mask', 'mask'], ['outfit', 'outfit'], ['held', 'prop'], ['emote', 'expression']]
const live = () => import('./HubToday')
const HubRibbon = lazy(() => live().then(module => ({ default: module.HubRibbon })))
const HubShard = lazy(() => live().then(module => ({ default: module.HubShard })))
const HubSeason = lazy(() => live().then(module => ({ default: module.HubSeason })))
const HubSpirit = lazy(() => live().then(module => ({ default: module.HubSpirit })))
/** The live lines are an extra: if their chunk fails, the links below still work. */
class Optional extends Component<{ children: ReactNode; className: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  // The wrapper holds the height, so nothing below moves when the lines arrive.
  render() { return this.state.failed ? null : <div className={this.props.className}><Suspense fallback={null}>{this.props.children}</Suspense></div> }
}

export function Hub() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const copy = itemCopy[locale]
  const latest = officialEditions[0]
  const doors: { id: string; to: string; glyph: Category; title: string; text: string }[] = [
    { id: 'seasons', to: '/seasons', glyph: 'cape', title: t('nav.seasons'), text: locale === 'vi' ? 'Chọn mùa, nhìn mặt spirit, chạm vào là thấy món đồ.' : 'Pick a season, spot the spirit, tap it to see what it sells.' },
    { id: 'wardrobe', to: '/wardrobe', glyph: 'outfit', title: t('hub.wardrobe'), text: t('hub.wardrobe.desc') },
    { id: 'music', to: '/music', glyph: 'music-sheet', title: t('nav.music'), text: locale === 'vi' ? 'Chơi 32 nhạc cụ và 12 tiếng gọi, âm thanh do Sky Guide mô phỏng.' : 'Play 32 instruments and 12 calls, with sounds simulated by Sky Guide.' },
    { id: 'media', to: '/media', glyph: 'expression', title: t('nav.media'), text: locale === 'vi' ? 'Xem mẫu minh họa tự tạo, không phải cảnh trong game.' : 'Original illustrative samples, not game footage.' },
  ]
  return (
    <div className="hub-page">
      <div className="today">
        <div className="today__intro"><div><h1 id="page-title" tabIndex={-1}>{t('hub.title')}</h1><p>{t('hub.subtitle')}</p></div></div>
        <Optional className="hub-ribbon"><HubRibbon /></Optional>
        <div className="hub-facts">
          <section aria-labelledby="hub-shard-title"><h2 id="hub-shard-title">{t('hub.shard')}</h2><Optional className="hub-line"><HubShard /></Optional></section>
          <section id="season-event" aria-labelledby="season-event-title" tabIndex={-1}><h2 id="season-event-title">{t('hub.season')}</h2><Optional className="hub-line hub-line--season"><HubSeason /></Optional></section>
          <section id="traveling-spirit" aria-labelledby="traveling-spirit-title" tabIndex={-1}><h2 id="traveling-spirit-title">{t('hub.ts')}</h2><Optional className="hub-line"><HubSpirit /></Optional></section>
        </div>
        <div className="hub-links">
          <Link className="button" to="/events">{locale === 'vi' ? 'Mở lịch Sky' : 'Open the Sky calendar'}</Link>
          <Link className="text-link" to="/traveling-spirits">{locale === 'vi' ? 'Lịch sử Traveling Spirit' : 'Traveling Spirit history'}</Link>
          <Link className="text-link" to="/spirits">{locale === 'vi' ? 'Tính đường mở khóa cây spirit' : 'Estimate a spirit unlock path'}</Link>
        </div>
      </div>

      <SectionCard id="official-news" title={t('hub.news')} badge={<StatusBadge tone="info">{locale === 'vi' ? 'Đối chiếu thủ công' : 'Manually reviewed'}</StatusBadge>}>
        <h3><a className="text-link" href={latest.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{latest.title} ↗</a></h3>
        <p>{latest.source.attribution} · <time dateTime={latest.publishedOn}>{latest.publishedOn}</time></p>
        <p className="section-note">{locale === 'vi' ? 'Đối chiếu lần cuối' : 'Last reviewed'}: {new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(latest.source.retrievedAt))} · UTC. {locale === 'vi' ? 'Bản đã lưu có thể chưa phản ánh sửa đổi mới của nguồn.' : 'This stored review may miss newer source edits.'}</p>
        <Link className="text-link" to="/news">{locale === 'vi' ? 'Xem mọi tin đã đối chiếu' : 'Browse all reviewed news'}</Link>
      </SectionCard>

      <SectionCard id="item-lookup" title={t('hub.items')} badge={catalogueSummary ? <Link className="text-link" to="/items">{locale === 'vi' ? 'Xem mọi món' : 'See every item'}</Link> : null}>
        {catalogueSummary ? <form className="hub-search" onSubmit={event => {
          event.preventDefault()
          const query = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          navigate(query ? `/items?${new URLSearchParams({ q: query }).toString()}` : '/items')
        }}>
          <TextInput id="item-query" name="q" label={t('hub.items.name')} type="search" placeholder={copy.placeholder} />
          <Button type="submit">{t('hub.items.search')}</Button>
        </form> : <p role="alert">{copy.unavailable}</p>}
        <nav className="category-picker" aria-label={copy.category}>{quickKinds.map(([group, glyph]) => <Link key={group} to={`/items?type=${group}`}><CategoryGlyph category={glyph} />{groupName(group, locale)}</Link>)}</nav>
      </SectionCard>

      <ul className="hub-doors">{doors.map(door => <li key={door.id} id={door.id}><Link to={door.to}><CategoryGlyph category={door.glyph} /><div><h2>{door.title}</h2><p>{door.text}</p></div></Link></li>)}</ul>

      <details className="community-panel">
        <summary>
          <span className="community-panel__title">{t('hub.community')} <span>{t('hub.community.label')}</span></span>
          <StatusBadge>{locale === 'vi' ? 'Có người duyệt' : 'Reviewed by a person'}</StatusBadge>
        </summary>
        <div className="community-panel__body">
          <p>{t('hub.community.reason')}</p><Link className="text-link" to="/leaks">{t('nav.leaks')}</Link>
        </div>
      </details>
      <p id="maps-routes" className="section-note" tabIndex={-1}>{t('hub.maps.reason')}</p>
      <SourceCredits />
    </div>
  )
}
