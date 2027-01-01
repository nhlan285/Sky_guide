import { lazy, Suspense, useEffect, useRef } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import type { AcquisitionOption } from '../../data/catalog/index.ts'
import { catalogResult } from '../../data/itemLookup/catalog.ts'
import { contextualLookupUrl, costRepresentation, lookupById } from '../../data/itemLookup/model.ts'
import type { Category, FilterKey, LookupEntry } from '../../data/itemLookup/model.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { SectionCard } from '../../shared/ui/primitives'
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
import { musicInstrumentForItem } from '../music/catalogPilot'

// Trees load after the item itself, and only for items a spirit sells.
const ItemOwner = lazy(() => import('../spirits/ItemOwner').then(module => ({ default: module.ItemOwner })))
const catalog = catalogResult.valid ? catalogResult.value : null
const seasonNames = new Map(catalog?.seasons.map(s => [s.id, s.name.default]))
const spiritNames = new Map(catalog?.spirits.map(s => [s.id, s.name.default]))
const wearable: readonly Category[] = ['cape', 'outfit', 'shoes', 'hair', 'mask', 'face-accessory', 'head-accessory', 'neck-accessory']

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
function ItemDetail({ entry, search }: { entry: LookupEntry; search: string }) {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  const item = entry.item
  const offer = mainOffer(entry)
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
      <div className="item-detail__actions">{wearable.includes(entry.category) ? <Link className="button" to={`/wardrobe?item=${entry.id}`}>{locale === 'vi' ? 'Mặc thử trong tủ đồ' : 'Try it on in the wardrobe'}</Link> : null}{musicInstrument ? <Link className="button button--quiet" to={`/music?instrument=${entry.id}`}>{locale === 'vi' ? 'Chơi thử nhạc cụ' : 'Play this instrument'}</Link> : null}</div>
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

/** The full page of one item. The list is features/stage/ItemBrowser. */
export function Items() {
  const { id = '' } = useParams(), { search } = useLocation(), { locale } = useLocale(), copy = itemCopy[locale]
  const wiki = useWikiCatalogue(), heading = useRef<HTMLDivElement>(null), entry = lookupById(wiki.entries, id), title = entry?.item.name.default ?? copy.notFound
  useEffect(() => { document.title = `${title} | Sky Guide` }, [title])
  useEffect(() => { heading.current?.querySelector<HTMLElement>('#page-title')?.focus({ preventScroll: true }) }, [id])
  if (!catalog) return <div className="information-page"><h1 id="page-title" tabIndex={-1}>{copy.title}</h1><p role="alert">{copy.unavailable}</p><Link to="/items" className="button">{copy.back}</Link></div>
  return <div ref={heading} className="items-page">{entry ? <ItemDetail entry={entry} search={search} /> : <><h1 id="page-title" tabIndex={-1}>{copy.notFound}</h1><Link to={`/items${search}`} className="button">{copy.back}</Link></>}</div>
}
