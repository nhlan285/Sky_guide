import { lazy, Suspense, useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import type { AcquisitionOption } from '../../data/catalog/index.ts'
import { catalogResult } from '../../data/itemLookup/catalog.ts'
import { contextualLookupUrl, costRepresentation, lookupById } from '../../data/itemLookup/model.ts'
import type { Category, FilterKey, LookupEntry } from '../../data/itemLookup/model.ts'
import { fileUrl, illustrate, itemIcon } from '../../data/itemIcons/icons.ts'
import { imageSources } from '../../data/itemLookup/media.ts'
import { itemByLegacy, itemsBySpirit, originById, pictureUrl, spiritById } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { SHOW_MUSIC, SHOW_WARDROBE } from '../../shared/config/experimental'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { CandleIcon } from '../../shared/ui/Icons'
import { SectionCard } from '../../shared/ui/primitives'
import { musicInstrumentForItem } from '../music/catalogPilot'
import { ItemCard, SpiritFace } from '../stage/ItemCard'
import { Emblem } from '../stage/OriginPicker'
import { skyVars } from '../stage/skies'
import { ItemAssetCredits } from './ItemAssetCredits.tsx'
import { ItemIcon } from './ItemIcon.tsx'
import { ItemThumbnail } from './ItemThumbnail.tsx'
import { SourceCredits } from './SourceCredits.tsx'
import { WikiMediaCredits } from './WikiMediaCredits.tsx'
import { itemCopy } from './copy.ts'
import { useItemAssets } from './useItemAssets.ts'
import { useWikiCatalogue, useWikiDetail } from './useWikiMedia.ts'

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
  const vi = locale === 'vi'
  const copy = itemCopy[locale]
  const navigate = useNavigate()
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
  const relation = (ids: string[], names: Map<string, string>, filter: 'season' | 'spirit') =>
    ids.length ? ids.map(id => names.has(id) ? <ContextLink key={id} filter={filter} value={id} search={search}>{names.get(id)!}</ContextLink> : <span key={id}>{copy.unknown}</span>) : copy.unknown
  const sources = catalog?.provenance.filter(source => item.provenanceIds.includes(source.id)) ?? []

  const liveItem = itemByLegacy.get(entry.id)
  const liveOrigin = liveItem ? originById.get(liveItem.origin) : undefined
  const liveSpirit = liveItem?.spirit ? spiritById.get(liveItem.spirit) : undefined
  const siblings = liveSpirit ? itemsBySpirit(liveSpirit.id).filter(other => other.id !== liveItem!.id).slice(0, 6) : []
  const skyStyle = liveOrigin ? (skyVars(liveOrigin) as CSSProperties) : undefined
  const hasCandleCost = Boolean(offer && offer.costStatus !== 'unknown' && offer.costs.some(c => /candle/i.test(c.sourceCurrencyLabel)))
  const canWear = wearable.includes(entry.category)

  return (
    <>
      <section className="scene scene--melts item-stage" style={skyStyle}>
        <Sky />
        <div className="item-stage__inner">
          <div className="item-stage__picture">
            {liveItem?.picture ? (
              <FittedPicture className="item-stage__fitted" src={pictureUrl(liveItem.picture, 'detail')} box={liveItem.box} alt={item.name.default} />
            ) : loading ? (
              <div className="item-stage__skeleton" />
            ) : main ? (
              <ItemThumbnail key={main.mediaId} entry={entry} detail asset={main} />
            ) : extra ? (
              <div className="item-thumbnail item-thumbnail--detail"><img src={fileUrl(extra, 'detail')} alt={item.name.default} decoding="async" /></div>
            ) : (
              <ItemIcon key={entry.id} itemId={entry.id} category={entry.category} eager />
            )}
          </div>

          <div className="item-stage__facts">
            <Link to={`/items${search}`} className="item-stage__back">← {copy.back}</Link>
            <p className="item-stage__eyebrow">{copy.categories[entry.category]}</p>
            <h1 id="page-title" className="title" tabIndex={-1}>{item.name.default}</h1>

            {liveSpirit ? (
              <Link className="item-stage__spirit" to={`/seasons/${liveSpirit.origin}?spirit=${liveSpirit.id}`}>
                <SpiritFace spirit={liveSpirit} />
                <span>
                  <strong>{liveSpirit.name}</strong>
                  {liveOrigin ? <small>{liveOrigin.name}{liveOrigin.date ? `, ${liveOrigin.date.slice(0, 4)}` : ''}</small> : null}
                </span>
              </Link>
            ) : liveOrigin ? (
              <Link className="item-stage__spirit" to={`/seasons/${liveOrigin.id}`}>
                <Emblem origin={liveOrigin} />
                <span>
                  <strong>{liveOrigin.name}</strong>
                  {liveOrigin.date ? <small>{liveOrigin.date.slice(0, 4)}</small> : null}
                </span>
              </Link>
            ) : (
              <div className="item-detail__context">
                {item.seasonIds.length ? relation(item.seasonIds, seasonNames, 'season') : null}
                {item.spiritIds.length ? relation(item.spiritIds, spiritNames, 'spirit') : null}
              </div>
            )}

            <p className="item-stage__cost">
              {hasCandleCost ? <CandleIcon /> : null}
              {offer ? <Cost option={offer} /> : copy.unknownCost}
            </p>

            <div className="item-detail__actions">
              {SHOW_WARDROBE && canWear ? (
                <Link className="button button--glow" to={`/wardrobe?item=${entry.id}`}>
                  {vi ? 'Mặc thử trong tủ đồ' : 'Try it on in the wardrobe'}
                </Link>
              ) : null}
              {SHOW_MUSIC && musicInstrument ? (
                <Link className={`button ${SHOW_WARDROBE && canWear ? 'button--sky' : 'button--glow'}`} to={`/music?instrument=${entry.id}`}>
                  {vi ? 'Chơi thử nhạc cụ' : 'Play this instrument'}
                </Link>
              ) : null}
              {liveOrigin ? (
                <Link className={`button ${(SHOW_WARDROBE && canWear) || (SHOW_MUSIC && musicInstrument) ? 'button--sky' : 'button--glow'}`} to={liveSpirit ? `/seasons/${liveOrigin.id}?spirit=${liveSpirit.id}` : `/seasons/${liveOrigin.id}`}>
                  {vi ? 'Xem trên sân khấu mùa' : 'See on the season stage'}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="ground ground--item-detail">
        {siblings.length ? (
          <section className="item-siblings" aria-label={vi ? 'Món khác của spirit này' : 'Other items from this spirit'}>
            <h2 className="panel-title">{vi ? `Món khác của ${liveSpirit!.name}` : `More from ${liveSpirit!.name}`}</h2>
            <div className="item-siblings__grid">
              {siblings.map(other => (
                <ItemCard
                  key={other.id}
                  item={other}
                  onOpen={target => navigate(target.legacy ? `/items/${target.legacy}` : `/items?q=${encodeURIComponent(target.name)}`)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {item.spiritIds.length ? <Suspense fallback={null}><ItemOwner itemId={entry.id} /></Suspense> : null}
        {wiki.failed ? <p role="status">{copy.mediaUnavailable} <button type="button" className="button button--quiet" onClick={wiki.retry}>{copy.retry}</button></p> : null}
        {assets.failed ? <p role="status">{copy.mediaUnavailable} <button type="button" className="button button--quiet" onClick={assets.retry}>{copy.retry}</button></p> : null}

        {previews.length ? (
          <section className="item-preview">
            <h2 className="panel-title">{copy.wornPreview}</h2>
            <div className="item-gallery">
              {previews.map(media => (
                <figure key={media.mediaId}>
                  <ItemThumbnail entry={entry} asset={media} description={`${item.name.default} — ${media.kind === 'alternate' ? copy.alternateView : copy.wornPreview}`} />
                  <figcaption>{media.kind === 'alternate' ? copy.alternateView : copy.wornPreview}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {otherImages.length ? (
          <section className="item-preview">
            <h2 className="panel-title">{copy.previews}</h2>
            <div className="item-gallery">
              {otherImages.map(media => (
                <figure key={media.mediaId}>
                  <ItemThumbnail entry={entry} asset={media} description={`${item.name.default} — ${copy.referenceImage}`} />
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        <div className="item-detail__grid">
          <div className="item-detail__facts">
            <SectionCard id="item-identity" title={copy.identity}>
              <dl className="item-facts">
                <dt>{copy.category}</dt>
                <dd>{entry.category !== 'unknown' ? <ContextLink filter="category" value={entry.category} search={search}>{copy.categories[entry.category]}</ContextLink> : copy.categories[entry.category]}</dd>
                <dt>{copy.slot}</dt>
                <dd>{item.slot !== 'unknown' ? <ContextLink filter="slot" value={item.slot} search={search}>{copy.slots[item.slot]}</ContextLink> : copy.unknown}</dd>
              </dl>
            </SectionCard>
            <SectionCard id="item-origin" title={copy.origin}>
              <dl className="item-facts">
                <dt>{copy.season}</dt>
                <dd>{relation(item.seasonIds, seasonNames, 'season')}</dd>
                <dt>{copy.spirit}</dt>
                <dd>{relation(item.spiritIds, spiritNames, 'spirit')}</dd>
              </dl>
            </SectionCard>
            <SectionCard id="item-quality" title={copy.dataQuality}>
              <p>{copy.qualityNote}</p>
              <p className="section-note">{entry.categoryEvidence ? copy.categoryFromSource : copy.categoryNotInSource}</p>
            </SectionCard>
          </div>

          <SectionCard id="item-acquisition" title={copy.offers}>
            <p className="section-description">{copy.priceNote}</p>
            {item.acquisitionOptions.length ? (
              <ol className="item-offers">
                {item.acquisitionOptions.map(option => {
                  const evidence = entry.offers.find(o => o.id === option.id)!
                  return (
                    <li key={option.id}>
                      <h3>{evidence.acquisition !== 'unknown' ? <ContextLink filter="acquisition" value={evidence.acquisition} search={search}>{copy.acquisitions[evidence.acquisition]}</ContextLink> : copy.unknown}</h3>
                      <p className="item-offers__cost"><Cost option={option} /></p>
                      {evidence.money !== null ? <p>{copy.money}: {evidence.money}</p> : null}
                      {evidence.seasonPass ? <p className="section-note">{copy.pass}</p> : null}
                      {evidence.bundle ? <p className="section-note">{copy.bundle}</p> : null}
                      <a className="text-link" href={evidence.sourceUrl}>{copy.sources} ↗</a>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p>{copy.noOffers}</p>
            )}
          </SectionCard>
        </div>

        <SectionCard id="item-sources" title={copy.sources}>
          <WikiMediaCredits detail={wiki.detail} media={wikiImages} />
          <ItemAssetCredits assets={images} files={credited} />
          {mediaSources.length ? (
            <details className="item-media-sources">
              <summary>{copy.imageCredit} ({mediaSources.length})</summary>
              <ul>
                {mediaSources.map((media, index) => (
                  <li key={`${media.sourceUrl}-${index}`}>
                    <a href={media.sourceUrl}>{media.sourceLabel} ↗</a>
                    <p>{media.reuseStatus === 'reference-only' ? copy.referenceOnly : `${media.credit} · ${media.license}`}</p>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <SourceCredits />
          <details className="item-technical">
            <summary>{copy.technicalMetadata}</summary>
            <dl className="item-facts">
              <dt>{copy.upstreamId}</dt><dd>{entry.upstreamId}</dd>
              <dt>{copy.identifier}</dt><dd><code>{entry.identifier}</code></dd>
              {entry.categoryEvidence ? <><dt>{copy.categoryBasis}</dt><dd><code>{entry.categoryEvidence}</code></dd></> : null}
            </dl>
            <ul className="item-source-list">{sources.map(source => <li key={source.id}><a href={source.sourceUrl ?? undefined}>{source.sourceRecordKey}</a></li>)}</ul>
          </details>
        </SectionCard>
      </div>
    </>
  )
}

/** The full page of one item. The list is features/stage/ItemBrowser. */
export function Items() {
  const { id = '' } = useParams(), { search } = useLocation(), { locale } = useLocale(), copy = itemCopy[locale]
  const wiki = useWikiCatalogue(), heading = useRef<HTMLDivElement>(null), entry = lookupById(wiki.entries, id), title = entry?.item.name.default ?? copy.notFound
  useEffect(() => { document.title = `${title} | Sky Guide` }, [title])
  useEffect(() => { heading.current?.querySelector<HTMLElement>('#page-title')?.focus({ preventScroll: true }) }, [id])

  if (!catalog) {
    return (
      <div className="items-page">
        <section className="scene scene--melts read-head">
          <Sky />
          <div className="intro"><h1 id="page-title" className="title" tabIndex={-1}>{copy.title}</h1></div>
        </section>
        <div className="ground ground--item-detail">
          <p role="alert">{copy.unavailable}</p>
          <Link to="/items" className="button button--glow">{copy.back}</Link>
        </div>
      </div>
    )
  }

  if (!entry) {
    return (
      <div ref={heading} className="items-page">
        <section className="scene scene--melts read-head">
          <Sky />
          <div className="intro"><h1 id="page-title" className="title" tabIndex={-1}>{copy.notFound}</h1></div>
        </section>
        <div className="ground ground--item-detail">
          <Link to={`/items${search}`} className="button button--glow">{copy.back}</Link>
        </div>
      </div>
    )
  }

  return <div ref={heading} className="items-page"><ItemDetail entry={entry} search={search} /></div>
}
