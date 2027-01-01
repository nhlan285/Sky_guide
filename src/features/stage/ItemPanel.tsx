import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { originById, spiritById } from '../../data/live/catalog'
import type { LiveItem } from '../../data/live/catalog'
import { canWear } from '../../data/live/wear'
import { useLocale } from '../../shared/i18n/useLocale'
import { ItemPicture } from './ItemCard'
import { priceMoment, priceText, say, typeName } from './words'

/** Everything about one item without leaving the page. */
export function ItemPanel({ item, onClose }: { item: LiveItem; onClose: () => void }) {
  const { locale } = useLocale(), { pathname, search } = useLocation(), dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const spirit = item.spirit ? spiritById.get(item.spirit) : undefined, origin = originById.get(item.origin)
  const prices = (item.prices ?? []).map(price => ({ moment: priceMoment(price, locale), text: priceText(price, locale) || (item.pass ? 'Season Pass' : say(locale, 'Mở theo cây của spirit', 'Unlocks on the spirit tree')) }))
  const notes = [item.ultimate && say(locale, 'Quà cuối mùa', 'Season finale gift'), item.pass && say(locale, 'Cần Season Pass trong mùa', 'Needs a Season Pass during the season'), item.levels && item.levels > 1 && say(locale, `Có ${item.levels} cấp`, `Has ${item.levels} levels`), item.dye && say(locale, 'Nhuộm màu được', 'Can be dyed')].filter(note => typeof note === 'string')
  return <dialog ref={dialog} className="item-panel" aria-labelledby="item-panel-name" onClose={event => { if (!event.currentTarget.open) onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="item-panel__body">
      <button type="button" className="item-panel__close" onClick={onClose} aria-label={say(locale, 'Đóng', 'Close')}><span aria-hidden="true">×</span></button>
      <div className="item-panel__picture"><ItemPicture item={item} size="cards" alt={item.name} /></div>
      <div className="item-panel__facts">
        <div className="item-panel__title">{item.icon && item.picture ? <ItemPicture item={item} icon /> : null}<div><h2 id="item-panel-name">{item.name}</h2><p>{typeName(item, locale)}</p></div></div>
        <p>{spirit ? <><Link to={`/seasons/${item.origin}?spirit=${spirit.id}`} onClick={onClose}>{spirit.name}</Link>, </> : null}{origin ? <Link to={`/seasons/${origin.id}?view=all`} onClick={onClose}>{origin.name}</Link> : null}</p>
        {prices.length ? <dl className="item-panel__prices">{prices.map(({ moment, text }, index) => <div key={index}><dt>{moment}</dt><dd>{text}</dd></div>)}</dl> : <p>{say(locale, 'Nguồn chưa ghi giá.', 'The source lists no price.')}</p>}
        {notes.length ? <ul className="item-panel__notes">{notes.map(note => <li key={note}>{note}</li>)}</ul> : null}
        <div className="item-panel__actions">
          {canWear(item) ? <Link className="button" to={`/wardrobe?item=${item.id}`}>{say(locale, 'Mặc thử', 'Try it on')}</Link> : null}
          {item.instrument ? <Link className="button" to={`/music?instrument=${item.id}`}>{say(locale, 'Chơi thử', 'Play it')}</Link> : null}
          {item.legacy ? <Link className="button button--quiet" to={`/items/${item.legacy}${pathname === '/items' ? search : ''}`}>{say(locale, 'Xem trang chi tiết', 'Open the full page')}</Link>
            : item.wiki ? <a className="button button--quiet" href={item.wiki} rel="noreferrer">{say(locale, 'Xem trên Sky Wiki', 'Open on Sky Wiki')}</a> : null}
        </div>
      </div>
    </div>
  </dialog>
}
