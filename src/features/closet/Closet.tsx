import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import type { Category } from '../../data/itemLookup/model'
import { itemById, itemByLegacy, originById } from '../../data/live/catalog'
import type { LiveItem } from '../../data/live/catalog'
import { wornById } from '../../data/live/wear'
import { useLocale } from '../../shared/i18n/useLocale'
import { BookmarkIcon, CloseIcon, DiceIcon, DownloadIcon, FlipIcon, SearchIcon, ShareIcon, UndoIcon } from '../../shared/ui/Icons'
import { CategoryGlyph } from '../items/CategoryGlyph'
import { ItemPicture } from '../stage/ItemCard'
import { findItems } from '../stage/ItemBrowser'
import { ItemGrid } from '../stage/ItemTray'
import { OriginPicker } from '../stage/OriginPicker'
import { skyOf, skyVars } from '../stage/skies'
import { priceText, say } from '../stage/words'
import { drawFigure, Figure } from './Figure'
import { besideFigure, createClosetStorage, inPart, itemsForPart, layersOf, lookFromText, lookUrl, maxName, maxSaved, partOf, parts, randomLook, shoesHidden, tidyLook, toggle, totalOf } from './look'
import type { Look, Part, SavedLook, Side } from './look'
import { partName, partShortName } from './words'

/** Shown on the first visit, so the page opens with a dressed figure. */
const starter: Look = tidyLook([2304, 176, 1780])
const askedItem = (value: string | null): LiveItem | undefined => value ? itemByLegacy.get(value) ?? (/^\d{1,6}$/.test(value) ? itemById.get(Number(value)) : undefined) : undefined
const sameLook = (a: Look, b: Look) => a.length === b.length && a.every((id, index) => id === b[index])

const partCategory: Record<Part, Category> = {
  outfit: 'outfit',
  shoes: 'shoes',
  cape: 'cape',
  hair: 'hair',
  mask: 'mask',
  face: 'face-accessory',
  neck: 'neck-accessory',
  hairpin: 'head-accessory',
  head: 'head-accessory',
  held: 'prop',
}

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
  const [past, setPast] = useState<Look[]>([]), [side, setSide] = useState<Side>('front'), [part, setPart] = useState<Part>(() => { const asked = askedItem(params.get('item')); return asked && partOf(asked) || 'cape' })
  const [query, setQuery] = useState(''), [origin, setOrigin] = useState<string | null>(null), [picking, setPicking] = useState(false), [note, setNote] = useState(''), [missing, setMissing] = useState(0), [name, setName] = useState(''), [naming, setNaming] = useState(false)
  const [unknown] = useState(() => params.has('item') && !askedItem(params.get('item')) || params.has('look') && !lookFromText(params.get('look')).length)
  const tabs = useRef<HTMLDivElement>(null), nameInput = useRef<HTMLInputElement>(null), noteMissing = useCallback((count: number) => setMissing(count), [])

  // The address is a way in, not the place where the look lives.
  useEffect(() => { if (params.has('look') || params.has('item')) setParams(new URLSearchParams(), { replace: true, preventScrollReset: true }) }, [params, setParams])
  useEffect(() => {
    const row = tabs.current, tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [part])
  useEffect(() => { if (naming) nameInput.current?.focus() }, [naming])

  const wear = (next: Look) => {
    if (sameLook(next, look)) return
    setPast(before => [...before.slice(-29), look]); setLook(next); setNote('')
    setStored(storage.write({ ...storage.read().value, draft: [...next] }))
  }
  const undo = () => { const last = past.at(-1); if (!last) return; setPast(past.slice(0, -1)); setLook(last); setStored(storage.write({ ...storage.read().value, draft: [...last] })) }

  const frontLayers = useMemo(() => layersOf(look, 'front'), [look])
  const backLayers = useMemo(() => layersOf(look, 'back'), [look])
  const total = useMemo(() => totalOf(look), [look])
  const beside = besideFigure(look)
  const worn = look.map(id => itemById.get(id)!)
  const skyOriginId = (inPart(look, 'cape') ?? inPart(look, 'outfit'))?.origin ?? 'season-enchantment'
  const sky = skyOf({ id: skyOriginId })
  const skyStyle = useMemo(() => skyVars({ id: skyOriginId }) as CSSProperties, [skyOriginId])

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
    setStored(next); setName(''); setNaming(false)
    setNote(next.issue ? say(locale, 'Trình duyệt không cho lưu. Hãy chép liên kết để giữ bộ này.', 'The browser refused to save. Copy the link to keep this look.') : say(locale, `Đã lưu “${title}”.`, `Saved “${title}”.`))
  }
  const remove = (entry: SavedLook) => { const current = storage.read().value; setStored(storage.write({ ...current, saved: current.saved.filter(({ id }) => id !== entry.id) })); setNote(say(locale, `Đã xóa “${entry.name}”.`, `Deleted “${entry.name}”.`)) }
  const share = async () => {
    const url = lookUrl(look, window.location.origin)
    try { await navigator.clipboard.writeText(url); setNote(say(locale, 'Đã chép liên kết bộ này.', 'Link to this look copied.')) }
    catch { setNote(`${say(locale, 'Chép liên kết này:', 'Copy this link:')} ${url}`) }
  }
  const download = async () => {
    try {
      const url = URL.createObjectURL(await drawFigure(side === 'back' ? backLayers : frontLayers, sky)), link = document.createElement('a')
      link.href = url; link.download = 'sky-guide-look.png'; link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setNote(say(locale, 'Đã tạo ảnh bộ này.', 'Picture of this look created.'))
    } catch { setNote(say(locale, 'Chưa tạo được ảnh. Kiểm tra mạng rồi thử lại.', 'The picture could not be made. Check your connection and try again.')) }
  }

  const prices = [...total.costs.map(([currency, amount]) => priceText({ at: 'always', costs: { [currency]: amount } }, locale)), ...total.usd ? [priceText({ at: 'shop', usd: total.usd }, locale)] : []]
  const wornNames = worn.map(({ name: title }) => title).join(', ')
  const statusText = note || (unknown ? say(locale, 'Liên kết này nhắc tới món không còn trong danh mục.', 'This link names something the catalogue does not have.') : '') || (stored.issue ? say(locale, 'Trình duyệt đang không cho lưu trên máy này. Bộ đồ vẫn dùng được trong phiên này.', 'This browser is not saving to the device. The look still works for this visit.') : '')
  const hintText = missing
    ? say(locale, `${missing} ảnh chưa tải được.`, `${missing} pictures could not be loaded.`)
    : shoesHidden(look)
      ? say(locale, 'Trang phục này che mất giày.', 'This outfit hides the shoes.')
      : ''

  return (
    <div className="closet-page">
      <section className="scene closet" aria-label={say(locale, 'Phòng thử đồ', 'Fitting room')} style={skyStyle}>
        <Sky />

        <div className="closet__head">
          <h1 id="page-title" className="title" tabIndex={-1}>{say(locale, 'Tủ đồ', 'Wardrobe')}</h1>
          <p>{say(locale, 'Ghép từ ảnh thật của từng món.', 'Put together from real pictures of each item.')}</p>
        </div>

        <div className="tools" role="group" aria-label={say(locale, 'Công cụ thử đồ', 'Wardrobe tools')}>
          <button type="button" className="round" onClick={undo} disabled={!past.length} title={say(locale, 'Hoàn tác', 'Undo')} aria-label={say(locale, 'Hoàn tác', 'Undo')}>
            <UndoIcon />
          </button>
          <button type="button" className="round" onClick={() => wear(randomLook())} title={say(locale, 'Phối ngẫu nhiên', 'Surprise me')} aria-label={say(locale, 'Phối ngẫu nhiên', 'Surprise me')}>
            <DiceIcon />
          </button>
          <button type="button" className="round" onClick={() => wear([])} disabled={!look.length} title={say(locale, 'Cởi hết', 'Take all off')} aria-label={say(locale, 'Cởi hết', 'Take all off')}>
            <CloseIcon />
          </button>
          <button
            type="button"
            className="round tools__flip"
            onClick={() => setSide(prev => prev === 'front' ? 'back' : 'front')}
            title={side === 'front' ? say(locale, 'Xem mặt sau', 'Show back') : say(locale, 'Xem mặt trước', 'Show front')}
            aria-label={side === 'front' ? say(locale, 'Xem mặt sau', 'Show back') : say(locale, 'Xem mặt trước', 'Show front')}
            aria-pressed={side === 'back'}
          >
            <FlipIcon />
          </button>
        </div>

        <div className={`pair${side === 'back' ? ' pair--back' : ''}`}>
          <figure className="pair__front">
            <Figure
              layers={frontLayers}
              onMissing={noteMissing}
              label={`${say(locale, 'Nhân vật nhìn từ trước, đang mặc', 'Figure from the front, wearing')}: ${wornNames || say(locale, 'đồ cơ bản', 'base clothes')}`}
            />
            <figcaption>{say(locale, 'Mặt trước', 'Front')}</figcaption>
          </figure>
          <figure className="pair__back">
            <Figure
              layers={backLayers}
              label={`${say(locale, 'Nhân vật nhìn từ sau, đang mặc', 'Figure from behind, wearing')}: ${wornNames || say(locale, 'đồ cơ bản', 'base clothes')}`}
            />
            <figcaption>{say(locale, 'Mặt sau', 'Back')}</figcaption>
          </figure>
        </div>

        {beside.length ? (
          <ul className="closet__beside" aria-label={say(locale, 'Đồ đi kèm', 'Items carried alongside')}>
            {beside.map(item => (
              <li key={item.id}>
                <ItemPicture item={item} />
                <span>{item.name}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {hintText ? <p className="closet__hint" role="status">{hintText}</p> : null}

        <div className="worn" role="group" aria-label={say(locale, 'Món đang mặc', 'Currently worn')}>
          {parts.map(entry => {
            const item = inPart(look, entry)
            return item ? (
              <button
                key={entry}
                type="button"
                className="slot slot--on"
                title={say(locale, `Cởi ${item.name}`, `Take off ${item.name}`)}
                aria-label={say(locale, `Cởi ${item.name}`, `Take off ${item.name}`)}
                onClick={() => wear(look.filter(id => id !== item.id))}
              >
                <ItemPicture item={item} />
              </button>
            ) : (
              <button
                key={entry}
                type="button"
                className="slot"
                title={say(locale, `Chọn ${partName(entry, locale)}`, `Pick ${partName(entry, locale)}`)}
                aria-label={say(locale, `Chọn ${partName(entry, locale)}`, `Pick ${partName(entry, locale)}`)}
                onClick={() => { setPart(entry); setQuery('') }}
              >
                <CategoryGlyph category={partCategory[entry]} />
              </button>
            )
          })}
          {prices.length || total.unpriced ? (
            <div className="cost">
              <strong>{prices.length ? prices.join(' + ') : say(locale, `${total.unpriced} món`, `${total.unpriced} items`)}</strong>
              <span>{say(locale, 'cả bộ, theo giá gần nhất', 'full look, latest known price')}</span>
            </div>
          ) : null}
        </div>

        <section className="rack" aria-label={say(locale, 'Chọn đồ', 'Pick clothes')}>
          <div ref={tabs} className="parts" role="group" aria-label={say(locale, 'Vị trí mặc', 'Where it is worn')}>
            {parts.map(entry => (
              <button
                key={entry}
                type="button"
                aria-pressed={part === entry}
                onClick={() => { setPart(entry); setQuery('') }}
              >
                <CategoryGlyph category={partCategory[entry]} />
                <span>{partShortName(entry, locale)}</span>
                {inPart(look, entry) ? <span className="visually-hidden">{say(locale, ' (đang mặc)', ' (worn)')}</span> : null}
              </button>
            ))}
          </div>

          <div className="rack__find">
            <label className="field">
              <SearchIcon />
              <input
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder={say(locale, 'Tìm tên, spirit, mùa', 'Search name, spirit, season')}
                aria-label={say(locale, 'Tìm trong tủ đồ', 'Search the wardrobe')}
              />
            </label>
            <button type="button" className="button button--quiet" aria-pressed={Boolean(place)} onClick={() => setPicking(true)}>
              {place?.name ?? say(locale, 'Mọi mùa', 'Every season')}
            </button>
          </div>

          <div key={`${part} ${origin}`} className="rack__list">
            <ItemGrid
              items={choices}
              listKey={`closet ${part} ${origin} ${query ? 'q' : ''}`}
              chosen={item => look.includes(item.id)}
              onOpen={item => wear(toggle(look, item))}
              empty={
                <div className="empty">
                  <p>{say(locale, 'Không có món nào khớp.', 'Nothing matches.')}</p>
                  <button type="button" className="button button--quiet" onClick={() => { setQuery(''); setOrigin(null) }}>
                    {say(locale, 'Bỏ bộ lọc', 'Clear filters')}
                  </button>
                </div>
              }
            />
          </div>

          {naming ? (
            <form className="rack__name" onSubmit={event => { event.preventDefault(); save() }}>
              <input
                ref={nameInput}
                value={name}
                maxLength={maxName}
                onChange={event => setName(event.target.value)}
                placeholder={say(locale, 'Đặt tên cho bộ này…', 'Name this look…')}
                aria-label={say(locale, 'Tên bộ', 'Look name')}
              />
              <button type="submit" className="button button--glow" disabled={!look.length}>{say(locale, 'Lưu', 'Save')}</button>
              <button type="button" className="button button--quiet" onClick={() => setNaming(false)}>{say(locale, 'Hủy', 'Cancel')}</button>
            </form>
          ) : null}

          {statusText ? <p className="closet__note" role="status">{statusText}</p> : null}

          <div className="rack__do">
            <button type="button" className="button button--glow" onClick={() => naming ? save() : setNaming(true)} disabled={!look.length}>
              <BookmarkIcon />
              {say(locale, 'Lưu bộ này', 'Save this look')}
            </button>
            <button type="button" className="button button--quiet" onClick={() => void share()} disabled={!look.length}>
              <ShareIcon />
              {say(locale, 'Chép liên kết', 'Copy link')}
            </button>
            <button type="button" className="button button--quiet" onClick={() => void download()}>
              <DownloadIcon />
              {say(locale, 'Tải ảnh', 'Download picture')}
            </button>
          </div>
        </section>
      </section>

      <div className="ground ground--closet">
        <section className="closet__details" aria-label={say(locale, 'Chi tiết bộ đang mặc', 'Details of this look')}>
          <div className="closet__meta-head">
            <h2 className="panel-title">{say(locale, 'Món đang mặc', 'Currently wearing')}</h2>
            <p className="closet__disclaimer">
              {inPart(look, 'cape')
                ? say(locale, 'Lưng áo choàng là ảnh thật. Tóc và mũ phía sau là phỏng đoán.', 'The back of the cape is real. Hair and hats from behind are a guess.')
                : say(locale, 'Chọn áo choàng để xem mặt lưng thật. Trang phục phía sau là phỏng đoán.', 'Pick a cape to see a real back. The outfit from behind is a guess.')}
              {total.unpriced ? ` ${say(locale, `${total.unpriced} món mở theo cây hoặc chưa rõ giá.`, `${total.unpriced} unlocked on a tree or without a known price.`)}` : ''}
            </p>
          </div>
          {worn.length ? (
            <ul className="closet__worn-links">
              {worn.map(item => (
                <li key={item.id}>
                  <ItemPicture item={item} icon />
                  <Link to={item.legacy ? `/items/${item.legacy}` : `/items?q=${encodeURIComponent(item.name)}`}>{item.name}</Link>
                  <button type="button" onClick={() => wear(look.filter(id => id !== item.id))} aria-label={say(locale, `Cởi ${item.name}`, `Take off ${item.name}`)}>
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="closet__empty-worn">{say(locale, 'Chưa mặc gì. Chọn một món ở tủ đồ phía trên.', 'Nothing yet. Pick an item in the wardrobe above.')}</p>
          )}
        </section>

        {saved.length ? (
          <section className="closet__saved" aria-labelledby="closet-saved">
            <h2 id="closet-saved" className="panel-title">{say(locale, 'Bộ đã lưu', 'Saved looks')}</h2>
            <ul>
              {saved.map(entry => (
                <li key={entry.id}>
                  <button type="button" onClick={() => wear(tidyLook(entry.items))}>
                    <Figure layers={layersOf(tidyLook(entry.items), 'front')} label="" />
                    <span>{entry.name}</span>
                  </button>
                  <button type="button" className="closet__delete" onClick={() => remove(entry)} aria-label={say(locale, `Xóa ${entry.name}`, `Delete ${entry.name}`)}>
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="closet__old">
          <Link to="/wardrobe/classic">{say(locale, 'Mở tủ đồ bản cũ và các outfit đã lưu ở đó', 'Open the earlier wardrobe and the outfits saved there')}</Link>
        </p>
      </div>

      {picking ? <OriginPicker chosen={origin} allLabel={say(locale, 'Mọi mùa', 'Every season')} onChoose={setOrigin} onClose={() => setPicking(false)} /> : null}
    </div>
  )
}
