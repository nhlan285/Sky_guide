import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

/** Where the drawing sits inside its picture, in thousandths, and its width divided by its height in hundredths. */
export type PictureBox = readonly [left: number, top: number, width: number, height: number, ratio: number]

/** Shows a picture without the empty space around it, so things of one kind come out at one size. */
export function FittedPicture({ src, alt = '', box, className = '', eager = false, fallback, onFail }: { src: string; alt?: string; box?: PictureBox; className?: string; eager?: boolean; fallback?: ReactNode; onFail?: () => void }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (failed === src) return <>{fallback}</>
  const picture = <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} onError={() => { setFailed(src); onFail?.() }}
    style={box && { left: `${-box[0] / box[2] * 100}%`, top: `${-box[1] / box[3] * 100}%`, width: `${100_000 / box[2]}%`, height: `${100_000 / box[3]}%` }} />
  return <span className={`fitted ${className}`}><span className={box ? 'fitted__box' : 'fitted__whole'} style={box && { '--ratio': box[4] / 100 } as CSSProperties}>{picture}</span></span>
}
