import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { LiveItem, LiveSpirit } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { ItemCard, SpiritFace } from './ItemCard'
import { groupName, groupOf, groups, say } from './words'
import type { ItemGroup } from './words'

const step = 60

export function SpiritFaces({ spirits, chosen, onChoose }: { spirits: readonly LiveSpirit[]; chosen: string | null; onChoose: (id: string | null) => void }) {
  const { locale } = useLocale()
  return <ul className="tray-faces" aria-label={say(locale, 'Lọc theo spirit', 'Filter by spirit')}>{spirits.map(spirit => <li key={spirit.id}>
    <button type="button" aria-pressed={chosen === spirit.id} title={spirit.name} onClick={() => onChoose(chosen === spirit.id ? null : spirit.id)}><SpiritFace spirit={spirit} /><span className="visually-hidden">{spirit.name}</span></button>
  </li>)}</ul>
}

export function GroupChips({ items, chosen, onChoose, showCount = false }: { items: readonly LiveItem[]; chosen: ItemGroup | null; onChoose: (group: ItemGroup | null) => void; showCount?: boolean }) {
  const { locale } = useLocale(), present = useMemo(() => { const found = new Set(items.map(({ type }) => groupOf(type))); return groups.filter(group => found.has(group)) }, [items])
  if (present.length < 2) return null
  return <div className="tray-chips" role="group" aria-label={say(locale, 'Lọc theo loại', 'Filter by kind')}>
    <button type="button" aria-pressed={chosen === null} onClick={() => onChoose(null)}>{say(locale, 'Tất cả', 'All')}{showCount ? ` ${items.length.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}` : ''}</button>
    {present.map(group => <button key={group} type="button" aria-pressed={chosen === group} onClick={() => onChoose(chosen === group ? null : group)}>{groupName(group, locale)}</button>)}
  </div>
}

/** How far a list was opened, so coming back to it shows the same cards. */
const opened = new Map<string, number>()

/** Cards in the order given. Long lists grow while the reader scrolls. */
export function ItemGrid({ items, listKey, showSpirit, chosen, blocked, onOpen, empty }: { items: readonly LiveItem[]; listKey: string; showSpirit?: boolean; chosen?: (item: LiveItem) => boolean; blocked?: (item: LiveItem) => boolean; onOpen: (item: LiveItem) => void; empty?: ReactNode }) {
  const { locale } = useLocale(), [, redraw] = useState(0), more = useRef<HTMLButtonElement>(null), shown = opened.get(listKey) ?? step, left = items.length - shown
  const grow = () => { opened.set(listKey, shown + step); redraw(count => count + 1) }
  useEffect(() => {
    const button = more.current
    if (!button || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) grow() }, { rootMargin: '600px' })
    observer.observe(button)
    return () => observer.disconnect()
  })
  if (!items.length) return <div className="tray-empty">{empty ?? <p>{say(locale, 'Chưa có món nào ở đây.', 'Nothing here yet.')}</p>}</div>
  return <><ul className="tray-grid">{items.slice(0, shown).map(item => <li key={item.id}><ItemCard item={item} showSpirit={showSpirit} chosen={chosen?.(item)} blocked={blocked?.(item)} onOpen={onOpen} /></li>)}</ul>
    {left > 0 ? <button ref={more} type="button" className="button button--quiet tray-more" onClick={grow}>{say(locale, `Xem thêm ${Math.min(step, left)} món`, `Show ${Math.min(step, left)} more`)}</button> : null}</>
}
