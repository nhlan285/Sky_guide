import { memo } from 'react'
import type { ReactNode } from 'react'
import { AmbientCanvas } from '../../features/constellation/AmbientCanvas'
import type { SkyVisualState } from '../../features/constellation/skyTime'

interface StarDot {
  x: number
  y: number
  r: number
  o: number
}

const staticStars: readonly StarDot[] = (() => {
  let state = 20270101
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647
  return Array.from({ length: 125 }, () => ({
    x: next() * 1440,
    y: next() * 470,
    r: 0.45 + next() * 1.15,
    o: 0.15 + next() * 0.5,
  }))
})()

const fourPointStars: readonly { x: number; y: number; s: number }[] = [
  { x: 905, y: 122, s: 7.5 },
  { x: 78, y: 207, s: 7 },
  { x: 1334, y: 314, s: 8 },
  { x: 652, y: 112, s: 5 },
  { x: 1164, y: 220, s: 6 },
  { x: 432, y: 257, s: 5 },
]

function diamondPath(x: number, y: number, s: number): string {
  const c = +(s - 0.6).toFixed(1)
  return `M${x} ${y}q.6 ${c} ${s} ${s}q-${c} .6 -${s} ${s}q-.6 -${c} -${s} -${s}q${c} -.6 ${s} -${s}Z`
}

const StaticStars = memo(function StaticStars() {
  return (
    <svg className="sky__stars" viewBox="0 0 1440 480" preserveAspectRatio="xMidYMin slice" fill="#fff" focusable="false">
      {staticStars.map((dot, index) => (
        <circle key={index} cx={dot.x.toFixed(1)} cy={dot.y.toFixed(1)} r={dot.r.toFixed(2)} opacity={dot.o.toFixed(2)} />
      ))}
      {fourPointStars.map((star, index) => (
        <path key={`s-${index}`} className="sky__sparkle" d={diamondPath(star.x, star.y, star.s)} />
      ))}
    </svg>
  )
})

const DiamondSparkles = memo(function DiamondSparkles({ opacity }: { opacity: number }) {
  if (opacity <= 0.02) return null
  return (
    <svg className="sky__stars" viewBox="0 0 1440 480" preserveAspectRatio="xMidYMin slice" fill="#fff" style={{ opacity }} focusable="false">
      {fourPointStars.map((star, index) => (
        <path key={index} className="sky__sparkle" d={diamondPath(star.x, star.y, star.s)} />
      ))}
    </svg>
  )
})

const lightMotes: readonly { x: string; d: string; dur: string; s: string }[] = [
  { x: '9%', d: '-2.1s', dur: '11s', s: '3px' },
  { x: '19%', d: '-7.4s', dur: '13s', s: '2.5px' },
  { x: '31%', d: '-4.2s', dur: '10s', s: '3.5px' },
  { x: '44%', d: '-8.6s', dur: '14s', s: '2.5px' },
  { x: '56%', d: '-1.5s', dur: '12s', s: '3px' },
  { x: '68%', d: '-5.8s', dur: '10.5s', s: '3.5px' },
  { x: '79%', d: '-3.3s', dur: '13.5s', s: '2.5px' },
  { x: '88%', d: '-9.2s', dur: '11.5s', s: '3px' },
]

export interface SkyProps {
  stars?: 'svg' | 'canvas' | 'none'
  visual?: SkyVisualState
  towers?: boolean
  mist?: boolean
  drift?: boolean
  sun?: boolean
  ground?: boolean
  motes?: boolean
  children?: ReactNode
}

export function Sky({
  stars = 'svg',
  visual,
  towers = true,
  mist = true,
  drift = true,
  sun = true,
  ground = true,
  motes = drift,
  children,
}: SkyProps) {
  const stripClass = drift ? ' cloud--strip' : ''
  return (
    <div className="sky" aria-hidden="true">
      {stars === 'canvas' && visual ? (
        <>
          <AmbientCanvas visual={visual} />
          <DiamondSparkles opacity={Math.min(1, visual.starVisibility * 1.4)} />
        </>
      ) : stars === 'svg' ? (
        <StaticStars />
      ) : null}
      {motes ? <div className="sky__meteor" /> : null}
      <div className={`cloud cloud--veil${stripClass}`}>
        <i className="cloud__body" />
        <i className="cloud__light" />
      </div>
      {sun ? <div className="sky__sun" /> : null}
      {children}
      {towers ? (
        <>
          <div className="cloud cloud--tower cloud--left">
            <i className="cloud__body" />
            <i className="cloud__light" />
          </div>
          <div className="cloud cloud--tower cloud--right">
            <i className="cloud__body" />
            <i className="cloud__light" />
          </div>
        </>
      ) : null}
      <div className={`cloud cloud--sea${stripClass}`}>
        <i className="cloud__body" />
        <i className="cloud__light" />
      </div>
      {motes ? (
        <div className="sky__motes">
          {lightMotes.map((mote, index) => (
            <i key={index} style={{ left: mote.x, width: mote.s, height: mote.s, animationDelay: mote.d, animationDuration: mote.dur }} />
          ))}
        </div>
      ) : null}
      {ground ? <div className="sky__ground" /> : null}
      {mist ? (
        <div className={`cloud cloud--mist${stripClass}`}>
          <i className="cloud__body" />
          <i className="cloud__light" />
        </div>
      ) : null}
    </div>
  )
}
