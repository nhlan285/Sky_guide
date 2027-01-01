import sharp from 'sharp'

// Every wearable picture on the Wiki shows one mannequin: an olive mask with two round
// glowing eyes, a dark bare head and a white collar. Finding that face gives the place,
// the size and the turn of the head, which is all that is needed to lay pictures together.

export const workSize = 512
export async function readPixels(input, size = workSize) {
  const { data, info } = await sharp(input).ensureAlpha().resize(size, size, { fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}
export function hsv(red, green, blue) {
  const high = Math.max(red, green, blue), spread = high - Math.min(red, green, blue)
  const turn = !spread ? 0 : high === red ? ((green - blue) / spread + 6) % 6 : high === green ? (blue - red) / spread + 2 : (red - green) / spread + 4
  return [turn * 60, high ? spread / high : 0, high / 255]
}
/** Connected areas of a 0/1 map, largest first. */
export function areas(on, width, height, minimum = 1) {
  const seen = new Uint8Array(on.length), found = []
  for (let start = 0; start < on.length; start++) {
    if (!on[start] || seen[start]) continue
    const pixels = [start]
    seen[start] = 1
    let left = width, right = 0, top = height, bottom = 0
    for (let at = 0; at < pixels.length; at++) {
      const pixel = pixels[at], x = pixel % width, y = (pixel - x) / width
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      for (const next of [x ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, y ? pixel - width : -1, y < height - 1 ? pixel + width : -1]) if (next >= 0 && on[next] && !seen[next]) { seen[next] = 1; pixels.push(next) }
    }
    if (pixels.length >= minimum) found.push({ pixels, left, right, top, bottom, size: pixels.length, x: (left + right) / 2, y: (top + bottom) / 2, radius: (right - left + bottom - top + 2) / 4 })
  }
  return found.sort((a, b) => b.size - a.size)
}
/** Grows the `want` part of a 0/1 map by some pixels; growing the zeros shrinks it. */
export function grow(map, width, height, times, want = 1) {
  let from = map
  for (let turn = 0; turn < times; turn++) {
    const to = from.slice()
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) { const at = y * width + x; if (from[at] !== want && (from[at - 1] === want || from[at + 1] === want || from[at - width] === want || from[at + width] === want)) to[at] = want }
    from = to
  }
  return from
}
const isOlive = ([hue, strength, light]) => hue > 34 && hue < 64 && strength > .26 && strength < .78 && light > .16 && light < .92

/** Two round bright spots side by side. `inMask` also asks for olive around each of them. */
function eyePair({ data, width, height }, inMask, olive, box) {
  const bright = new Uint8Array(width * height)
  for (let y = Math.max(0, box.top | 0); y < Math.min(height, box.bottom); y++) for (let x = Math.max(0, box.left | 0); x < Math.min(width, box.right); x++) {
    const at = (y * width + x) * 4
    if (data[at + 3] > 200 && Math.min(data[at], data[at + 1], data[at + 2]) > 214) bright[y * width + x] = 1
  }
  const ring = blob => {
    let hit = 0, all = 0
    for (let step = 0; step < 24; step++) {
      const x = Math.round(blob.x + Math.cos(step * Math.PI / 12) * (blob.radius + 3)), y = Math.round(blob.y + Math.sin(step * Math.PI / 12) * (blob.radius + 3))
      if (x < 0 || y < 0 || x >= width || y >= height) continue
      all++; hit += olive[y * width + x]
    }
    return all ? hit / all : 0
  }
  const round = areas(bright, width, height, 8).filter(({ left, right, top, bottom, size }) => { const w = right - left + 1, h = bottom - top + 1; return w / h > .4 && w / h < 2.2 && size / w / h > .52 })
    .map(blob => ({ ...blob, ring: ring(blob) })).filter(blob => !inMask || blob.ring > .3)
  let best = null
  for (const a of round) for (const b of round) {
    const gap = b.x - a.x, reach = gap / (a.radius + b.radius)
    if (gap <= 0 || Math.abs(a.y - b.y) > gap * .2 || Math.max(a.radius / b.radius, b.radius / a.radius) > 2 || reach < 1.5 || reach > 7) continue
    const score = Math.abs(reach - 3.1) * .5 + Math.abs(a.radius - b.radius) / (a.radius + b.radius) + Math.abs(a.y - b.y) / gap - a.ring - b.ring
    if (!best || score < best.score) best = { a, b, score }
  }
  return best
}

/** The face in a picture, or null. `mask`: the picture wears another mask, so colour does not help. */
export function findFace(picture, { mask = false } = {}) {
  const { data, width, height } = picture, olive = new Uint8Array(width * height)
  for (let pixel = 0; pixel < olive.length; pixel++) if (data[pixel * 4 + 3] > 200 && isOlive(hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]))) olive[pixel] = 1
  const face = areas(olive, width, height, width * height * .004)[0]
  const pad = face ? (face.right - face.left) * .12 : 0
  const pair = (face && eyePair(picture, true, olive, { left: face.left - pad, right: face.right + pad, top: face.top - pad, bottom: face.bottom + pad }))
    ?? (mask || face ? eyePair(picture, false, olive, { left: 0, top: 0, right: width, bottom: height }) : null)
  if (!pair) return null
  const { a, b } = pair
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: b.x - a.x, tilt: (b.y - a.y) / (b.x - a.x), eyes: [a, b].map(({ x, y, radius }) => ({ x, y, radius })), olive, area: face ?? null }
}
