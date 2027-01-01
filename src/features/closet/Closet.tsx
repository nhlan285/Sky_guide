import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { itemById, itemByLegacy, originById } from '../../data/live/catalog'
import type { LiveItem } from '../../data/live/catalog'
import { wornById } from '../../data/live/wear'
import { useLocale } from '../../shared/i18n/useLocale'
import { ItemPicture } from '../stage/ItemCard'
import { findItems } from '../stage/ItemBrowser'
import { ItemGrid } from '../stage/ItemTray'
import { OriginPicker } from '../stage/OriginPicker'
import { skyOf } from '../stage/skies'
import { priceText, say } from '../stage/words'
import { drawFigure, Figure } from './Figure'
import { besideFigure, createClosetStorage, inPart, itemsForPart, layersOf, lookFromText, lookUrl, maxName, maxSaved, partOf, parts, randomLook, shoesHidden, tidyLook, toggle, totalOf } from './look'
import type { Look, Part, SavedLook, Side } from './look'
import { partName } from './words'

/** Shown on the first visit, so the page opens with a dressed figure. */
const starter: Look = tidyLook([2304, 176, 1780])
const askedItem = (value: string | null): LiveItem | undefined => value ? itemByLegacy.get(value) ?? (/^\d{1,6}$/.test(value) ? itemById.get(Number(value)) : undefined) : undefined
const sameLook = (a: Look, b: Look) => a.length === b.length && a.every((id, index) => id === b[index])

export function Closet() {
  const { hash, search } = useLocation()
  // Links from the first version of the wardrobe carry their drawing in the address.
  return hash.startsWith('#outfit=') ? <Navigate to={`/wardrobe/classic${search}${hash}`} replace /> : <ClosetPage />
}

function ClosetPage() {
  const { locale } = useLocale(), [params, setParams] = useSearchParams()
  const [storage] = useState(() => createClosetStorage(() => localStorage)), [stored, setStored] = useState(() => storage.read())
  const [look, setLook] = useState<Look>(() => {
    const shared = lookFromText(params.get('look')), draft = tidyLook(stored.value.draft), base = shared.length ? shared : draft.length ? draft : starter, asked = askedItem(params.get('item'))
    return asked && partOf(asked) && !base.includes(asked.id) ? toggle(base, asked) : base
  })
  const [past, setPast] = useState<Look[]>([]), [side, setSide] = useState<Side>('front'), [part, setPart] = useState<Part>(() => { const asked = askedItem(params.get('item')); return asked && partOf(asked) || 'outfit' })
  const [query, setQuery] = useState(''), [origin, setOrigin] = useState<string | null>(null), [picking, setPicking] = useState(false), [note, setNote] = useState(''), [missing, setMissing] = useState(0), [name, setName] = useState('')
  const [unknown] = useState(() => params.has('item') && !askedItem(params.get('item')) || params.has('look') && !lookFromText(params.get('look')).length)
  const tabs = useRef<HTMLDivElement>(null), noteMissing = useCallback((count: number) => setMissing(count), [])

  // The address is a way in, not the place where the look lives.
  useEffect(() => { if (params.has('look') || params.has('item')) setParams(new URLSearchParams(), { replace: true, preventScrollReset: true }) }, [params, setParams])
  useEffect(() => {
    const row = tabs.current, tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [part])
  const wear = (next: Look) => {
    if (sameLook(next, look)) return
    setPast(before => [...before.slice(-29), look]); setLook(next); setNote('')
    setStored(storage.write({ ...storage.read().value, draft: [...next] }))
  }
  const undo = () => { const last = past.at(-1); if (!last) return; setPast(past.slice(0, -1)); setLook(last); setStored(storage.write({ ...storage.read().value, draft: [...last] })) }

  const layers = useMemo(() => layersOf(look, side), [look, side]), total = useMemo(() => totalOf(look), [look]), beside = besideFigure(look), worn = look.map(id => itemById.get(id)!)
  const sky = skyOf({ id: (inPart(look, 'cape') ?? inPart(look, 'outfit'))?.origin ?? 'season-enchantment' })
  const choices = useMemo(() => {
    const all = itemsForPart(part).filter(item => !origin || item.origin === origin)
    // What can be drawn on the figure comes first; the rest still shows with its own picture.
    return findItems([...all].sort((a, b) => Number(wornById.has(b.id)) - Number(wornById.has(a.id)) || b.id - a.id), query)
  }, [part, origin, query])
  const saved = stored.value.saved, place = origin ? originById.get(origin) : undefined
  const save = () => {
    const current = storage.read().value, title = name.trim().slice(0, maxName) || say(locale, `Bộ ${current.saved.length + 1}`, `Look ${current.saved.length + 1}`)
    if (current.saved.length >= maxSaved) { setNote(say(locale, `Đã đủ ${maxSaved} bộ. Xóa bớt một bộ rồi lưu lại.`, `You already have ${maxSaved} looks. Delete one, then save again.`)); return }
    const next = storage.write({ ...current, saved: [{ id: crypto.randomUUID(), name: title, items: [...look] }, ...current.saved] })
    setStored(next); setName('')
    setNote(next.issue ? say(locale, 'Trình duyệt không cho lưu. Hãy chép liên kết để giữ bộ này.', 'The browser refused to save. Copy the link to keep this look.') : say(locale, `Đã lưu "${title}".`, `Saved "${title}".`))
  }
  const remove = (entry: SavedLook) => { const current = storage.read().value; setStored(storage.write({ ...current, saved: current.saved.filter(({ id }) => id !== entry.id) })); setNote(say(locale, `Đã xóa "${entry.name}".`, `Deleted "${entry.name}".`)) }
  const share = async () => {
    const url = lookUrl(look, window.location.origin)
    try { await navigator.clipboard.writeText(url); setNote(say(locale, 'Đã chép liên kết bộ này.', 'Link to this look copied.')) }
    catch { setNote(`${say(locale, 'Chép liên kết này:', 'Copy this link:')} ${url}`) }
  }
  const download = async () => {
    try {
      const url = URL.createObjectURL(await drawFigure(layers, sky)), link = document.createElement('a')
      link.href = url; link.download = 'sky-guide-look.png'; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setNote(say(locale, 'Đã tạo ảnh bộ này.', 'Picture of this look created.'))
    } catch { setNote(say(locale, 'Chưa tạo được ảnh. Kiểm tra mạng rồi thử lại.', 'The picture could not be made. Check your connection and try again.')) }
  }
  const prices = [...total.costs.map(([currency, amount]) => priceText({ at: 'always', costs: { [currency]: amount } }, locale)), ...total.usd ? [priceText({ at: 'shop', usd: total.usd }, locale)] : []]
  const wornNames = worn.map(({ name: title }) => title).join(', ')

  return <div className="closet"><div className="closet__room">
    <div className="page-intro closet__intro"><h1 id="page-title" tabIndex={-1}>{say(locale, 'Tủ đồ', 'Wardrobe')}</h1><p>{say(locale, 'Ghép từ ảnh thật của từng món trong game.', 'Put together from real pictures of each item in the game.')}</p></div>
    {unknown ? <p className="closet__note" role="status">{say(locale, 'Liên kết này nhắc tới món không còn trong danh mục.', 'This link names something the catalogue does not have.')}</p> : null}
    <section className="closet__stage" aria-label={say(locale, 'Nhân vật', 'Figure')} style={{ '--sky-top': sky[0], '--sky-middle': sky[1], '--sky-low': sky[2], '--sky-glow': sky[3], '--sky-ground': sky[4] } as CSSProperties}>
      <div className="closet__sides stage-switch" role="group" aria-label={say(locale, 'Góc nhìn', 'View')}>
        <button type="button" aria-pressed={side === 'front'} onClick={() => setSide('front')}>{say(locale, 'Mặt trước', 'Front')}</button>
        <button type="button" aria-pressed={side === 'back'} onClick={() => setSide('back')}>{say(locale, 'Mặt sau', 'Back')}</button>
      </div>
      <Figure layers={layers} onMissing={noteMissing} label={`${side === 'front' ? say(locale, 'Nhân vật nhìn từ trước, đang mặc', 'Figure from the front, wearing') : say(locale, 'Nhân vật nhìn từ sau, đang mặc', 'Figure from behind, wearing')}: ${wornNames || say(locale, 'đồ cơ bản', 'base clothes')}`} />
      {beside.length ? <ul className="closet__beside">{beside.map(item => <li key={item.id}><ItemPicture item={item} /><span>{item.name}</span></li>)}</ul> : null}
      <div className="closet__tools">
        <button type="button" onClick={undo} disabled={!past.length}>{say(locale, 'Hoàn tác', 'Undo')}</button>
        <button type="button" onClick={() => wear(randomLook())}>{say(locale, 'Phối ngẫu nhiên', 'Surprise me')}</button>
        <button type="button" onClick={() => wear([])} disabled={!look.length}>{say(locale, 'Cởi hết', 'Take all off')}</button>
      </div>
      {missing ? <p className="closet__hint">{say(locale, `${missing} ảnh chưa tải được.`, `${missing} pictures could not be loaded.`)}</p>
        : side === 'back' ? <p className="closet__hint">{inPart(look, 'cape') ? say(locale, 'Lưng áo choàng là ảnh thật. Tóc và mũ phía sau là phỏng đoán.', 'The back of the cape is real. Hair and hats from behind are a guess.') : say(locale, 'Chọn áo choàng để xem mặt lưng thật. Trang phục phía sau là phỏng đoán.', 'Pick a cape to see a real back. The outfit from behind is a guess.')}</p>
          : shoesHidden(look) ? <p className="closet__hint">{say(locale, 'Trang phục này che mất giày.', 'This outfit hides the shoes.')}</p> : null}
    </section>

    <section className="closet__picker" aria-label={say(locale, 'Chọn đồ', 'Pick clothes')}>
      <div ref={tabs} className="tray-chips" role="group" aria-label={say(locale, 'Vị trí mặc', 'Where it is worn')}>{parts.map(entry => <button key={entry} type="button" aria-pressed={part === entry} onClick={() => { setPart(entry); setQuery('') }}>{partName(entry, locale)}{inPart(look, entry) ? <span className="closet__dot"><span className="visually-hidden">{say(locale, 'đang mặc', 'worn')}</span></span> : null}</button>)}</div>
      <div className="closet__find">
        <input className="tray__search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={say(locale, 'Tìm tên, spirit, mùa', 'Search name, spirit, season')} aria-label={say(locale, 'Tìm trong tủ đồ', 'Search the wardrobe')} />
        <button type="button" className="button button--quiet" aria-pressed={Boolean(place)} onClick={() => setPicking(true)}>{place?.name ?? say(locale, 'Mọi mùa', 'Every season')}</button>
      </div>
      <div key={`${part} ${origin}`} className="closet__choices"><ItemGrid items={choices} listKey={`closet ${part} ${origin} ${query ? 'q' : ''}`} chosen={item => look.includes(item.id)} onOpen={item => wear(toggle(look, item))}
        empty={<><p>{say(locale, 'Không có món nào khớp.', 'Nothing matches.')}</p><button type="button" className="button button--quiet" onClick={() => { setQuery(''); setOrigin(null) }}>{say(locale, 'Bỏ bộ lọc', 'Clear filters')}</button></>} /></div>
    </section>

    <section className="closet__sum" aria-label={say(locale, 'Bộ đang phối', 'This look')}>
      <h2>{say(locale, 'Đang mặc', 'Wearing')}</h2>
      {worn.length ? <ul className="closet__worn">{worn.map(item => <li key={item.id}><ItemPicture item={item} icon /><Link to={item.legacy ? `/items/${item.legacy}` : `/items?q=${encodeURIComponent(item.name)}`}>{item.name}</Link><button type="button" onClick={() => wear(look.filter(id => id !== item.id))} aria-label={say(locale, `Cởi ${item.name}`, `Take off ${item.name}`)}><span aria-hidden="true">×</span></button></li>)}</ul>
        : <p>{say(locale, 'Chưa mặc gì. Chọn một món ở trên.', 'Nothing yet. Pick something above.')}</p>}
      {prices.length || total.unpriced ? <p className="closet__total"><strong>{prices.join(' + ')}</strong>{total.unpriced ? <span>{say(locale, `${total.unpriced} món mở theo cây hoặc chưa rõ giá`, `${total.unpriced} unlocked on a tree or without a known price`)}</span> : null}</p> : null}
      <form className="closet__save" onSubmit={event => { event.preventDefault(); save() }}>
        <input className="tray__search" value={name} maxLength={maxName} onChange={event => setName(event.target.value)} placeholder={say(locale, 'Đặt tên cho bộ này', 'Name this look')} aria-label={say(locale, 'Tên bộ', 'Look name')} />
        <button type="submit" className="button" disabled={!look.length}>{say(locale, 'Lưu bộ này', 'Save this look')}</button>
        <button type="button" className="button button--quiet" onClick={() => void share()} disabled={!look.length}>{say(locale, 'Chép liên kết', 'Copy link')}</button>
        <button type="button" className="button button--quiet" onClick={() => void download()}>{say(locale, 'Tải ảnh', 'Download picture')}</button>
      </form>
      <p className="closet__note" role="status">{note || (stored.issue ? say(locale, 'Trình duyệt đang không cho lưu trên máy này. Bộ đồ vẫn dùng được trong phiên này.', 'This browser is not saving to the device. The look still works for this visit.') : '')}</p>
    </section>
    </div>

    {saved.length ? <section className="closet__saved" aria-labelledby="closet-saved"><h2 id="closet-saved">{say(locale, 'Bộ đã lưu', 'Saved looks')}</h2><ul>{saved.map(entry => <li key={entry.id}>
      <button type="button" onClick={() => wear(tidyLook(entry.items))}><Figure layers={layersOf(tidyLook(entry.items), 'front')} label="" /><span>{entry.name}</span></button>
      <button type="button" className="closet__delete" onClick={() => remove(entry)} aria-label={say(locale, `Xóa ${entry.name}`, `Delete ${entry.name}`)}><span aria-hidden="true">×</span></button>
    </li>)}</ul></section> : null}
    <p className="closet__old"><Link to="/wardrobe/classic">{say(locale, 'Mở tủ đồ bản cũ và các outfit đã lưu ở đó', 'Open the earlier wardrobe and the outfits saved there')}</Link></p>
    {picking ? <OriginPicker chosen={origin} allLabel={say(locale, 'Mọi mùa', 'Every season')} onChoose={setOrigin} onClose={() => setPicking(false)} /> : null}
  </div>
}
