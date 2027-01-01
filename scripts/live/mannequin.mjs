import sharp from 'sharp'
import { areas, findFace, hsv } from './face.mjs'

// All heads are drawn in one frame: the point between the eyes at a fixed place and the
// distance from the eyes to the chin as the unit. In that frame the middle value of many
// pictures of different items is the bare mannequin, because each item only covers a few.

export const unit = 64
export const frameOf = size => ({ width: 7 * size, height: Math.round(6.6 * size), x: 3.5 * size, y: Math.round(3.3 * size) })
export const frame = frameOf(unit)
const eyeToUnit = .13

/** First reading of a head: exact when face and eyes agree, otherwise a start for `register`. */
export function headPose(picture, options) {
  const face = findFace(picture, options)
  if (!face) return null
  const eye = (face.eyes[0].radius + face.eyes[1].radius) / 2, area = face.area, chin = area ? area.bottom - face.y : 0
  const sure = Boolean(area) && Math.abs(eye / chin - eyeToUnit) < .03 && area.right - area.left > chin * 1.45
  return { x: face.x, y: face.y, unit: sure ? chin : options?.mask ? face.gap / 1.02 : eye / eyeToUnit, turn: sure ? (face.x - area.x) / chin : null, sure }
}

/** The picture redrawn in the common frame, at `size` pixels to the unit. */
export async function toFrame(picture, pose, size = unit) {
  const target = frameOf(size), scale = size / pose.unit, width = Math.max(1, Math.round(picture.width * scale)), height = Math.max(1, Math.round(picture.height * scale))
  const data = await sharp(picture.data, { raw: { width: picture.width, height: picture.height, channels: 4 } }).resize(width, height, { fit: 'fill' }).raw().toBuffer()
  const out = new Uint8ClampedArray(target.width * target.height * 4), left = Math.round(target.x - pose.x * scale), top = Math.round(target.y - pose.y * scale), from = Math.max(0, left), to = Math.min(target.width, left + width)
  if (to > from) for (let y = Math.max(0, top); y < Math.min(target.height, top + height); y++) out.set(data.subarray(((y - top) * width + from - left) * 4, ((y - top) * width + to - left) * 4), (y * target.width + from) * 4)
  return { data: out, width: target.width, height: target.height }
}

const median = list => { list.sort((a, b) => a - b); return list[list.length >> 1] }
const mirror = ({ data, width, height, turn }) => {
  const out = new Uint8ClampedArray(data.length)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let channel = 0; channel < 4; channel++) out[(y * width + x) * 4 + channel] = data[(y * width + width - 1 - x) * 4 + channel]
  return { data: out, width, height, turn: -turn }
}
/** The colour most pictures agree on at one spot, and how many agree. Items differ, the mannequin does not. */
export function agreed(list, reach = 34) {
  let best = [], limit = reach * reach
  for (const one of list) {
    const like = list.filter(two => (one[0] - two[0]) ** 2 + (one[1] - two[1]) ** 2 + (one[2] - two[2]) ** 2 < limit)
    if (like.length > best.length) best = like
  }
  return { count: best.length, colour: best.length ? [0, 1, 2].map(channel => median(best.map(one => one[channel]))) : null }
}
const colours = (pictures, at) => pictures.filter(({ data }) => data[at + 3] > 128).map(({ data }) => [data[at], data[at + 1], data[at + 2]])
/** Pictures were taken in different light. This brings the olive face of each to the same brightness. */
function evenLight({ data, width, height }) {
  const list = []
  for (let y = Math.round(frame.y - unit * .9); y < frame.y + unit * .9; y += 2) for (let x = Math.round(frame.x - unit * .9); x < frame.x + unit * .9; x += 2) { const at = (y * width + x) * 4, [hue, strength, light] = hsv(data[at], data[at + 1], data[at + 2]); if (data[at + 3] > 200 && hue > 34 && hue < 64 && strength > .26) list.push(light) }
  const gain = list.length < 60 ? 1 : Math.min(1.7, Math.max(.6, .6 / median(list))), out = new Uint8ClampedArray(data)
  for (let at = 0; at < out.length; at += 4) for (let channel = 0; channel < 3; channel++) out[at + channel] = data[at + channel] * gain
  return { data: out, width, height }
}
/** Bare mannequins for several head turns. Pictures of masks only help above the eyes, where they show the bare crown. */
export function buildMannequins(samples, turns = [-.42, -.34, -.27, -.19, -.1, -.02]) {
  const nearest = (list, turn) => [...list].sort((a, b) => Math.abs(a.turn - turn) - Math.abs(b.turn - turn)).slice(0, 15).map(({ picture }) => picture)
  const even = samples.map(sample => sample.masked ? sample : { ...sample, picture: evenLight(sample.picture) })
  const built = turns.map(turn => {
    const plain = nearest(even.filter(({ masked }) => !masked), turn), masked = nearest(even.filter(({ masked }) => masked), turn), { width, height } = plain[0], data = new Uint8ClampedArray(width * height * 4)
    for (let at = 0; at < data.length; at += 4) {
      const bare = colours(plain, at)
      if (at / 4 / width < frame.y - unit * 1.62 || bare.length < plain.length * .5) continue
      let { count, colour } = agreed(bare, 42)
      if ((at / 4 / width | 0) < frame.y + unit * .3) {
        // Hats sit here. Masks are photographed on the same bare crown, so together they show it.
        const crowned = colours(masked, at)
        if (bare.length + crowned.length < (plain.length + masked.length) * .62) continue
        if (count < plain.length * .4) ({ count, colour } = agreed([...bare, ...crowned], 42))
      }
      if (count < 5) continue
      data.set(colour, at); data[at + 3] = 255
    }
    return { turn, data, width, height }
  })
  return [...built, ...built.filter(({ turn }) => turn < -.05).map(mirror).reverse()]
}

// Rough colour classes, enough to line a picture up with a mannequin.
const clear = 0, olive = 1, bright = 2, dark = 3, other = 4
function classes({ data, width, height }, step) {
  const wide = Math.floor(width / step), high = Math.floor(height / step), map = new Uint8Array(wide * high)
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
    const at = ((y * step + (step >> 1)) * width + x * step + (step >> 1)) * 4
    if (data[at + 3] < 128) continue
    const [hue, strength, light] = hsv(data[at], data[at + 1], data[at + 2])
    map[y * wide + x] = hue > 34 && hue < 64 && strength > .26 && light > .2 ? olive : strength < .24 && light > .62 ? bright : light < .34 ? dark : other
  }
  return { map, width: wide, height: high }
}
/** How well a picture fits a mannequin. An item may cover the mannequin but never uncovers it. */
function fit(seen, bare, shiftX, shiftY, masked, from, neck) {
  // Beside the neck nothing sticks out, unlike hair. That fixes the size when the face is hidden.
  const beside = masked || neck ? [(frame.y + unit * (neck ? .9 : .5)) / 4, (frame.y + unit * 1.5) / 4] : [0, 0]
  let score = 0
  for (let y = from; y < bare.height; y++) for (let x = 0; x < bare.width; x++) {
    const want = bare.map[y * bare.width + x], atX = x + shiftX, atY = y + shiftY, inside = atX >= 0 && atY >= 0 && atX < seen.width && atY < seen.height, has = inside ? seen.map[atY * seen.width + atX] : clear
    if (want === clear) { if (has === olive && !masked) score -= 1.2; else if (has !== clear && y > beside[0] && y < beside[1]) score -= .9; continue }
    if (has === clear) score -= y > bare.height * .74 || neck ? .3 : 1.6
    else if (has === want) score += want === olive ? 1.2 : want === bright ? .8 : .9
    else if (has === olive && !masked) score -= 1.2
  }
  return score
}

/** Finds place, size and turn by trying them against the mannequins. */
export async function register(picture, start, mannequins, { mask = false, neck = false } = {}) {
  const step = 4, from = neck ? Math.round((frame.y + unit * .62) / 4) : 0, bares = mannequins.map(bare => ({ ...classes(bare, step), turn: bare.turn }))
  let first = start
  if (!first) {
    const on = new Uint8Array(picture.width * picture.height)
    for (let pixel = 0; pixel < on.length; pixel++) { const [hue, strength, light] = hsv(picture.data[pixel * 4], picture.data[pixel * 4 + 1], picture.data[pixel * 4 + 2]); if (picture.data[pixel * 4 + 3] > 200 && hue > 34 && hue < 64 && strength > .26 && light > .2) on[pixel] = 1 }
    const face = areas(on, picture.width, picture.height, on.length * .004)[0]
    first = face && !mask ? { x: face.x, y: face.bottom - (face.right - face.left) * .5, unit: (face.right - face.left) * .5 } : { x: picture.width / 2, y: picture.height * .45, unit: picture.height * .24 }
  }
  let best = null
  const attempt = async (sizes, reach, stride, only) => {
    const origin = best?.pose ?? first
    for (const size of sizes) {
      const seen = classes(await toFrame(picture, { ...origin, unit: origin.unit * size }), step)
      for (const bare of bares) {
        if (only && Math.abs(bare.turn - best.turn) > .12) continue
        for (let dy = -reach; dy <= reach; dy += stride) for (let dx = -reach; dx <= reach; dx += stride) {
          const score = fit(seen, bare, dx, dy, mask, from, neck)
          if (!best || score > best.score) best = { score, turn: bare.turn, pose: { x: origin.x + dx * step * origin.unit * size / unit, y: origin.y + dy * step * origin.unit * size / unit, unit: origin.unit * size } }
        }
      }
    }
  }
  const wide = !start || mask
  await attempt(wide ? [.55, .64, .74, .87, 1, 1.15, 1.33, 1.55] : [.86, 1, 1.15], start ? 6 : 12, start ? 2 : 3, false)
  await attempt([.93, 1, 1.07], 2, 1, true)
  await attempt([.97, 1, 1.03], 1, 1, true)
  const bare = bares.find(({ turn }) => turn === best.turn), perfect = bare.map.subarray(from * bare.width).reduce((sum, value) => sum + (value === olive ? 1.2 : value === bright ? .8 : value === dark ? .9 : 0), 0)
  return { ...best.pose, turn: best.turn, match: best.score / perfect }
}

/** Head place for a picture that is cut off at the jaw, as most necklaces are: the width of the jaw at the cut tells the size. */
export function jawPose(picture, mannequins) {
  const { data, width, height } = picture, on = new Uint8Array(width * height)
  for (let pixel = 0; pixel < on.length; pixel++) { const [hue, strength, light] = hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]); if (data[pixel * 4 + 3] > 200 && hue > 34 && hue < 62 && strength > .3 && light > .2) on[pixel] = 1 }
  const jaw = areas(on, width, height, width * height * .004).find(({ top, x }) => top < height * .3 && Math.abs(x - width / 2) < width * .25)
  if (!jaw || jaw.bottom - jaw.top > height * .6) return null
  const front = mannequins.reduce((best, one) => Math.abs(one.turn) < Math.abs(best.turn) ? one : best), chin = frame.y + unit
  const wide = Array.from({ length: unit }, (_, up) => { let left = width, right = 0; const y = chin - up; for (let x = 0; x < front.width; x++) { const at = (y * front.width + x) * 4; if (front.data[at + 3] && hsv(front.data[at], front.data[at + 1], front.data[at + 2])[1] > .24 && hsv(front.data[at], front.data[at + 1], front.data[at + 2])[2] > .2) { left = Math.min(left, x); right = Math.max(right, x) } } return Math.max(0, right - left) })
  let best = null
  for (let size = jaw.right - jaw.left; size > (jaw.right - jaw.left) * .45; size -= .5) {
    const up = Math.round((jaw.bottom - jaw.top) / size * unit * .92)
    if (up >= wide.length || up < 3) continue
    const off = Math.abs(wide[up] * size / unit - (jaw.right - jaw.left))
    if (!best || off < best.off) best = { off, size }
  }
  return best && { x: jaw.x, y: jaw.bottom - best.size, unit: best.size, turn: front.turn, match: 1 }
}

/** The bust without a necklace, once in the light and once in the dark coat. */
export function buildNecks(pictures) {
  const { width, height } = pictures[0], chin = frame.y + unit
  const shade = ({ data }) => { const list = []; for (const side of [-1, 1]) for (let y = Math.round(chin + unit * .8); y < chin + unit * 1.2; y++) { const at = (y * width + Math.round(frame.x + side * unit * 1.35)) * 4; if (data[at + 3] > 200) list.push(hsv(data[at], data[at + 1], data[at + 2])[2]) } return list.length ? median(list) : .5 }
  return [pictures.filter(picture => shade(picture) >= .48), pictures.filter(picture => shade(picture) < .48)].filter(({ length }) => length > 5).map(group => {
    const data = new Uint8ClampedArray(width * height * 4)
    for (let at = 0; at < data.length; at += 4) {
      const list = colours(group, at)
      if (list.length < group.length * .4) continue
      const { count, colour } = agreed(list, 40)
      if (count > list.length * .25) { data.set(colour, at); data[at + 3] = 255 }
    }
    return { data, width, height }
  })
}
