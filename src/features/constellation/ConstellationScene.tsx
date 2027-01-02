import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../shared/i18n/useLocale'
import { playUiChime } from '../../shared/audio/uiChimes'
import { SHOW_MUSIC, SHOW_WARDROBE } from '../../shared/config/experimental'
import { clusters, compositionForViewport, destinations } from './celestialAtlas'
import type { CompositionName, FeatureId } from './celestialAtlas'
import { CelestialCluster } from './CelestialCluster'
import { useTheme } from './useTheme.tsx'
import { useSkyNavigation } from './useSkyNavigation'

// Symmetric 4-constellation celestial arch used when experimental Wardrobe & Music constellations are hidden.
const symmetricFourPositions: Record<CompositionName, Partial<Record<FeatureId, readonly [number, number]>>> = {
  wide: { ts: [.14, .37], items: [.32, .18], seasons: [.68, .18], news: [.86, .37] },
  desktop: { ts: [.14, .37], items: [.32, .18], seasons: [.68, .18], news: [.86, .37] },
  tablet: { ts: [.15, .36], items: [.33, .17], seasons: [.67, .17], news: [.85, .36] },
  portrait: { ts: [.26, .16], items: [.74, .16], seasons: [.26, .34], news: [.74, .34] },
  landscape: { ts: [.14, .56], items: [.36, .74], seasons: [.64, .74], news: [.86, .56] },
  compact: { ts: [.22, .46], items: [.78, .46], seasons: [.22, .8], news: [.78, .8] },
}

const visibleClusters = clusters.filter(cluster =>
  (cluster.id !== 'wardrobe' || SHOW_WARDROBE) && (cluster.id !== 'music' || SHOW_MUSIC),
)
const useSymmetricFour = !SHOW_WARDROBE && !SHOW_MUSIC

export function ConstellationScene() {
  const container = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  const [selected, setSelected] = useState<FeatureId | 'hub' | null>(null)
  const { visual } = useTheme()
  const { t } = useLocale()
  const travel = useSkyNavigation()
  const layout = compositionForViewport(size.width, size.height)
  useEffect(() => {
    if (!container.current) return
    const observer = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      if (width > 0 && height > 0) setSize(previous => previous.width === width && previous.height === height ? previous : { width, height })
    })
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  function enter(event: MouseEvent<HTMLAnchorElement>, to: string, feature: FeatureId | 'hub') {
    // Preserve standard link behavior for modified clicks and new tabs.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    playUiChime('star')
    travel(to, () => setSelected(feature))
  }
  const style = { '--constellation-visibility': visual.constellationVisibility } as CSSProperties
  return (
    <div ref={container} className={`constellation-scene constellation-scene--${layout.name}${selected ? ' is-departing' : ''}`} style={{ ...style, '--cluster-width': `${layout.clusterWidth}px`, '--cluster-height': `${layout.clusterHeight}px` } as CSSProperties}>
      <nav className="constellation-navigation" aria-label={t('landing.navigation')}>
        {visibleClusters.map(cluster => {
          const feature = cluster.id
          const custom = useSymmetricFour ? symmetricFourPositions[layout.name][feature] : undefined
          const [x, y] = custom ? [custom[0] * size.width, custom[1] * size.height] : layout.clusters[feature]
          const to = destinations[feature]
          return <Link key={feature} to={to} className={`celestial-cluster${selected === feature ? ' is-selected' : ''}`}
            style={{ left: x, top: y }} onClick={event => enter(event, to, feature)}>
            <CelestialCluster cluster={cluster} />
            <span className="celestial-cluster__label">{t(`feature.${feature}`)}</span>
          </Link>
        })}
      </nav>
      <div className="landing-identity" style={{ left: layout.title[0], top: layout.title[1], width: layout.titleWidth, height: layout.titleHeight }}>
        <h1 id="page-title" tabIndex={-1}>{t('landing.title')}</h1>
        <p>{t('landing.subtitle')}</p>
        <Link to="/hub" className="button button--glow landing-enter" onClick={event => enter(event, '/hub', 'hub')}>{t('landing.enter')}</Link>
      </div>
    </div>
  )
}
