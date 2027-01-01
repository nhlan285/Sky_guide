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

/** The same figure as a picture to keep, on the evening sky it stands in. */
export async function drawFigure(layers: readonly Layer[], sky: readonly string[]): Promise<Blob> {
  const unit = 88, canvas = document.createElement('canvas'), pen = canvas.getContext('2d')
  canvas.width = 1080; canvas.height = 1440
  if (!pen) throw new Error('Canvas is not available')
  const fill = pen.createLinearGradient(0, 0, 0, canvas.height)
  for (const [index, stop] of [0, .45, .78, 1].entries()) fill.addColorStop(stop, sky[index])
  pen.fillStyle = fill; pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = sky[4]; pen.beginPath(); pen.ellipse(canvas.width / 2, canvas.height + 420, 1100, 560, 0, 0, Math.PI * 2); pen.fill()
  const images = await Promise.all(layers.map(({ hash }) => load(hash))), left = canvas.width / 2, top = 290
  layers.forEach((layer, index) => {
    const width = layer.w * unit, height = layer.h * unit
    // Shading is painted onto a copy, because not every browser can filter while drawing.
    const copy = document.createElement('canvas'), brush = copy.getContext('2d')!
    copy.width = Math.max(1, Math.round(width)); copy.height = Math.max(1, Math.round(height))
    if (layer.flip) { brush.translate(copy.width, 0); brush.scale(-1, 1) }
    brush.drawImage(images[index], 0, 0, copy.width, copy.height)
    if (layer.dim) { brush.globalCompositeOperation = 'source-atop'; brush.fillStyle = `rgba(0,0,0,${1 - shade})`; brush.fillRect(0, 0, copy.width, copy.height) }
    pen.drawImage(copy, left + layer.x * unit, top + layer.y * unit)
  })
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The picture could not be made')), 'image/png'))
}
