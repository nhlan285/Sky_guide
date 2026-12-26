import { visitPath } from '../../data/schedule/travelingSpirits'
import type { VisitStop } from '../../data/schedule/travelingSpirits'
import { useLocale } from '../../shared/i18n/useLocale'
import { choose, entryName, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { skyDates } from '../almanac/time'
import { SpiritLinks } from './SpiritLinks'

const stateCopy: Record<VisitStop['state'], Pair> = { past: ['Đã ghé', 'Visited'], here: ['Đang ghé', 'Here now'], next: ['Sắp tới', 'Coming'], estimate: ['Ước tính', 'Estimate'] }
/** Heights of the lights in the scene, in percent from the top. */
const rise = [62, 44, 66, 38, 58, 34]

/** The visits as lights on a night path. The list below the scene says the same in words. */
export function VisitPath({ now }: { now: number }) {
  const { locale } = useLocale(), stops = visitPath(now)
  const points = stops.map((_, index) => ({ x: (index + .5) / stops.length * 100, y: rise[index % rise.length] }))
  const line = (from: number, to: number) => points.slice(from, to + 1).map(({ x, y }, index) => {
    if (!index) return `M${x} ${y}`
    const before = points[from + index - 1], middle = (before.x + x) / 2
    return `C${middle} ${before.y} ${middle} ${y} ${x} ${y}`
  }).join('')
  const last = stops.length - 1
  return <div className="visit-path">
    <div className="visit-path__scene" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path className="panorama__hill panorama__hill--far" d="M0 86C9 76 15 80 23 84S39 72 49 78 63 87 72 80 90 72 100 81V100H0Z" />
        <path className="visit-path__line" d={line(0, last - 1)} />
        <path className="visit-path__line visit-path__line--estimate" d={line(last - 1, last)} />
      </svg>
      {stops.map((stop, index) => <span key={stop.start} className={`visit-light visit-light--${stop.state}`} style={{ left: `${points[index].x}%`, top: `${points[index].y}%` }} />)}
    </div>
    <ol className="visit-path__stops" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
      {stops.map(stop => <li key={stop.start} className={`visit-stop visit-stop--${stop.state}`}>
        <span className={`visit-light visit-light--${stop.state}`} aria-hidden="true" />
        <span className="visit-stop__state">{choose(locale, stateCopy[stop.state])}</span>
        <strong>{stop.entry?.spiritIds.length ? <SpiritLinks ids={stop.entry.spiritIds} /> : stop.entry ? entryName(stop.entry, locale) : text(locale, 'Chưa công bố', 'Not announced')}</strong>
        <span>{skyDates(stop.start, stop.end, locale)}</span>
      </li>)}
    </ol>
  </div>
}
