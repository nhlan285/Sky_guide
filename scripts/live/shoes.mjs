import { areas, grow, hsv } from './face.mjs'
import { bodyFrame, bodyUnit, bounds } from './body.mjs'

// Shoes are photographed as a pair of legs cut off at the hips. The white shorts at the top
// are always the same size, which gives the scale; the feet give the height.
const shortsWidth = 2.75, feet = 11.6
export function shoePose(picture) {
  const { data, width } = picture, { top, bottom } = bounds(picture), wide = []
  for (let y = Math.round(top + (bottom - top) * .1); y < top + (bottom - top) * .2; y++) {
    let left = width, right = 0
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) { left = Math.min(left, x); right = Math.max(right, x) }
    wide.push([right - left, (left + right) / 2])
  }
  wide.sort((a, b) => a[0] - b[0])
  const [size, x] = wide[wide.length >> 1], unit = size / shortsWidth
  return { x: x - unit * .3, y: bottom - feet * unit, unit, turn: -.2, sure: true }
}
/** Skin runs down from the shorts without a hard edge. Where the colour jumps, the shoe begins. */
export function separateShoes(picture) {
  const { data, width, height } = picture, size = width * height, leg = new Uint8Array(size)
  let cuff = 0
  for (let y = Math.round(bodyFrame.y + bodyUnit * 6.5); y < bodyFrame.y + bodyUnit * 9.6; y++) { let white = 0; for (let x = 0; x < width; x++) { const at = (y * width + x) * 4, [, strength, shine] = hsv(data[at], data[at + 1], data[at + 2]); if (data[at + 3] > 128 && strength < .24 && shine > .5) white++ } if (white > bodyUnit * 1.3) cuff = y }
  const queue = [], solid = pixel => data[pixel * 4 + 3] > 110, skin = pixel => { const [hue, strength, shine] = hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]); return strength < .62 && shine < .84 && (strength < .2 ? shine < .6 : hue > 12 && hue < 80) }
  for (let y = cuff + 3; y < cuff + bodyUnit * .35; y++) for (let x = 0; x < width; x++) { const pixel = y * width + x; if (solid(pixel) && skin(pixel)) { leg[pixel] = 1; queue.push(pixel) } }
  for (let at = 0; at < queue.length; at++) {
    const pixel = queue[at]
    for (const next of [pixel + width, pixel - 1, pixel + 1, pixel - width]) {
      if (next >= size || next < (cuff + 3) * width || leg[next] || !solid(next) || !skin(next)) continue
      if (Math.abs(data[pixel * 4] - data[next * 4]) + Math.abs(data[pixel * 4 + 1] - data[next * 4 + 1]) + Math.abs(data[pixel * 4 + 2] - data[next * 4 + 2]) > 26) continue
      leg[next] = 1; queue.push(next)
    }
  }
  const map = new Uint8Array(size), out = new Uint8Array(size)
  for (let pixel = (cuff + 5) * width; pixel < size; pixel++) if (solid(pixel) && !leg[pixel]) map[pixel] = 1
  const firm = grow(grow(map, width, height, 2, 0), width, height, 3, 1)
  for (const part of areas(firm.map((value, pixel) => value && map[pixel] ? 1 : 0), width, height)) if (part.size > bodyUnit * bodyUnit * .05 && part.bottom > bodyFrame.y + bodyUnit * 10) for (const pixel of part.pixels) out[pixel] = 1
  return out
}
