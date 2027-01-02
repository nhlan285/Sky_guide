import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { castOf, itemsByOrigin, itemsBySpirit, itemsWithoutSpirit, originById, origins, seasonOn, spiritById, spirits } from '../../data/live/catalog'
import type { LiveItem, LiveOrigin } from '../../data/live/catalog'
import { wornById } from '../../data/live/wear'
import { skyDayOf } from '../../data/schedule/zone'
import { lookUrl, tidyLook } from '../closet/look'
import { useLocale } from '../../shared/i18n/useLocale'
import { SHOW_WARDROBE } from '../../shared/config/experimental'
import { Cast } from './Cast'
import { ItemPanel } from './ItemPanel'
import { GroupChips, ItemGrid, SpiritFaces } from './ItemTray'
import { OriginPicker } from './OriginPicker'
import { Arc, Scene } from './Scene'
import { stageFromNames } from './stageLink'
import { foldText, groupOf, groups, kindName, say, searchText } from './words'

/** Items that belong to no spirit of the season share one place in the row. */
const loose = 'khac'
const byGroup = (a: LiveItem, b: LiveItem) => groups.indexOf(groupOf(a.type)) - groups.indexOf(groupOf(b.type)) || a.id - b.id
const stageUrl = ({ id }: LiveOrigin, all: boolean) => `/seasons/${id}${all ? '?view=all' : ''}`

function Years({ origin }: { origin: LiveOrigin }) {
  const { locale } = useLocale()
  if (!origin.date) return <>{kindName(origin.kind, locale)}</>
  const day = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
  return <>{origin.kind === 'season' && origin.end ? `${day(origin.date)} ${say(locale, 'đến', 'to')} ${day(origin.end)}` : `${say(locale, 'Từ năm', 'Since')} ${origin.date.slice(0, 4)}`}</>
}

export function SeasonStage() {
  const { origin } = useParams(), [params] = useSearchParams(), named = origin ? null : stageFromNames(params, origins, spirits)
  return named ? <Navigate to={named} replace /> : <Stage />
}

function Stage() {
  const { locale } = useLocale(), { origin: id } = useParams(), [params, setParams] = useSearchParams(), navigate = useNavigate()
  const origin = id ? originById.get(id) : seasonOn(skyDayOf(Date.now()))
  const [open, setOpen] = useState<LiveItem | null>(null), [picking, setPicking] = useState(false), [query, setQuery] = useState('')
  const cast = useMemo(() => origin ? castOf(origin.id) : [], [origin]), everything = useMemo(() => origin ? [...itemsByOrigin(origin.id)].sort(byGroup) : [], [origin]), rest = useMemo(() => origin ? [...itemsWithoutSpirit(origin.id)].sort(byGroup) : [], [origin])
  const all = params.get('view') === 'all' || !cast.length, asked = params.get('spirit'), group = groups.find(name => name === params.get('type')) ?? null
  const spirit = all ? cast.find(one => one.id === asked) ?? null : asked === loose && rest.length ? null : cast.find(one => one.id === asked) ?? cast[cast.length >> 1]
  useEffect(() => { if (origin) document.title = `${origin.name} | Sky Guide` }, [origin])

  const found = useMemo(() => {
    if (!origin) return []
    if (!all) return spirit ? [...itemsBySpirit(spirit.id)].sort(byGroup) : rest
    const words = foldText(query).split(/\s+/).filter(Boolean)
    return everything.filter(item => (!spirit || item.spirit === spirit.id) && (!group || groupOf(item.type) === group) && (!words.length || (text => words.every(word => text.includes(word)))(searchText(item, item.spirit && spiritById.get(item.spirit)?.name))))
  }, [origin, all, spirit, rest, everything, group, query])

  if (!origin) return <div className="stage-missing page-width"><h1 id="page-title" tabIndex={-1}>{say(locale, 'Không có mùa này', 'No such season')}</h1><p>{say(locale, 'Đường dẫn có thể đã cũ hoặc gõ sai.', 'The address may be old or mistyped.')}</p><Link className="button" to="/seasons">{say(locale, 'Xem các mùa', 'See the seasons')}</Link></div>

  const change = (changes: Record<string, string | null>) => setParams(before => {
    const next = new URLSearchParams(before)
    for (const [key, value] of Object.entries(changes)) if (value === null) next.delete(key); else next.set(key, value)
    return next
  }, { replace: true, preventScrollReset: true })
  const go = (next: LiveOrigin) => { setQuery(''); navigate(stageUrl(next, params.get('view') === 'all'), { replace: true }) }
  const set = spirit ? tidyLook(itemsBySpirit(spirit.id).filter(item => wornById.has(item.id)).map(({ id: number }) => number)) : []
  const count = (number: number) => say(locale, `${number} món`, `${number} ${number === 1 ? 'item' : 'items'}`)
  const toggle = cast.length ? <div className="stage-switch" role="group" aria-label={say(locale, 'Cách xem', 'View')}>
    <button type="button" aria-pressed={!all} onClick={() => change({ view: null, type: null })}>{say(locale, 'Từng spirit', 'By spirit')}</button>
    <button type="button" aria-pressed={all} onClick={() => change({ view: 'all', spirit: null, type: null })}>{origin.kind === 'season' ? say(locale, 'Cả mùa', 'Whole season') : say(locale, 'Tất cả', 'Everything')}</button>
  </div> : null

  return <div className={`stage${all ? ' stage--all' : ''}`}>
    <Scene origin={origin}>
      <Arc origin={origin} linkTo={entry => stageUrl(entry, params.get('view') === 'all')} onGo={go} />
      <div className="stage-title">
        <h1 id="page-title" tabIndex={-1}>{origin.name}</h1>
        <p><Years origin={origin} />, {cast.length ? `${cast.length} ${say(locale, 'spirit', cast.length === 1 ? 'spirit' : 'spirits')}, ` : ''}{count(everything.length)}</p>
      </div>
      <button type="button" className="button button--sky stage-pick" onClick={() => setPicking(true)}>{say(locale, 'Mọi mùa và nơi', 'All seasons and places')}</button>
      {all ? null : <Cast spirits={cast} chosen={spirit?.id ?? null} onChoose={next => change({ spirit: next })} />}
    </Scene>
    <section className={`tray${all ? ' tray--all' : ''}`} aria-label={say(locale, 'Món đồ', 'Items')}>
      <div className="tray__head">
        <div aria-live="polite"><h2 className="panel-title">{all ? say(locale, 'Mọi món', 'Every item') : spirit?.name ?? say(locale, 'Món không thuộc spirit nào', 'Items without a spirit')}</h2>
          <p>{all ? count(found.length) : `${count(found.length)}${SHOW_WARDROBE ? say(locale, ', chạm một món để xem giá và mặc thử', ', tap one for its price and to try it on') : say(locale, ', chạm một món để xem giá và chi tiết', ', tap one for its price and details')}`}</p></div>
        {SHOW_WARDROBE && set.length > 1 ? <Link className="button button--glow" to={lookUrl(set)}>{say(locale, 'Mặc thử cả bộ', 'Try the whole set')}</Link> : null}
        {!all && rest.length ? <button type="button" className="tray__loose" aria-pressed={!spirit} onClick={() => change({ spirit: spirit ? loose : null })}>{say(locale, `Món khác (${rest.length})`, `Other items (${rest.length})`)}</button> : null}
        {toggle}
      </div>
      {all ? <div className="tray__filters">
        {cast.length ? <SpiritFaces spirits={cast} chosen={spirit?.id ?? null} onChoose={next => change({ spirit: next })} /> : null}
        <GroupChips items={everything} chosen={group} onChoose={next => change({ type: next })} />
        {everything.length > 20 ? <input className="tray__search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={say(locale, 'Tìm trong mùa này', 'Search this season')} aria-label={say(locale, 'Tìm trong mùa này', 'Search this season')} /> : null}
      </div> : null}
      <ItemGrid items={found} listKey={`${origin.id} ${all} ${spirit?.id} ${group}`} showSpirit={all} onOpen={setOpen}
        empty={<><p>{say(locale, 'Không có món nào khớp.', 'Nothing matches.')}</p><button type="button" className="button button--quiet" onClick={() => { setQuery(''); change({ type: null, spirit: null }) }}>{say(locale, 'Bỏ bộ lọc', 'Clear filters')}</button></>} />
    </section>
    {open ? <ItemPanel item={open} onClose={() => setOpen(null)} /> : null}
    {picking ? <OriginPicker chosen={origin.id} onChoose={next => { const target = next && originById.get(next); if (target) go(target) }} onClose={() => setPicking(false)} /> : null}
  </div>
}
