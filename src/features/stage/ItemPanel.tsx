import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { itemsBySpirit, originById, spiritById } from '../../data/live/catalog'
import type { LiveItem } from '../../data/live/catalog'
import { canWear } from '../../data/live/wear'
import { useLocale } from '../../shared/i18n/useLocale'
import { SHOW_MUSIC, SHOW_WARDROBE } from '../../shared/config/experimental'
import { CandleIcon, CloseIcon } from '../../shared/ui/Icons'
import { ItemCard, ItemPicture, SpiritFace } from './ItemCard'
import { skyVars } from './skies'
import { priceMoment, priceText, say, typeName } from './words'

/** Everything about one item without leaving the page, seen in the sky of its own season. */
export function ItemPanel({ item: initialItem, onClose }: { item: LiveItem; onClose: () => void }) {
  const [item, setItem] = useState(initialItem)
  const { locale } = useLocale(), { pathname, search } = useLocation(), dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { setItem(initialItem) }, [initialItem])
  useEffect(() => {
    const element = dialog.current!
    if (!element.open) element.showModal()
    return () => { if (element.open) element.close() }
  }, [])
  const spirit = item.spirit ? spiritById.get(item.spirit) : undefined, origin = originById.get(item.origin)
  const siblings = spirit ? itemsBySpirit(spirit.id).filter(other => other.id !== item.id).slice(0, 5) : []
  const prices = (item.prices ?? []).map(price => {
    const label = priceText(price, locale) || (item.pass ? 'Season Pass' : say(locale, 'Mở theo cây của spirit', 'Unlocks on the spirit tree'))
    return { moment: priceMoment(price, locale), text: label, hasCandle: /\b(nến|candles?)\b/i.test(label) }
  })
  const notes = [
    item.ultimate && say(locale, 'Quà cuối mùa', 'Season finale gift'),
    item.pass && say(locale, 'Cần Season Pass trong mùa', 'Needs a Season Pass during the season'),
    item.levels && item.levels > 1 && say(locale, `Có ${item.levels} cấp`, `Has ${item.levels} levels`),
    item.dye && say(locale, 'Nhuộm màu được', 'Can be dyed'),
  ].filter((note): note is string => typeof note === 'string')

  const wearable = SHOW_WARDROBE && canWear(item)
  const playable = SHOW_MUSIC && Boolean(item.instrument)
  const hasPrimary = wearable || playable

  return (
    <dialog
      ref={dialog}
      className="item-panel"
      aria-labelledby="item-panel-name"
      onClose={event => { if (!event.currentTarget.open) onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="item-panel__body">
        <button type="button" className="round round--plain item-panel__close" onClick={onClose} aria-label={say(locale, 'Đóng', 'Close')}>
          <CloseIcon />
        </button>

        <div className="scene item-panel__picture" style={skyVars({ id: item.origin }) as CSSProperties}>
          <Sky drift={false} towers={false} mist={false} />
          <ItemPicture item={item} size="detail" alt={item.name} />
        </div>

        <div className="item-panel__facts">
          <div className="item-panel__title">
            <div>
              <h2 id="item-panel-name">{item.name}</h2>
              <p>{typeName(item, locale)}</p>
            </div>
          </div>

          {spirit ? (
            <Link className="from" to={`/seasons/${item.origin}?spirit=${spirit.id}`} onClick={onClose}>
              <SpiritFace spirit={spirit} />
              <span>
                <strong>{spirit.name}</strong>
                <span>{origin ? `${origin.name}${origin.date ? `, ${origin.date.slice(0, 4)}` : ''}` : ''}</span>
              </span>
            </Link>
          ) : origin ? (
            <p className="from-origin">
              <Link className="link" to={`/seasons/${origin.id}?view=all`} onClick={onClose}>{origin.name}</Link>
            </p>
          ) : null}

          {prices.length ? (
            <dl className="item-panel__prices">
              {prices.map(({ moment, text, hasCandle }, index) => (
                <div key={index}>
                  <dt>{moment}</dt>
                  <dd>{hasCandle ? <CandleIcon /> : null}{text}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="item-panel__unpriced">{say(locale, 'Nguồn chưa ghi giá.', 'The source lists no price.')}</p>
          )}

          {notes.length ? (
            <ul className="item-panel__notes">
              {notes.map(note => <li key={note}>{note}</li>)}
            </ul>
          ) : null}

          {siblings.length ? (
            <div className="also">
              <h3>{say(locale, 'Món khác của spirit này', 'More from this spirit')}</h3>
              <div className="cards">
                {siblings.map(other => <ItemCard key={other.id} item={other} onOpen={setItem} />)}
              </div>
            </div>
          ) : null}

          <div className="item-panel__actions">
            {wearable ? <Link className="button button--glow" to={`/wardrobe?item=${item.id}`} onClick={onClose}>{say(locale, 'Mặc thử', 'Try it on')}</Link> : null}
            {playable ? <Link className={`button${wearable ? '' : ' button--glow'}`} to={`/music?instrument=${item.id}`} onClick={onClose}>{say(locale, 'Chơi thử', 'Play it')}</Link> : null}
            {item.legacy ? (
              <Link className={`button${hasPrimary ? ' button--quiet' : ' button--glow'}`} to={`/items/${item.legacy}${pathname === '/items' ? search : ''}`} onClick={onClose}>
                {say(locale, 'Xem trong cây', 'See details & tree')}
              </Link>
            ) : item.wiki ? (
              <a className={`button${hasPrimary ? ' button--quiet' : ' button--glow'}`} href={item.wiki} target="_blank" rel="noopener noreferrer">
                {say(locale, 'Xem trên Sky Wiki', 'Open on Sky Wiki')}
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </dialog>
  )
}
