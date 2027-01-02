import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { pictureUrl } from '../../data/live/catalog'
import type { Layer } from './look'

/** The frame around the figure, in units: how wide and high it is and where the eyes are. */
export const frame = { width: 11, height: 15.8, x: 5.5, y: 3.4 }
const shade = .62
const place = ({ x, y, w, h, flip, dim }: Layer): CSSProperties => ({
  left: `${(frame.x + x) / frame.width * 100}%`, top: `${(frame.y + y) / frame.height * 100}%`, width: `${w / frame.width * 100}%`, height: `${h / frame.height * 100}%`,
  transform: flip ? 'scaleX(-1)' : undefined, filter: dim ? `brightness(${shade})` : undefined,
})
const load = (hash: string) => { const image = new Image(); image.src = pictureUrl(hash, 'detail'); return image.decode().then(() => image) }

/** Waits until every picture of the new look is there, so clothes never jump on one by one. */
function useLoaded(layers: readonly Layer[]) {
  const key = layers.map(({ key: name, hash }) => `${name}${hash}`).join(), [shown, setShown] = useState<{ key: string; layers: readonly Layer[]; missing: number }>({ key: '', layers: [], missing: 0 })
  useEffect(() => {
    let live = true
    void Promise.allSettled(layers.map(({ hash }) => load(hash))).then(results => { if (live) setShown({ key, layers, missing: results.filter(({ status }) => status === 'rejected').length }) })
    return () => { live = false }
    // The key names every picture, so the list itself may be a new array each time.
  }, [key])
  return { ...shown, waiting: shown.key !== key }
}

export function Figure({ layers, label, onMissing }: { layers: readonly Layer[]; label: string; onMissing?: (count: number) => void }) {
  const { layers: shown, waiting, missing } = useLoaded(layers)
  useEffect(() => onMissing?.(missing), [missing, onMissing])
  return <div className={`figure${waiting ? ' figure--waiting' : ''}`} role="img" aria-label={label} aria-busy={waiting}>
    {shown.map(layer => <img key={layer.key} src={pictureUrl(layer.hash, 'detail')} alt="" draggable={false} style={place(layer)} />)}
  </div>
}

export interface PostcardOptions {
  title?: string
  items?: readonly string[]
  totalText?: string
  showCard?: boolean
}

/** The same figure as a Sky Postcard picture to keep, on the sky it stands in. */
export async function drawFigure(layers: readonly Layer[], sky: readonly string[], options?: PostcardOptions): Promise<Blob> {
  const unit = options?.showCard ? 78 : 88
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')
  canvas.width = 1080; canvas.height = 1440
  if (!pen) throw new Error('Canvas is not available')

  // Sky gradient + luminous sun halo + subtle starlight specks
  const fill = pen.createLinearGradient(0, 0, 0, canvas.height)
  for (const [index, stop] of [0, .44, .76, 1].entries()) fill.addColorStop(stop, sky[index])
  pen.fillStyle = fill; pen.fillRect(0, 0, canvas.width, canvas.height)

  const sun = pen.createRadialGradient(canvas.width * 0.5, canvas.height * 0.62, 10, canvas.width * 0.5, canvas.height * 0.62, 540)
  sun.addColorStop(0, `${sky[3]}bb`)
  sun.addColorStop(0.5, `${sky[3]}33`)
  sun.addColorStop(1, 'transparent')
  pen.fillStyle = sun; pen.fillRect(0, 0, canvas.width, canvas.height)

  pen.fillStyle = 'rgba(255,250,240,0.55)'
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 263 + 89) % 1040) + 20
    const sy = ((i * 149 + 37) % 620) + 24
    const sr = i % 5 === 0 ? 2.2 : 1.2
    pen.beginPath(); pen.arc(sx, sy, sr, 0, Math.PI * 2); pen.fill()
  }

  // Curved horizon + rim glow
  pen.fillStyle = sky[4]
  pen.beginPath(); pen.ellipse(canvas.width / 2, canvas.height + 420, 1120, 580, 0, 0, Math.PI * 2); pen.fill()
  pen.strokeStyle = 'rgba(255, 240, 214, 0.45)'; pen.lineWidth = 3
  pen.beginPath(); pen.ellipse(canvas.width / 2, canvas.height + 420, 1120, 580, 0, Math.PI * 1.15, Math.PI * 1.85); pen.stroke()

  // Footlight pool
  const foot = pen.createRadialGradient(canvas.width / 2, options?.showCard ? 1045 : 1175, 10, canvas.width / 2, options?.showCard ? 1045 : 1175, 260)
  foot.addColorStop(0, 'rgba(255, 234, 194, 0.42)')
  foot.addColorStop(1, 'transparent')
  pen.fillStyle = foot
  pen.fillRect(canvas.width / 2 - 260, (options?.showCard ? 1045 : 1175) - 60, 520, 120)

  const images = await Promise.all(layers.map(({ hash }) => load(hash)))
  const left = canvas.width / 2, top = options?.showCard ? 245 : 290
  layers.forEach((layer, index) => {
    const width = layer.w * unit, height = layer.h * unit
    const copy = document.createElement('canvas'), brush = copy.getContext('2d')!
    copy.width = Math.max(1, Math.round(width)); copy.height = Math.max(1, Math.round(height))
    if (layer.flip) { brush.translate(copy.width, 0); brush.scale(-1, 1) }
    brush.drawImage(images[index], 0, 0, copy.width, copy.height)
    if (layer.dim) { brush.globalCompositeOperation = 'source-atop'; brush.fillStyle = `rgba(0,0,0,${1 - shade})`; brush.fillRect(0, 0, copy.width, copy.height) }
    pen.drawImage(copy, left + layer.x * unit, top + layer.y * unit)
  })

  if (options?.showCard) {
    const padX = 56, cardY = 1152, cardW = canvas.width - padX * 2, cardH = 232, r = 34
    pen.fillStyle = 'rgba(18, 13, 34, 0.78)'
    pen.beginPath()
    pen.roundRect(padX, cardY, cardW, cardH, r)
    pen.fill()
    pen.strokeStyle = 'rgba(255, 238, 214, 0.24)'; pen.lineWidth = 2; pen.stroke()

    pen.fillStyle = '#fbf6f3'
    pen.font = '600 36px "Ysabeau", Georgia, serif'
    pen.fillText(options.title || 'Sky Guide Wardrobe', padX + 38, cardY + 66)

    if (options.totalText) {
      pen.fillStyle = '#ffdfa6'
      pen.font = '600 28px "Be Vietnam Pro", system-ui, sans-serif'
      const textWidth = pen.measureText(options.totalText).width
      pen.fillText(options.totalText, padX + cardW - 38 - textWidth, cardY + 64)
    }

    const list = (options.items ?? []).slice(0, 6).join('  ·  ')
    if (list) {
      pen.fillStyle = 'rgba(243, 234, 240, 0.85)'
      pen.font = '400 24px "Be Vietnam Pro", system-ui, sans-serif'
      const maxLen = 68
      const clipped = list.length > maxLen ? `${list.slice(0, maxLen - 1)}…` : list
      pen.fillText(clipped, padX + 38, cardY + 126)
    }

    pen.fillStyle = 'rgba(243, 234, 240, 0.56)'
    pen.font = '500 20px "Be Vietnam Pro", system-ui, sans-serif'
    pen.fillText('Sky Guide · sky-guide.vercel.app', padX + 38, cardY + 188)
  }

  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The picture could not be made')), 'image/png'))
}
