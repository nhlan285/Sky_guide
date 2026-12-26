import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import type { AcquisitionOption } from '../../data/catalog/index.ts'
import { catalogResult } from '../../data/itemLookup/catalog.ts'
import { activeFilterValues, clearFilterParams, contextualLookupUrl, costRepresentation, filterEntries, filtersFromParams, lookupById, updateFilterParams } from '../../data/itemLookup/model.ts'
import type { Category, FilterKey, LookupEntry } from '../../data/itemLookup/model.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard, TextInput } from '../../shared/ui/primitives'
import { CategoryGlyph } from './CategoryGlyph.tsx'
import { ItemThumbnail } from './ItemThumbnail.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { fileUrl, illustrate, itemIcon } from '../../data/itemIcons/icons.ts'
import { SourceCredits } from './SourceCredits.tsx'
import { itemCopy } from './copy.ts'
import { useWikiCatalogue, useWikiDetail } from './useWikiMedia.ts'
import { WikiMediaCredits } from './WikiMediaCredits.tsx'
import { useItemAssets } from './useItemAssets.ts'
import { ItemAssetCredits } from './ItemAssetCredits.tsx'
import { imageSources } from '../../data/itemLookup/media.ts'
import { wardrobeItemUrl } from '../wardrobe/navigation'
import { wardrobeCopy } from '../wardrobe/copy'
import { catalogPilotMappings } from '../wardrobe/catalogPilot'
import { musicInstrumentForItem } from '../music/catalogPilot'
import { createLookupPreferenceStorage, effectiveLookupParams, initialLookupParams, lookupPreferencesFromParams } from './preferences'

// Trees load after the item itself, and only for items a spirit sells.
const ItemOwner = lazy(() => import('../spirits/ItemOwner').then(module => ({ default: module.ItemOwner })))
const catalog = catalogResult.valid ? catalogResult.value : null
const seasonNames = new Map(catalog?.seasons.map(s => [s.id, s.name.default]))
const spiritNames = new Map(catalog?.spirits.map(s => [s.id, s.name.default]))
const options = {
  categories: [...new Set(catalog?.entries.map(e => e.category))].sort(),
  slots: [...new Set(catalog?.entries.map(e => e.item.slot).filter(s => s !== 'unknown'))].sort(),
  seasons: [...new Set(catalog?.entries.flatMap(e => e.item.seasonIds))].sort((a, b) => (seasonNames.get(a) ?? '').localeCompare(seasonNames.get(b) ?? '', 'en')),
  spirits: [...new Set(catalog?.entries.flatMap(e => e.item.spiritIds))].sort((a, b) => (spiritNames.get(a) ?? '').localeCompare(spiritNames.get(b) ?? '', 'en')),
  acquisitions: [...new Set(catalog?.entries.flatMap(e => e.offers.map(o => o.acquisition)))].sort(),
}
const pageSize = 36
// The item last opened, so Back can return focus to its card.
let lastOpened: string | null = null

const categoryOrder: Category[] = ['cape', 'hair', 'mask', 'outfit', 'shoes', 'head-accessory', 'face-accessory', 'neck-accessory', 'prop', 'instrument', 'music-sheet', 'expression', 'other', 'unknown']
const unaccented = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
function searchWords(entry: LookupEntry): string {
  const category = `${itemCopy.vi.categories[entry.category]} ${itemCopy.en.categories[entry.category]}`
  return [category, unaccented(category), ...entry.item.seasonIds.map(id => seasonNames.get(id)), ...entry.item.spiritIds.map(id => spiritNames.get(id))].join(' ')
}

function ContextLink({ filter, value, children, search }: { filter: FilterKey; value: string; children: string; search: string }) {
  return <Link className="context-chip" to={contextualLookupUrl(new URLSearchParams(search), filter, value)}>{children}<span aria-hidden="true">↗</span></Link>
}

function Cost({ option }: { option: AcquisitionOption }) {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  const representation = costRepresentation(option)
  if (representation === 'unknown') return <span>{copy.unknownCost}</span>
  if (representation === 'free') return <span>{copy.free}</span>
  return <span>{option.costs.map(cost => `${cost.amount} ${copy.currencies[cost.sourceCurrencyLabel] ?? cost.sourceCurrencyLabel}`).join(' + ')}</span>
}
/** The offer to show first: one with a known price, if any. */
const mainOffer = (entry: LookupEntry) => entry.item.acquisitionOptions.find(o => o.costStatus !== 'unknown') ?? entry.item.acquisitionOptions[0]
function ItemCard({ entry, search }: { entry: LookupEntry; search: string }) {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  const offer = mainOffer(entry)
  const name = entry.item.name.default
  const origin = entry.item.spiritIds.map(id => spiritNames.get(id)).filter(Boolean).join(' · ') || entry.item.seasonIds.map(id => seasonNames.get(id)).filter(Boolean).join(' · ')
  return <li><Link id={`item-${entry.id}`} className="item-card" to={`/items/${entry.id}${search}`} aria-label={`${name} — ${copy.open}`}>
    <ItemIcon itemId={entry.id} category={entry.category} />
    <div className="item-card__body">
    <h2>{name}</h2>
    <span className="item-card__category">{copy.categories[entry.category]}</span>
    {origin && !name.startsWith(origin) ? <p className="item-card__origin">{origin}</p> : null}
    <div className="item-card__cost"><p>{offer ? <Cost option={offer} /> : copy.unknownCost}</p></div></div>
  </Link></li>
}

function ItemDetail({ entry, search }: { entry: LookupEntry; search: string }) {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  const item = entry.item
  const offer = mainOffer(entry)
  const supportsPreview = catalogPilotMappings.some(mapping => mapping.id === entry.id)
  const musicInstrument = musicInstrumentForItem(entry.id)
  const wiki = useWikiDetail(entry.id)
  const assets = useItemAssets(entry.id)
  const images = assets.value ? [...(assets.value.primary ? [assets.value.primary] : []), ...assets.value.gallery] : []
  const { main, extra, others } = illustrate(entry.id, images)
  const icon = itemIcon(entry.id), loading = !assets.value && !assets.failed
  const credited = [icon, extra].filter(file => file !== null && !images.some(({ mediaId }) => mediaId === file.mediaId)) as NonNullable<typeof icon>[]
  const wikiImages = [wiki.detail?.primaryId, ...(wiki.detail?.galleryIds ?? [])].flatMap(id => id && wiki.media?.[id] ? [wiki.media[id]] : [])
  const previews = others.filter(image => ['worn-preview', 'alternate'].includes(image.kind))
  const otherImages = others.filter(image => !previews.includes(image))
  const mediaSources = imageSources(entry.images)
  const relation = (ids: string[], names: Map<string, string>, filter: 'season' | 'spirit') => ids.length ? ids.map(id => names.has(id) ? <ContextLink key={id} filter={filter} value={id} search={search}>{names.get(id)!}</ContextLink> : <span key={id}>{copy.unknown}</span>) : copy.unknown
  const sources = catalog?.provenance.filter(source => item.provenanceIds.includes(source.id)) ?? []
  return <>
    <Link to={`/items${search}`} className="text-link">← {copy.back}</Link>
    <div className="item-detail__hero"><div>
      {loading ? <div className="item-thumbnail item-thumbnail--detail" /> : main ? <ItemThumbnail key={main.mediaId} entry={entry} detail asset={main} />
        : extra ? <div className="item-thumbnail item-thumbnail--detail"><img src={fileUrl(extra, 'detail')} alt={item.name.default} decoding="async" /></div>
        : <ItemIcon key={entry.id} itemId={entry.id} category={entry.category} eager />}
    </div><div><div className="item-detail__title">{loading || main || extra ? <ItemIcon key={entry.id} itemId={entry.id} category={entry.category} eager /> : null}
      <div><p className="eyebrow">{copy.categories[entry.category]}</p><h1 id="page-title" tabIndex={-1}>{item.name.default}</h1></div></div><div className="item-detail__context">{item.seasonIds.length ? relation(item.seasonIds, seasonNames, 'season') : null}{item.spiritIds.length ? relation(item.spiritIds, spiritNames, 'spirit') : null}</div>
      <p className="item-detail__cost">{offer ? <Cost option={offer} /> : copy.unknownCost}</p>
      <div className="item-detail__actions"><Link className={supportsPreview ? 'button' : 'button button--quiet'} to={wardrobeItemUrl(entry.id, search)}>{supportsPreview ? wardrobeCopy[locale].itemIntent.tryItem : wardrobeCopy[locale].itemIntent.unsupportedAction}</Link>{musicInstrument ? <Link className="button button--quiet" to={`/music?instrument=${entry.id}`}>{locale === 'vi' ? 'Thử nhạc cụ · âm tự tạo' : 'Try instrument · original tones'}</Link> : null}</div>
      <p className="section-note">{supportsPreview ? wardrobeCopy[locale].itemIntent.pilotNote : wardrobeCopy[locale].itemIntent.note}</p>
    </div></div>
    {item.spiritIds.length ? <Suspense fallback={null}><ItemOwner itemId={entry.id} /></Suspense> : null}
    {wiki.failed ? <p role="status">{copy.mediaUnavailable} <button type="button" className="button button--quiet" onClick={wiki.retry}>{copy.retry}</button></p> : null}
    {assets.failed ? <p role="status">{copy.mediaUnavailable} <button type="button" className="button button--quiet" onClick={assets.retry}>{copy.retry}</button></p> : null}
    {previews.length ? <section className="item-preview"><h2>{copy.wornPreview}</h2><div className="item-gallery">{previews.map(media => <figure key={media.mediaId}><ItemThumbnail entry={entry} asset={media} description={`${item.name.default} — ${media.kind === 'alternate' ? copy.alternateView : copy.wornPreview}`} /><figcaption>{media.kind === 'alternate' ? copy.alternateView : copy.wornPreview}</figcaption></figure>)}</div></section> : null}
    {otherImages.length ? <section className="item-preview"><h2>{copy.previews}</h2><div className="item-gallery">{otherImages.map(media => <figure key={media.mediaId}><ItemThumbnail entry={entry} asset={media} description={`${item.name.default} — ${copy.referenceImage}`} /></figure>)}</div></section> : null}
    <div className="item-detail__grid">
      <div className="item-detail__facts">
        <SectionCard id="item-identity" title={copy.identity}><dl className="item-facts"><dt>{copy.category}</dt><dd>{entry.category !== 'unknown' ? <ContextLink filter="category" value={entry.category} search={search}>{copy.categories[entry.category]}</ContextLink> : copy.categories[entry.category]}</dd><dt>{copy.slot}</dt><dd>{item.slot !== 'unknown' ? <ContextLink filter="slot" value={item.slot} search={search}>{copy.slots[item.slot]}</ContextLink> : copy.unknown}</dd></dl></SectionCard>
        <SectionCard id="item-origin" title={copy.origin}><dl className="item-facts"><dt>{copy.season}</dt><dd>{relation(item.seasonIds, seasonNames, 'season')}</dd><dt>{copy.spirit}</dt><dd>{relation(item.spiritIds, spiritNames, 'spirit')}</dd></dl></SectionCard>
        <SectionCard id="item-quality" title={copy.dataQuality}><p>{copy.qualityNote}</p><p className="section-note">{entry.categoryEvidence ? copy.categoryFromSource : copy.categoryNotInSource}</p></SectionCard>
      </div>
      <SectionCard id="item-acquisition" title={copy.offers}>
        <p className="section-description">{copy.priceNote}</p>
        {item.acquisitionOptions.length ? <ol className="item-offers">{item.acquisitionOptions.map(option => {
          const evidence = entry.offers.find(offer => offer.id === option.id)!
          return <li key={option.id}><h3>{evidence.acquisition !== 'unknown' ? <ContextLink filter="acquisition" value={evidence.acquisition} search={search}>{copy.acquisitions[evidence.acquisition]}</ContextLink> : copy.unknown}</h3><p className="item-offers__cost"><Cost option={option} /></p>
            {evidence.money !== null ? <p>{copy.money}: {evidence.money}</p> : null}
            {evidence.seasonPass ? <p className="section-note">{copy.pass}</p> : null}
            {evidence.bundle ? <p className="section-note">{copy.bundle}</p> : null}
            <a className="text-link" href={evidence.sourceUrl}>{copy.sources} ↗</a>
          </li>
        })}</ol> : <p>{copy.noOffers}</p>}
      </SectionCard>
    </div>
    <SectionCard id="item-sources" title={copy.sources}>
      <WikiMediaCredits detail={wiki.detail} media={wikiImages} />
      <ItemAssetCredits assets={images} files={credited} />
      {mediaSources.length ? <details className="item-media-sources"><summary>{copy.imageCredit} ({mediaSources.length})</summary><ul>{mediaSources.map((media, index) => <li key={`${media.sourceUrl}-${index}`}><a href={media.sourceUrl}>{media.sourceLabel} ↗</a><p>{media.reuseStatus === 'reference-only' ? copy.referenceOnly : `${media.credit} · ${media.license}`}</p></li>)}</ul></details> : null}
      <SourceCredits />
      <details className="item-technical"><summary>{copy.technicalMetadata}</summary><dl className="item-facts"><dt>{copy.upstreamId}</dt><dd>{entry.upstreamId}</dd><dt>{copy.identifier}</dt><dd><code>{entry.identifier}</code></dd>{entry.categoryEvidence ? <><dt>{copy.categoryBasis}</dt><dd><code>{entry.categoryEvidence}</code></dd></> : null}</dl>
        <ul className="item-source-list">{sources.map(source => <li key={source.id}><a href={source.sourceUrl ?? undefined}>{source.sourceRecordKey}</a></li>)}</ul>
      </details>
    </SectionCard>
  </>
}

export function Items() {
  const { id } = useParams()
  const location = useLocation()
  const [preferenceStorage] = useState(() => createLookupPreferenceStorage(options, () => localStorage))
  const [preferences, setPreferences] = useState(() => preferenceStorage.read())
  const [defaultParams, setParams] = useSearchParams(initialLookupParams(location.search, id, preferences.value))
  const params = effectiveLookupParams(location.search, id, defaultParams)
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  const wiki = useWikiCatalogue()
  const { query, category, slot, season, spirit, acquisition } = filtersFromParams(params)
  const results = useMemo(() => filterEntries(wiki.entries, { query, category, slot, season, spirit, acquisition }, searchWords).sort((a, b) => Number(Boolean(itemIcon(b.id))) - Number(Boolean(itemIcon(a.id))) || a.item.name.default.localeCompare(b.item.name.default, 'en') || a.id.localeCompare(b.id, 'en')), [wiki.entries, query, category, slot, season, spirit, acquisition])
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize))
  const parsedPage = Number(params.get('page') ?? 1)
  const page = Number.isSafeInteger(parsedPage) ? Math.min(pageCount, Math.max(1, parsedPage)) : 1
  const search = params.size ? `?${params.toString()}` : ''
  const resultsRef = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLDivElement>(null)
  const isBack = useNavigationType() === 'POP'
  const [returnTo] = useState(() => id || !isBack ? null : lastOpened)
  const openName = id ? lookupById(wiki.entries, id)?.item.name.default ?? copy.notFound : null
  useEffect(() => { if (openName) document.title = `${openName} | Sky Guide` }, [openName])
  useEffect(() => {
    if (id) lastOpened = id
    heading.current?.querySelector<HTMLElement>('#page-title')?.focus({ preventScroll: true })
  }, [id])
  useEffect(() => {
    // Only while focus is still where the page load left it.
    const focused = document.activeElement
    if (!returnTo || (focused !== document.body && focused?.id !== 'page-title')) return
    const card = document.getElementById(`item-${returnTo}`)
    card?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'nearest' })
  }, [returnTo, results, page])
  const changeFilter = (key: Parameters<typeof updateFilterParams>[1], value: string) => {
    const next = updateFilterParams(params, key, value)
    setPreferences(preferenceStorage.write(lookupPreferencesFromParams(next)))
    setParams(next, { replace: true })
  }
  const clear = () => { setPreferences(preferenceStorage.reset()); setParams(clearFilterParams(params)) }
  const active = activeFilterValues(params)
  const shownCategories = categoryOrder.filter(value => wiki.entries.some(entry => entry.category === value))
  const filterLabel = (key: FilterKey) => key === 'q' ? copy.search : copy[key]
  const filterValue = (key: FilterKey, value: string) => key === 'season' ? seasonNames.get(value) ?? value : key === 'spirit' ? spiritNames.get(value) ?? value : key === 'category' ? copy.categories[value as keyof typeof copy.categories] ?? value : key === 'slot' ? copy.slots[value] ?? value : key === 'acquisition' ? copy.acquisitions[value as keyof typeof copy.acquisitions] ?? value : value
  const select = (key: Parameters<typeof updateFilterParams>[1], label: string, values: readonly string[], name: (value: string) => string) => values.length ? <div className="input-field" key={key}><label htmlFor={`filter-${key}`}>{label}</label><select id={`filter-${key}`} value={params.get(key) ?? ''} onChange={event => changeFilter(key, event.target.value)}><option value="">{copy.all}</option>{values.map(value => <option value={value} key={value}>{name(value)}</option>)}</select></div> : null
  const goToPage = (nextPage: number) => {
    const next = new URLSearchParams(params); next.set('page', String(nextPage)); setParams(next)
    resultsRef.current?.focus({ preventScroll: true })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }
  if (!catalog) return <div className="information-page"><h1 id="page-title" tabIndex={-1}>{copy.title}</h1><p role="alert">{copy.unavailable}</p><Link to="/hub" className="button">Hub</Link></div>
  if (id) {
    const entry = lookupById(wiki.entries, id)
    return <div ref={heading} className="items-page">{entry ? <ItemDetail entry={entry} search={search} /> : <><h1 id="page-title" tabIndex={-1}>{copy.notFound}</h1><Link to={`/items${search}`} className="button">{copy.back}</Link></>}</div>
  }
  return <div ref={heading} className="items-page">
    <div className="page-intro items-intro"><h1 id="page-title" tabIndex={-1}>{copy.title}</h1><p>{copy.subtitle}</p></div>
    {wiki.failed ? <p role="status">{copy.mediaUnavailable} <button type="button" className="button button--quiet" onClick={wiki.retry}>{copy.retry}</button></p> : null}
    <div className="items-search"><TextInput id="catalogue-query" label={copy.search} type="search" placeholder={copy.placeholder} value={query} onChange={event => changeFilter('q', event.target.value)} /><Button className="button--quiet" onClick={clear}>{copy.clear}</Button></div>
    <div className="category-picker" role="group" aria-label={copy.category}>{shownCategories.map(value => <button type="button" key={value} aria-pressed={category === value} onClick={() => changeFilter('category', category === value ? '' : value)}><CategoryGlyph category={value} />{copy.categories[value]}</button>)}</div>
    {active.length ? <section className="active-filters" aria-label={copy.activeFilters}><p>{copy.activeFilters}</p><ul>{active.map(({ key, value }) => <li key={key}><span>{filterLabel(key)}: <strong>{filterValue(key, value)}</strong></span><button type="button" aria-label={`${copy.removeFilter} ${filterLabel(key)}: ${filterValue(key, value)}`} onClick={() => changeFilter(key, '')}>×</button></li>)}</ul></section> : null}
    {preferences.issue ? <p role="status">{preferences.issue === 'future_version' ? copy.preferenceFuture : preferences.issue === 'invalid_value' ? copy.preferenceInvalid : copy.preferenceMemory}</p> : null}
      {preferences.issue && preferences.issue !== 'future_version' && preferences.issue !== 'invalid_value' ? <Button className="button--quiet" onClick={() => setPreferences(preferenceStorage.retry())}>{copy.preferenceRetry}</Button> : null}
    <details className="catalogue-filters"><summary>{copy.filters} <span>{[slot, season, spirit, acquisition].filter(Boolean).length || ''}</span></summary>
      {!preferences.issue ? <p>{copy.preferenceNote}</p> : null}
      <div className="catalogue-filters__grid">
      {select('slot', copy.slot, options.slots, value => copy.slots[value])}
      {select('season', copy.season, options.seasons, value => seasonNames.get(value) ?? value)}
      {select('spirit', copy.spirit, options.spirits, value => spiritNames.get(value) ?? value)}
      {select('acquisition', copy.acquisition, options.acquisitions, value => copy.acquisitions[value as keyof typeof copy.acquisitions])}
    </div></details>
    <div className="catalogue-results" ref={resultsRef} tabIndex={-1}><div className="catalogue-results__bar"><p role="status" aria-live="polite">{results.length.toLocaleString(locale)} {copy.results}</p><span>{copy.page} {page} / {pageCount}</span></div>
      {results.length ? <ul className="item-grid">{results.slice((page - 1) * pageSize, page * pageSize).map(entry => <ItemCard key={entry.id} entry={entry} search={search} />)}</ul> : <div className="catalogue-empty"><h2>{copy.empty}</h2><p>{copy.emptyHint}</p><Button onClick={clear}>{copy.clear}</Button></div>}
      {pageCount > 1 ? <nav className="catalogue-pagination" aria-label={copy.page}><Button className="button--quiet" disabled={page <= 1} onClick={() => goToPage(page - 1)}>{copy.previous}</Button><span>{page} / {pageCount}</span><Button className="button--quiet" disabled={page >= pageCount} onClick={() => goToPage(page + 1)}>{copy.next}</Button></nav> : null}
    </div>
    <SourceCredits />
  </div>
}
