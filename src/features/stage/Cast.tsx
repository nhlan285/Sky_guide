import { memo, useEffect, useRef } from 'react'
import { pictureUrl } from '../../data/live/catalog'
import type { LiveSpirit } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { isWholeSpiritPicture } from './ItemCard'
import { say } from './words'

const shadow = <svg className="cast__shape" viewBox="0 0 90 200" aria-hidden="true" focusable="false"><path d="M45 6c12 0 20 9 20 21 0 9-4 16-10 20 16 6 26 30 30 76H62l6 71H22l6-71H5c4-46 14-70 30-76-6-4-10-11-10-20C25 15 33 6 45 6Z" /></svg>

const moteSeeds = (() => {
  let state = 918273
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  return Array.from({ length: 28 }, () => ({
    x: 6 + next() * 88,
    y: 12 + next() * 76,
    r: 1 + next() * 2,
    o: 0.25 + next() * 0.55,
  }))
})()

const StageMotes = memo(function StageMotes() {
  return (
    <svg className="motes" viewBox="0 0 1000 320" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {moteSeeds.map((mote, index) => (
        <circle key={index} cx={(mote.x * 10).toFixed(1)} cy={(mote.y * 3.2).toFixed(1)} r={mote.r.toFixed(1)} fill="#ffe9c6" opacity={mote.o.toFixed(2)} />
      ))}
    </svg>
  )
})

/** The spirits of a season on the horizon. The chosen one steps into the light; on a phone the row is swiped. */
export function Cast({ spirits, chosen, onChoose }: { spirits: readonly LiveSpirit[]; chosen: string | null; onChoose: (id: string) => void }) {
  const { locale } = useLocale(), list = useRef<HTMLUListElement>(null), settle = useRef(0), moving = useRef(false)
  useEffect(() => {
    const row = list.current, item = row?.querySelector<HTMLElement>('[data-chosen]')
    if (!row || !item || row.scrollWidth <= row.clientWidth + 2) return
    const left = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2
    if (Math.abs(row.scrollLeft - left) < 4) return
    moving.current = true
    row.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [chosen, spirits])
  useEffect(() => () => clearTimeout(settle.current), [])
  // A swipe ends with one spirit in the middle: that one becomes the chosen one.
  const scrolled = () => {
    clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const row = list.current
      if (moving.current) { moving.current = false; return }
      if (!row || row.scrollWidth <= row.clientWidth + 2 || !matchMedia('(pointer: coarse)').matches) return
      const middle = row.scrollLeft + row.clientWidth / 2
      const nearest = [...row.children].reduce<HTMLElement | null>((best, child) => { const item = child as HTMLElement, far = (one: HTMLElement) => Math.abs(one.offsetLeft + one.offsetWidth / 2 - middle); return !best || far(item) < far(best) ? item : best }, null)
      if (nearest?.dataset.spirit && nearest.dataset.spirit !== chosen) onChoose(nearest.dataset.spirit)
    }, 140)
  }
  return (
    <>
      <StageMotes />
      <ul ref={list} className={`cast${spirits.length > 8 ? ' cast--long' : ''}`} aria-label={say(locale, 'Spirit của mùa', 'Spirits of the season')} onScroll={scrolled}>
        {spirits.map(spirit => {
          const whole = isWholeSpiritPicture(spirit)
          return (
            <li key={spirit.id} data-spirit={spirit.id} data-chosen={spirit.id === chosen || undefined}>
              <button type="button" aria-pressed={spirit.id === chosen} onClick={() => onChoose(spirit.id)}>
                {spirit.picture ? (
                  <FittedPicture
                    className={`cast__figure${whole ? ' cast__figure--whole' : ''}`}
                    src={pictureUrl(spirit.picture, 'cards')}
                    box={whole ? undefined : spirit.box}
                    eager
                    fallback={shadow}
                  />
                ) : shadow}
                <span className="cast__name">{spirit.name}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
