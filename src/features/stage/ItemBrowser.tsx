import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { castOf, items, originById, originsOfKind, spiritById } from '../../data/live/catalog'
import type { LiveItem, LiveOrigin } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { ItemPanel } from './ItemPanel'
import { GroupChips, ItemGrid, SpiritFaces } from './ItemTray'
import { Emblem, OriginPicker } from './OriginPicker'
import { foldText, groupOf, groups, kindName, originLabel, say, searchText } from './words'
import { usesOldFilters } from './oldFilters'

const seasonOrder = new Map(originsOfKind('season').map(({ id }, index) => [id, index]))
/** Newest season first, then realms, events and shops; within one place the order a player dresses in. */
const place = (item: LiveItem) => seasonOrder.get(item.origin) ?? 1000 + ['realm', 'event', 'shop'].indexOf(originById.get(item.origin)?.kind ?? 'shop') * 100
const everything = [...items].sort((a, b) => place(a) - place(b) || a.origin.localeCompare(b.origin) || groups.indexOf(groupOf(a.type)) - groups.indexOf(groupOf(b.type)) || a.id - b.id)
const texts = new Map<number, string>()
const textOf = (item: LiveItem) => {
  const known = texts.get(item.id)
  if (known) return known
  const text = searchText(item, item.spirit && spiritById.get(item.spirit)?.name, originById.get(item.origin)?.name)
  texts.set(item.id, text)
  return text
}
/** Every word has to appear in the item's name, kind, spirit or season. Names that start with the words come first. */
export function findItems(pool: readonly LiveItem[], query: string): readonly LiveItem[] {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  if (!words.length) return pool
  const first = foldText(query).trim(), found = pool.filter(item => words.every(word => textOf(item).includes(word)))
  return [...found.filter(item => foldText(item.name).startsWith(first)), ...found.filter(item => !foldText(item.name).startsWith(first))]
}

/** A strip of season emblems, so the usual choice is one tap away. */
export function OriginStrip({ chosen, onChoose, onMore }: { chosen: LiveOrigin | undefined; onChoose: (id: string | null) => void; onMore: () => void }) {
  const { locale } = useLocale(), strip = useRef<HTMLDivElement>(null), listed = !chosen || chosen.kind === 'season' ? originsOfKind('season') : originsOfKind(chosen.kind)
  useEffect(() => {
    const row = strip.current, item = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && item) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2
  }, [chosen?.id])
  return <div className="origin-strip"><div ref={strip} className="origin-strip__row" role="group" aria-label={kindName(chosen?.kind ?? 'season', locale, true)}>
    <button type="button" className="origin-strip__all" aria-pressed={!chosen} onClick={() => onChoose(null)}>{say(locale, 'Mọi nơi', 'Anywhere')}</button>
    {listed.map(origin => <button key={origin.id} type="button" aria-pressed={chosen?.id === origin.id} onClick={() => onChoose(chosen?.id === origin.id ? null : origin.id)}><Emblem origin={origin} /><span>{originLabel(origin)}</span></button>)}
  </div><button type="button" className="button button--quiet" onClick={onMore}>{say(locale, 'Vùng đất, sự kiện, cửa hàng', 'Realms, events, shops')}</button></div>
}

export function ItemBrowser() {
  const { locale } = useLocale(), [params, setParams] = useSearchParams(), [open, setOpen] = useState<LiveItem | null>(null), [picking, setPicking] = useState(false)
  const query = params.get('q') ?? '', origin = originById.get(params.get('origin') ?? ''), cast = useMemo(() => origin ? castOf(origin.id) : [], [origin])
  const spirit = params.get('by') ? spiritById.get(params.get('by')!) : undefined, group = groups.find(name => name === params.get('type')) ?? null, slowQuery = useDeferredValue(query)
  const change = (changes: Record<string, string | null>) => setParams(before => {
    const next = new URLSearchParams(before)
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key)
    return next
  }, { replace: true, preventScrollReset: true })
  // Links made before this list existed name seasons and spirits by the ids of the older catalogue.
  useEffect(() => {
    if (!usesOldFilters(params)) return
    let live = true
    void import('./oldLinks').then(({ translateOldFilters }) => { if (live) setParams(translateOldFilters(params), { replace: true }) })
    return () => { live = false }
  }, [params, setParams])
  const pool = useMemo(() => everything.filter(item => (!origin || item.origin === origin.id) && (!spirit || item.spirit === spirit.id)), [origin, spirit])
  const found = useMemo(() => findItems(group ? pool.filter(item => groupOf(item.type) === group) : pool, slowQuery), [pool, group, slowQuery])
  return <div className="browser">
    <div className="page-intro"><h1 id="page-title" tabIndex={-1}>{say(locale, 'Món đồ', 'Items')}</h1><p>{say(locale, 'Chọn mùa, chọn khuôn mặt spirit, rồi nhìn ảnh mà tìm.', 'Pick a season, pick a spirit by its face, then find it by eye.')}</p></div>
    <input id="item-query" className="tray__search browser__search" type="search" value={query} onChange={event => change({ q: event.target.value })} placeholder={say(locale, 'Tên món, spirit, mùa hoặc loại', 'Item, spirit, season or kind')} aria-label={say(locale, 'Tìm món đồ', 'Search items')} />
    <OriginStrip chosen={origin} onChoose={id => change({ origin: id, by: null })} onMore={() => setPicking(true)} />
    {cast.length ? <SpiritFaces spirits={cast} chosen={spirit?.id ?? null} onChoose={id => change({ by: id })} /> : null}
    <GroupChips items={pool} chosen={group} onChoose={next => change({ type: next })} />
    <p className="browser__count" role="status">{say(locale, `${found.length.toLocaleString('vi')} món`, `${found.length.toLocaleString('en')} ${found.length === 1 ? 'item' : 'items'}`)}{spirit ? say(locale, ` của ${spirit.name}`, ` from ${spirit.name}`) : origin ? say(locale, ` trong ${origin.name}`, ` in ${origin.name}`) : ''}</p>
    <ItemGrid items={found} listKey={`list ${params}`} showSpirit={!spirit} onOpen={setOpen}
      empty={<><p>{say(locale, 'Không thấy món nào. Thử từ khác, hoặc bỏ bớt bộ lọc.', 'Nothing found. Try another word or fewer filters.')}</p><button type="button" className="button button--quiet" onClick={() => setParams(new URLSearchParams(), { replace: true })}>{say(locale, 'Bỏ mọi bộ lọc', 'Clear every filter')}</button></>} />
    {open ? <ItemPanel item={open} onClose={() => setOpen(null)} /> : null}
    {picking ? <OriginPicker chosen={origin?.id ?? null} allLabel={say(locale, 'Mọi nơi', 'Anywhere')} onChoose={id => change({ origin: id, by: null })} onClose={() => setPicking(false)} /> : null}
  </div>
}
