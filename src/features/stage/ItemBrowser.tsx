import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { castOf, items, originById, originsOfKind, spiritById } from '../../data/live/catalog'
import type { LiveItem, LiveOrigin } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { SearchIcon } from '../../shared/ui/Icons'
import { ItemPanel } from './ItemPanel'
import { GroupChips, ItemGrid, SpiritFaces } from './ItemTray'
import { Emblem, OriginPicker } from './OriginPicker'
import { skyVars } from './skies'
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

/** A horizon rail of season emblems, so the usual choice is one tap away. */
export function OriginStrip({ chosen, onChoose, onMore }: { chosen: LiveOrigin | undefined; onChoose: (id: string | null) => void; onMore: () => void }) {
  const { locale } = useLocale(), strip = useRef<HTMLDivElement>(null), listed = !chosen || chosen.kind === 'season' ? originsOfKind('season') : originsOfKind(chosen.kind)
  useEffect(() => {
    const row = strip.current, item = row?.querySelector<HTMLElement>('[aria-current="true"]')
    if (row && item) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2
  }, [chosen?.id])
  return (
    <nav className="rail" aria-label={kindName(chosen?.kind ?? 'season', locale, true)}>
      <div ref={strip} className="rail__track">
        <button type="button" className="rail__item rail__all" aria-current={!chosen ? 'true' : undefined} onClick={() => onChoose(null)}>
          <span className="emblem emblem--letter" aria-hidden="true">✦</span>
          <span>{say(locale, 'Mọi nơi', 'Anywhere')}</span>
        </button>
        {listed.map(origin => (
          <button
            key={origin.id}
            type="button"
            className="rail__item"
            aria-current={chosen?.id === origin.id ? 'true' : undefined}
            onClick={() => onChoose(chosen?.id === origin.id ? null : origin.id)}
          >
            <Emblem origin={origin} />
            <span>{originLabel(origin)}</span>
          </button>
        ))}
        <button type="button" className="rail__item rail__more" onClick={onMore}>
          <span className="emblem emblem--letter" aria-hidden="true">⋯</span>
          <span>{say(locale, 'Nơi khác', 'Other')}</span>
        </button>
      </div>
    </nav>
  )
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

  return (
    <div className="browser">
      <section className="scene scene--melts lookup" style={origin ? skyVars(origin) as CSSProperties : undefined}>
        <Sky />
        <div className="intro lookup__row">
          <div>
            <h1 id="page-title" className="title" tabIndex={-1}>{say(locale, 'Món đồ', 'Items')}</h1>
            <p>{say(locale, 'Chọn mùa, chọn khuôn mặt spirit, rồi nhìn ảnh mà tìm.', 'Pick a season, pick a spirit by its face, then find it by eye.')}</p>
          </div>
          <label className="big-find" htmlFor="item-query">
            <SearchIcon />
            <input
              id="item-query"
              type="search"
              value={query}
              onChange={event => change({ q: event.target.value })}
              placeholder={say(locale, 'Tên món, spirit, mùa hoặc loại', 'Item, spirit, season or kind')}
              aria-label={say(locale, 'Tìm món đồ', 'Search items')}
            />
          </label>
        </div>
        <OriginStrip chosen={origin} onChoose={id => change({ origin: id, by: null })} onMore={() => setPicking(true)} />
      </section>

      <div className="ground ground--items">
        <div className="bar">
          {cast.length ? <SpiritFaces spirits={cast} chosen={spirit?.id ?? null} onChoose={id => change({ by: id })} /> : null}
          <GroupChips items={pool} chosen={group} onChoose={next => change({ type: next })} showCount />
          <p className={query || spirit || !origin ? 'browser__count' : 'sr-only'} role="status">
            {say(locale, `${found.length.toLocaleString('vi')} món`, `${found.length.toLocaleString('en')} ${found.length === 1 ? 'item' : 'items'}`)}
            {spirit ? say(locale, ` của ${spirit.name}`, ` from ${spirit.name}`) : origin ? say(locale, ` trong ${origin.name}`, ` in ${origin.name}`) : ''}
          </p>
        </div>

        <ItemGrid
          items={found}
          listKey={`list ${params}`}
          showSpirit={!spirit}
          onOpen={setOpen}
          empty={
            <div className="empty">
              <h2 className="panel-title">{query ? say(locale, `Chưa thấy món nào tên “${query}”`, `Nothing found for “${query}”`) : say(locale, 'Không có món nào khớp bộ lọc này', 'No items match these filters')}</h2>
              <p>{say(locale, 'Thử tên ngắn hơn, hoặc bỏ bớt bộ lọc rồi tìm bằng hình.', 'Try a shorter word, or clear filters and browse by sight.')}</p>
              <button type="button" className="button button--quiet" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                {say(locale, 'Bỏ mọi bộ lọc', 'Clear every filter')}
              </button>
            </div>
          }
        />
      </div>

      {open ? <ItemPanel item={open} onClose={() => setOpen(null)} /> : null}
      {picking ? <OriginPicker chosen={origin?.id ?? null} allLabel={say(locale, 'Mọi nơi', 'Anywhere')} onChoose={id => change({ origin: id, by: null })} onClose={() => setPicking(false)} /> : null}
    </div>
  )
}
