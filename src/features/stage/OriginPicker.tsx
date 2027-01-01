import { useEffect, useRef } from 'react'
import { itemsByOrigin, originsOfKind, pictureUrl } from '../../data/live/catalog'
import type { LiveOrigin, OriginKind } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { kindName, originLabel, say } from './words'

/** The emblem of a season or realm. Events and shops have none, so their first letter stands in. */
export function Emblem({ origin, eager = false }: { origin: LiveOrigin; eager?: boolean }) {
  return origin.icon ? <img className="emblem" src={pictureUrl(origin.icon, 'thumbnails')} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />
    : <span className="emblem emblem--letter" aria-hidden="true">{originLabel(origin).slice(0, 1).toUpperCase()}</span>
}

const kinds: readonly OriginKind[] = ['season', 'realm', 'event', 'shop']
/** Every season, realm, event and shop on one sheet. */
export function OriginPicker({ chosen, allLabel, onChoose, onClose }: { chosen: string | null; allLabel?: string; onChoose: (id: string | null) => void; onClose: () => void }) {
  const { locale } = useLocale(), dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' })
    return () => element.close()
  }, [])
  const choose = (id: string | null) => { onChoose(id); onClose() }
  return <dialog ref={dialog} className="origin-picker" aria-labelledby="origin-picker-title" onClose={event => { if (!event.currentTarget.open) onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="origin-picker__body">
      <div className="origin-picker__head"><h2 id="origin-picker-title">{say(locale, 'Chọn mùa hoặc nơi', 'Pick a season or place')}</h2>
        <button type="button" className="button button--quiet" onClick={onClose}>{say(locale, 'Đóng', 'Close')}</button></div>
      {allLabel ? <button type="button" className="origin-picker__all" aria-current={chosen === null || undefined} onClick={() => choose(null)}>{allLabel}</button> : null}
      {kinds.map(kind => <section key={kind}><h3>{kindName(kind, locale, true)}</h3>
        <ul>{originsOfKind(kind).map(origin => <li key={origin.id}><button type="button" aria-current={chosen === origin.id || undefined} onClick={() => choose(origin.id)}>
          <Emblem origin={origin} /><span>{originLabel(origin)}</span><small>{origin.date && kind === 'season' ? origin.date.slice(0, 4) : say(locale, `${itemsByOrigin(origin.id).length} món`, `${itemsByOrigin(origin.id).length} items`)}</small>
        </button></li>)}</ul></section>)}
    </div>
  </dialog>
}
