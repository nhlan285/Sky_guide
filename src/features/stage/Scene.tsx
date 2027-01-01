import { memo, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { originsOfKind } from '../../data/live/catalog'
import type { LiveOrigin } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { Emblem } from './OriginPicker'
import { onArc, skyOf } from './skies'
import { useScreen } from './useScreen'
import { originLabel, say } from './words'

/** The same scattered stars on every visit. */
const stars = (() => {
  let seed = 7
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647
  return Array.from({ length: 130 }, () => ({ x: next() * 1440, y: next() * 420, size: .5 + next() * 1.3, light: .2 + next() * .6 }))
})()
const Stars = memo(function Stars() {
  return <svg className="scene__stars" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">{stars.map(({ x, y, size, light }, index) => <circle key={index} cx={x.toFixed(1)} cy={y.toFixed(1)} r={size.toFixed(2)} fill="#fff" opacity={light.toFixed(2)} />)}</svg>
})

export function Scene({ origin, children, className = '' }: { origin: LiveOrigin; children: ReactNode; className?: string }) {
  const [top, middle, low, glow, ground] = skyOf(origin)
  return <div className={`scene ${className}`} style={{ '--sky-top': top, '--sky-middle': middle, '--sky-low': low, '--sky-glow': glow, '--sky-ground': ground } as CSSProperties}>
    <Stars />
    <div className="scene__moon" aria-hidden="true" /><div className="scene__mist" aria-hidden="true" /><div className="scene__ground" aria-hidden="true" />
    {children}
  </div>
}

const reaches = { phone: 2, tablet: 3, desktop: 5 }
const curve = Array.from({ length: 61 }, (_, index) => { const { x, y } = onArc((index - 30) / 30 * 1.06, .75); return `${index ? 'L' : 'M'}${x.toFixed(2)} ${(y * 100).toFixed(2)}` }).join('')

/** Emblems crossing the sky like a moon; the one on show stands at the top. Swipe, or use the arrow keys. */
export function Arc({ origin, linkTo, onGo }: { origin: LiveOrigin; linkTo: (origin: LiveOrigin) => string; onGo: (origin: LiveOrigin) => void }) {
  const { locale } = useLocale(), reach = reaches[useScreen()], row = originsOfKind(origin.kind), at = row.findIndex(({ id }) => id === origin.id), touch = useRef<{ x: number; y: number } | null>(null)
  const go = (step: number) => { const next = row[at + step]; if (next) onGo(next) }
  return <nav className="arc" aria-label={say(locale, 'Các mùa trên vòm trời', 'Seasons across the sky')}
    onKeyDown={event => { if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1) } else if (event.key === 'ArrowRight') { event.preventDefault(); go(1) } }}
    onTouchStart={event => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY } }}
    onTouchEnd={event => {
      const from = touch.current, { clientX, clientY } = event.changedTouches[0]
      touch.current = null
      if (from && Math.abs(clientX - from.x) > 44 && Math.abs(clientX - from.x) > Math.abs(clientY - from.y) * 1.5) go(clientX < from.x ? 1 : -1)
    }}>
    <svg className="arc__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d={curve} /></svg>
    <ul>{row.map((entry, index) => {
      const step = index - at
      if (Math.abs(step) > reach + 1) return null
      const { x, y } = onArc(step, reach), hidden = Math.abs(step) > reach
      return <li key={entry.id} className={step ? hidden ? 'is-hidden' : undefined : 'is-current'} style={{ '--x': `${x}%`, '--y': y, '--far': Math.abs(step) } as CSSProperties}>
        <Link to={linkTo(entry)} replace aria-current={step ? undefined : 'page'} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined} aria-label={entry.name}><Emblem origin={entry} eager /><span aria-hidden="true">{originLabel(entry)}</span></Link>
      </li>
    })}</ul>
    <button type="button" className="arc__step arc__step--back" disabled={at <= 0} onClick={() => go(-1)} aria-label={say(locale, 'Mới hơn', 'Newer')}><span aria-hidden="true">‹</span></button>
    <button type="button" className="arc__step arc__step--on" disabled={at >= row.length - 1} onClick={() => go(1)} aria-label={say(locale, 'Cũ hơn', 'Older')}><span aria-hidden="true">›</span></button>
  </nav>
}
