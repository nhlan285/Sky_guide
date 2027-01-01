import sharp from 'sharp'
import { areas, grow, hsv } from './face.mjs'
import { agreed, headPose } from './mannequin.mjs'

// Whole figures: outfits are photographed from the front, capes from behind. Both use the same
// unit as the heads, so a figure is about 13.6 units tall from the crown to the feet.
export const bodyUnit = 40
export const bodyFrameOf = size => ({ width: 10 * size, height: Math.round(14.4 * size), x: 5 * size, y: Math.round(1.9 * size) })
export const bodyFrame = bodyFrameOf(bodyUnit)
const crown = 1.5, feet = 11.6

export function bounds({ data, width, height }) {
  let left = width, right = 0, top = height, bottom = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y) }
  return { left, right, top, bottom }
}
export async function toBodyFrame(picture, pose, size = bodyUnit) {
  const target = bodyFrameOf(size), scale = size / pose.unit, width = Math.max(1, Math.round(picture.width * scale)), height = Math.max(1, Math.round(picture.height * scale))
  const data = await sharp(picture.data, { raw: { width: picture.width, height: picture.height, channels: 4 } }).resize(width, height, { fit: 'fill' }).raw().toBuffer()
  const out = new Uint8ClampedArray(target.width * target.height * 4), left = Math.round(target.x - pose.x * scale), top = Math.round(target.y - pose.y * scale), from = Math.max(0, left), to = Math.min(target.width, left + width)
  if (to > from) for (let y = Math.max(0, top); y < Math.min(target.height, top + height); y++) out.set(data.subarray(((y - top) * width + from - left) * 4, ((y - top) * width + to - left) * 4), (y * target.width + from) * 4)
  return { data: out, width: target.width, height: target.height }
}

/** Head place on a picture of the back: bare crown at the top, feet at the bottom. */
export function backPose(picture) {
  const { top, bottom } = bounds(picture), { data, width } = picture, unit = (bottom - top) / (crown + feet), lefts = [], rights = []
  for (let y = Math.round(top + unit * .7); y < top + unit * 1.5; y++) {
    let left = width, right = 0
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) { left = Math.min(left, x); right = Math.max(right, x) }
    if (right > left) { lefts.push(left); rights.push(right) }
  }
  const middle = list => list.sort((a, b) => a - b)[list.length >> 1], left = middle(lefts), right = middle(rights), wide = (right - left) / unit
  return { x: (left + right) / 2, y: top + crown * unit, unit, sure: wide > 1.6 && wide < 2.5 }
}
/** Head place on a picture of an outfit. */
export function frontPose(picture) {
  const box = bounds(picture), high = box.bottom - box.top, found = headPose(picture), expected = box.top + high * crown / (crown + feet)
  // When the face cannot be read, the crown and the feet still tell where the eyes are.
  const pose = found && Math.abs(found.y - expected) < high * .1 ? found : { ...backPose(picture), turn: -.2 }
  // A high collar hides the chin, so the height from the eyes to the feet gives the size.
  const { bottom } = bounds(picture), tall = (bottom - pose.y) / pose.unit
  return { ...pose, unit: (bottom - pose.y) / feet, sure: tall > 10 && tall < 15 }
}

/** The bare mannequin from behind, read from many capes: at each spot the colour that keeps coming back. */
export function buildBack(pictures) {
  const { width, height } = pictures[0], data = new Uint8ClampedArray(width * height * 4)
  for (let at = 0; at < data.length; at += 4) {
    const list = []
    for (const picture of pictures) if (picture.data[at + 3] > 128) list.push([picture.data[at], picture.data[at + 1], picture.data[at + 2]])
    if (list.length < 8) continue
    const { count, colour } = agreed(list, 26)
    if (count >= Math.max(7, list.length * .1)) { data.set(colour, at); data[at + 3] = Math.min(255, 100 + 400 * count / list.length) }
  }
  return { data, width, height }
}
const isLeg = ([hue, strength, shine]) => shine < .74 && strength < .62 && (strength < .22 ? shine < .5 : hue > 20 && hue < 75)

/** Map of a cape in the body frame. */
export function separateCape(picture, back) {
  const { data, width, height } = picture, size = width * height, map = new Uint8Array(size), u = bodyUnit
  // With both arms covered, everything between neck and hips is cape, whatever its colour.
  let arm = 0, all = 0
  for (let y = Math.round(bodyFrame.y + u * 4); y < bodyFrame.y + u * 6.4; y++) for (const way of [-1, 1]) {
    let edge = bodyFrame.x + way * u * 4.6
    while (Math.abs(edge - bodyFrame.x) > u * .5 && data[(y * width + Math.round(edge)) * 4 + 3] < 128) edge -= way
    const at = (y * width + Math.round(edge) - way * 4) * 4, tone = hsv(data[at], data[at + 1], data[at + 2]); all++
    if (Math.abs(edge - bodyFrame.x) < u * 2.3 && tone[2] < .5 && tone[1] < .6) arm++
  }
  const covered = arm / all < .2
  for (let pixel = 0; pixel < size; pixel++) {
    const at = pixel * 4
    if (data[at + 3] < 110) continue
    const x = pixel % width, y = (pixel - x) / width, up = (y - bodyFrame.y) / u, side = Math.abs(x - bodyFrame.x) / u, tone = hsv(data[at], data[at + 1], data[at + 2])
    if (up < .3 && side < 1.25) continue
    let least = 999
    if (back.data[at + 3] > 110) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) { const spot = ((y + dy) * width + x + dx) * 4; if (back.data[spot + 3] > 110) least = Math.min(least, Math.hypot(data[at] - back.data[spot], data[at + 1] - back.data[spot + 1], data[at + 2] - back.data[spot + 2])) }
    let item = least > 46
    if (covered && up > 1.25 && up < 7.4) item = true
    if (up > 7.4 && side < 1.8 && isLeg(tone) && least < 120) item = false
    // Shorts under the hem are plain white cloth at a known height.
    if (up > 8 && up < 9.9 && side < 1.75 && tone[1] < .16 && tone[2] > .45 && least < 90) item = false
    if (item) map[pixel] = 1
  }
  // Legs and shorts leave thin slivers along their edges.
  const solid = grow(grow(map, width, height, 4, 0), width, height, 6, 1)
  for (let pixel = Math.round(bodyFrame.y + u * 7.6) * width; pixel < size; pixel++) if (!solid[pixel] && Math.abs(pixel % width - bodyFrame.x) < u * 1.9) map[pixel] = 0
  const whole = areas(map, width, height), least = (whole[0]?.size ?? 0) * .01, out = new Uint8Array(size)
  for (const part of whole) if (part.size > least && !((part.top - bodyFrame.y) / u > 8 && Math.abs(part.x - bodyFrame.x) < u * 1.9)) for (const pixel of part.pixels) out[pixel] = 1
  // The cloth of a cape has no holes above its hem, apart from the ones you can see through.
  const gaps = new Uint8Array(size); for (let pixel = 0; pixel < size; pixel++) gaps[pixel] = !out[pixel] && data[pixel * 4 + 3] > 110 ? 1 : 0
  for (const gap of areas(gaps, width, height)) {
    let edge = 0, held = 0
    for (const pixel of gap.pixels) for (const next of [pixel - 1, pixel + 1, pixel - width, pixel + width]) if (!gaps[next]) { edge++; held += out[next] ?? 0 }
    if (held / edge > .72 && (gap.bottom - bodyFrame.y) / u < 8.2) for (const pixel of gap.pixels) out[pixel] = 1
  }
  return out
}

/** Map of an outfit: everything but the head, which is drawn from its own picture. `legs`: bare legs, so shoes can be added. */
export function separateOutfit(picture, pose) {
  const { data, width, height } = picture, size = width * height, map = new Uint8Array(size), u = bodyUnit, middle = bodyFrame.x - (pose.turn ?? -.2) * 1.75 * u
  for (let pixel = 0; pixel < size; pixel++) {
    const at = pixel * 4
    if (data[at + 3] < 110) continue
    const x = pixel % width, y = (pixel - x) / width, up = (y - bodyFrame.y) / u, tone = hsv(data[at], data[at + 1], data[at + 2])
    const head = ((x - middle) / u / 1.42) ** 2 + ((up + .2) / 1.5) ** 2 < 1, own = (tone[0] > 30 && tone[0] < 66 && tone[1] > .24) || (tone[2] < .42 && tone[1] < .6) || tone[2] > .93
    if (up < .55) continue
    if (up < 1.12 && head && own) continue
    map[pixel] = 1
  }
  const parts = areas(map, width, height), out = new Uint8Array(size)
  for (const part of parts) if (part.size > (parts[0].size) * .004 && (part.bottom - bodyFrame.y) / u > 1.3) for (const pixel of part.pixels) out[pixel] = 1
  // Two narrow shapes near the ground are legs. A wide one is a dress or wide trousers.
  let slim = 0, rows = 0
  for (let y = Math.round(bodyFrame.y + u * 9.8); y < bodyFrame.y + u * 10.8; y++) {
    let run = 0, widest = 0
    for (let x = 0; x < width; x++) { run = out[y * width + x] ? run + 1 : 0; widest = Math.max(widest, run) }
    rows++; if (widest && widest < u * .95) slim++
  }
  return { map: out, legs: slim / rows > .8 }
}
