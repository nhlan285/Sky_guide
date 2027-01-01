import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { items, itemsBySpirit, originById, originsOfKind, spirits } from '../../data/live/catalog'
import type { LiveItem, LiveOrigin, LiveSpirit } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { CloseIcon, SearchIcon } from '../../shared/ui/Icons'
import { findItems } from '../stage/ItemBrowser'
import { ItemCard, SpiritFace } from '../stage/ItemCard'
import { Emblem } from '../stage/OriginPicker'
import { foldText, originLabel, say } from '../stage/words'

type SearchHit =
  | { kind: 'spirit'; spirit: LiveSpirit; origin: LiveOrigin | undefined; to: string }
  | { kind: 'origin'; origin: LiveOrigin; to: string }
  | { kind: 'item'; item: LiveItem; to: string }

const recentSeasons = originsOfKind('season').slice(0, 6)

export function QuickSearch({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (!el.open) el.showModal()
    input.current?.focus()
    return () => { if (el.open) el.close() }
  }, [])

  const trimmed = query.trim()
  const folded = foldText(trimmed)

  const { matchedSpirits, matchedOrigins, matchedItems } = useMemo(() => {
    if (!folded) return { matchedSpirits: [], matchedOrigins: recentSeasons, matchedItems: [] }
    const words = folded.split(/\s+/).filter(Boolean)
    const ms = spirits.filter(s => {
      const hay = foldText(`${s.name} ${originById.get(s.origin)?.name ?? ''}`)
      return words.every(w => hay.includes(w))
    }).slice(0, 4)
    const mo = originsOfKind('season').filter(o => {
      const hay = foldText(o.name)
      return words.every(w => hay.includes(w))
    }).slice(0, 4)
    const mi = findItems(items, trimmed).slice(0, 6)
    return { matchedSpirits: ms, matchedOrigins: mo, matchedItems: mi }
  }, [folded, trimmed])

  const flatHits: SearchHit[] = useMemo(() => [
    ...matchedSpirits.map(spirit => ({ kind: 'spirit' as const, spirit, origin: originById.get(spirit.origin), to: `/seasons/${spirit.origin}?spirit=${spirit.id}` })),
    ...matchedOrigins.map(origin => ({ kind: 'origin' as const, origin, to: `/seasons/${origin.id}` })),
    ...matchedItems.map(item => ({ kind: 'item' as const, item, to: item.legacy ? `/items/${item.legacy}` : `/items?q=${encodeURIComponent(item.name)}` })),
  ], [matchedSpirits, matchedOrigins, matchedItems])

  const safeActive = flatHits.length ? Math.min(active, flatHits.length - 1) : 0

  function openTarget(to: string) {
    onClose()
    navigate(to)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!flatHits.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((safeActive + 1) % flatHits.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((safeActive - 1 + flatHits.length) % flatHits.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      openTarget(flatHits[safeActive].to)
    }
  }

  const spiritOffset = 0
  const originOffset = matchedSpirits.length
  const itemOffset = matchedSpirits.length + matchedOrigins.length

  return (
    <dialog
      ref={dialog}
      className="seek-dialog"
      aria-label={say(locale, 'Tìm nhanh', 'Quick search')}
      onClose={event => { if (!event.currentTarget.open) onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="seek" onKeyDown={handleKeyDown}>
        <div className="seek__bar">
          <div className="field">
            <SearchIcon />
            <input
              ref={input}
              type="search"
              value={query}
              onChange={event => { setQuery(event.target.value); setActive(0) }}
              placeholder={say(locale, 'Tìm spirit, mùa hoặc món đồ…', 'Search spirits, seasons or items…')}
              aria-label={say(locale, 'Tìm spirit, mùa hoặc món đồ', 'Search spirits, seasons or items')}
            />
          </div>
          <button type="button" className="round round--plain" onClick={onClose} aria-label={say(locale, 'Đóng', 'Close')}>
            <CloseIcon />
          </button>
        </div>

        {matchedSpirits.length ? (
          <>
            <h3>Spirit</h3>
            <div className="seek__people">
              {matchedSpirits.map((spirit, idx) => {
                const origin = originById.get(spirit.origin)
                const itemCount = itemsBySpirit(spirit.id).length
                const isFirst = safeActive === spiritOffset + idx
                return (
                  <button
                    key={spirit.id}
                    type="button"
                    className={isFirst ? 'is-first' : undefined}
                    onMouseEnter={() => setActive(spiritOffset + idx)}
                    onClick={() => openTarget(`/seasons/${spirit.origin}?spirit=${spirit.id}`)}
                  >
                    <SpiritFace spirit={spirit} />
                    <span>
                      <strong>{spirit.name}</strong>
                      <small>
                        {origin?.name ?? ''}
                        {origin && itemCount ? ', ' : ''}
                        {itemCount ? say(locale, `${itemCount} món`, `${itemCount} items`) : ''}
                      </small>
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        ) : null}

        {matchedOrigins.length ? (
          <>
            <h3>{trimmed ? say(locale, 'Mùa', 'Seasons') : say(locale, 'Các mùa gần nhất', 'Recent seasons')}</h3>
            <div className="seek__origins">
              {matchedOrigins.map((origin, idx) => {
                const isFirst = safeActive === originOffset + idx
                return (
                  <button
                    key={origin.id}
                    type="button"
                    className={isFirst ? 'is-first' : undefined}
                    onMouseEnter={() => setActive(originOffset + idx)}
                    onClick={() => openTarget(`/seasons/${origin.id}`)}
                  >
                    <Emblem origin={origin} />
                    <span>{originLabel(origin)}</span>
                  </button>
                )
              })}
            </div>
          </>
        ) : null}

        {matchedItems.length ? (
          <>
            <h3>{say(locale, 'Món đồ', 'Items')}</h3>
            <div className="cards">
              {matchedItems.map((item, idx) => (
                <div key={item.id} onMouseEnter={() => setActive(itemOffset + idx)}>
                  <ItemCard
                    item={item}
                    chosen={safeActive === itemOffset + idx}
                    onOpen={() => openTarget(item.legacy ? `/items/${item.legacy}` : `/items?q=${encodeURIComponent(item.name)}`)}
                  />
                </div>
              ))}
            </div>
          </>
        ) : null}

        {trimmed && !flatHits.length ? (
          <div className="empty">
            <h3 className="panel-title">{say(locale, `Chưa thấy món nào tên “${trimmed}”`, `Nothing found for “${trimmed}”`)}</h3>
            <p>{say(locale, 'Thử tên ngắn hơn, hoặc chọn mùa rồi tìm bằng hình.', 'Try a shorter word, or pick a season and browse by sight.')}</p>
            <button type="button" className="button button--quiet" onClick={() => openTarget('/seasons')}>{say(locale, 'Chọn theo mùa', 'Browse by season')}</button>
          </div>
        ) : null}
      </div>
    </dialog>
  )
}
