import { areas, grow, hsv } from './face.mjs'
import { frame, unit } from './mannequin.mjs'

// Takes an item off the mannequin: whatever looks like the bare mannequin at that spot goes,
// what is left is the item. Works in the common frame, so place and size are already settled.

const light = (data, at) => data[at] * .3 + data[at + 1] * .59 + data[at + 2] * .11
/** Colour difference that forgives a little more light or shade than a change of hue. */
function apart(one, a, two, b, gain) {
  const first = light(one, a), second = light(two, b) * gain, shade = first - second
  const red = one[a] - first - (two[b] * gain - second), green = one[a + 1] - first - (two[b + 1] * gain - second), blue = one[a + 2] - first - (two[b + 2] * gain - second)
  return Math.sqrt(shade * shade * .32 + (red * red + green * green + blue * blue) * 1.5)
}
export const isSkin = ([hue, strength, shine]) => hue > 30 && hue < 66 && strength > .24 && shine > .14
export const isBald = ([hue, strength, shine]) => shine < .36 && strength < .62 && (strength < .3 || hue < 70 || hue > 330)
const isShirt = ([hue, strength, shine]) => (hue > 12 && hue < 75 && strength > .07 && strength < .72 && shine < .86) || (strength < .12 && shine > .25 && shine < .8)

const close = (map, width, height, times) => grow(grow(map, width, height, times, 1), width, height, times, 0)
const open = (map, width, height, times) => grow(grow(map, width, height, times, 0), width, height, times, 1)

const isCoat = ([hue, strength, shine]) => (hue < 36 || hue > 340) && strength > .22 && shine < .46

/**
 * A 0/1 map of the item in the frame. `picture` is the framed picture, `bare` the mannequins
 * of the closest turns. `kind`: hair, mask, face or top (hats, ears, earrings).
 */
export function separate(picture, bare, kind, turn = 0) {
  const { data, width, height } = picture, size = width * height, keep = new Uint8Array(size), bareness = new Float32Array(size).fill(999), chin = frame.y + unit, main = bare[0]
  const ratios = []
  for (let pixel = 0; pixel < size; pixel += 3) { const at = pixel * 4; if (data[at + 3] > 200 && main.data[at + 3] && isSkin(hsv(data[at], data[at + 1], data[at + 2])) && isSkin(hsv(main.data[at], main.data[at + 1], main.data[at + 2]))) ratios.push(light(data, at) / Math.max(1, light(main.data, at))) }
  ratios.sort((a, b) => a - b)
  const gain = kind === 'mask' || ratios.length < 40 ? 1 : Math.min(1.5, Math.max(.6, ratios[ratios.length >> 1]))
  // The collar is white like most hair, so its exact white in this picture is measured first.
  const white = [1, 1, 1]
  for (let channel = 0; channel < 3; channel++) {
    const list = []
    for (let y = Math.round(chin + unit * .35); y < chin + unit * .85; y++) for (let x = Math.round(frame.x - unit * .3 - turn * unit * .5); x < frame.x + unit * .3 - turn * unit * .5; x++) { const at = (y * width + x) * 4; if (data[at + 3] > 200 && main.data[at + 3]) list.push(data[at + channel] / Math.max(1, main.data[at + channel])) }
    list.sort((a, b) => a - b); if (list.length > 100) white[channel] = Math.min(1.5, Math.max(.6, list[list.length >> 1]))
  }
  const body = bare.map(one => { const out = new Uint8ClampedArray(one.data); for (let at = Math.round(chin + unit * .12) * width * 4; at < out.length; at += 4) for (let channel = 0; channel < 3; channel++) out[at + channel] = out[at + channel] * white[channel]; return { data: out } })
  const middle = frame.x - turn * 1.75 * unit, inHead = (x, y) => ((x - middle) / (unit * (1.22 + Math.abs(turn) * .5))) ** 2 + ((y - frame.y + unit * .28) / (unit * 1.4)) ** 2 < 1
  // A beard hides the dark gap between chin and collar.
  const middleNeck = frame.x - turn * unit * .6
  let gap = 0, hidden = 0
  for (let y = Math.round(chin - unit * .1); y < chin + unit * .12; y++) for (let x = Math.round(middleNeck - unit * .35); x < middleNeck + unit * .35; x++) { const at = (y * width + x) * 4; if (main.data[at + 3] && light(main.data, at) < 90) { gap++; if (data[at + 3] > 200 && light(data, at) > 150) hidden++ } }
  // A beard covers the chin as well; a collar standing in front of it does not.
  let chinArea = 0, pale = 0
  for (let y = Math.round(chin - unit * .42); y < chin - unit * .14; y++) for (let x = Math.round(middleNeck - unit * .3); x < middleNeck + unit * .3; x++) { const at = (y * width + x) * 4, [, strength, shine] = hsv(data[at], data[at + 1], data[at + 2]); if (data[at + 3] > 200) { chinArea++; if (strength < .28 && shine > .58) pale++ } }
  const beard = kind === 'mask' && gap > 30 && hidden / gap > .6 && pale > chinArea * .6
  const near = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2], [4, 0], [-4, 0], [0, 4], [0, -4]]
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4
    if (data[at + 3] < 110) continue
    const tone = hsv(data[at], data[at + 1], data[at + 2]), below = y > chin + unit * .12
    const overSkin = main.data[at + 3] && isSkin(hsv(main.data[at], main.data[at + 1], main.data[at + 2]))
    let least = 999, covered = 0
    for (const one of body) for (const [dx, dy] of near) {
      const px = x + dx, py = y + dy
      if (px < 0 || py < 0 || px >= width || py >= height) continue
      const spot = (py * width + px) * 4
      if (!one.data[spot + 3]) continue
      covered++
      least = Math.min(least, apart(data, at, one.data, spot, below ? 1 : gain))
    }
    bareness[y * width + x] = least
    let item = least > (below ? kind === 'hair' ? 26 : 32 : 34)
    if (covered && item && !below && kind !== 'mask' && isSkin(tone) && (kind !== 'top' || tone[0] > 40) && least < (kind === 'top' ? 52 : 74)) item = false
    if (item && isBald(tone) && !below && kind !== 'mask' && !overSkin && inHead(x, y)) item = false
    // The bust is cropped differently in every picture, so its cloth is known by colour alone.
    if (item && y > chin + unit * (kind === 'hair' ? .45 : .2) && isShirt(tone) && Math.abs(x - frame.x) < unit * 2.9) item = false
    // The rim of the bare head is soft and a little larger in some pictures.
    if (item && !below && !overSkin && covered && covered < near.length * bare.length && kind !== 'mask' && tone[1] < .42 && tone[2] < (kind === 'hair' ? .45 : .66) && (tone[0] < 75 || tone[0] > 320 || tone[1] < .15)) item = false
    if (kind === 'face' && y > chin + unit * .5) item = false
    if (kind === 'mask' && !below) item = true
    if (below && kind !== 'neck' && isCoat(tone)) item = false
    if (kind === 'mask' && y > chin - unit * .05 && !below && !beard && tone[1] < .24 && tone[2] > .45 && Math.abs(x - middleNeck) > unit * .3) item = false
    if (kind === 'mask' && below) item = beard ? tone[1] < .3 && tone[2] > .5 && Math.abs(x - middleNeck) < unit * 1.25 : item && !(tone[1] < .24 && tone[2] > .45 && Math.abs(x - middleNeck) < unit * 1.3)
    if (item) keep[y * width + x] = 1
  }
  let map = open(close(keep, width, height, 2), width, height, 1)
  fillGaps(map, data, width, height, kind)
  if (kind === 'top') {
    // The jewel on the forehead is the mannequin's own.
    for (const part of areas(map, width, height).slice(1)) if (Math.abs(part.x - middle) < unit * .8 && part.y > frame.y - unit * 1.2 && part.y < chin && part.size < unit * unit * .12) for (const pixel of part.pixels) map[pixel] = 0
    fillHat(map, data, width)
    // The side of the bare face shows next to the item. An item of that very colour keeps it.
    const skinny = pixel => { const [hue, strength, shine] = hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]); return hue > 32 && hue < 64 && strength > .16 && strength < .66 && shine > .2 && shine < .96 && pixel > (frame.y - unit * 1.35) * width && inHead(pixel % width, pixel / width | 0) }
    let worn = 0, face = 0
    for (let pixel = 0; pixel < size; pixel++) if (map[pixel]) { worn++; if (skinny(pixel)) face++ }
    if (face < worn * .55) { for (let pixel = 0; pixel < size; pixel++) if (map[pixel] && skinny(pixel) && (map[pixel] === 2 || bareness[pixel] < 62)) map[pixel] = 0; map = open(map.map(value => value ? 1 : 0), width, height, 2) } else map = map.map(value => value ? 1 : 0)
  }
  if (kind === 'top' || kind === 'face') {
    // The outline of the bare head stays behind as a thin grey line.
    const solid = open(map, width, height, 6)
    for (let y = 0; y < chin; y++) for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      if (!map[pixel] || solid[pixel]) continue
      const [hue, strength, shine] = hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]), round = ((x - middle) / (unit * (1.1 + Math.abs(turn) * .4))) ** 2 + ((y - frame.y + unit * .2) / (unit * 1.32)) ** 2
      if (round > .72 && round < 1.35 && strength < .62 && shine < .8 && (hue < 80 || hue > 300 || strength < .2 || shine < .3)) map[pixel] = 0
    }
  }
  if (kind !== 'neck') {
    // Thin strips along the collar and the coat are edges, not parts of the item.
    const solid = grow(grow(map, width, height, 3, 0), width, height, 5, 1)
    for (let pixel = Math.round(chin + unit * .2) * width; pixel < size; pixel++) if (!solid[pixel]) map[pixel] = 0
  }
  // Loose crumbs of collar and coat below the chin are not part of an item that starts on the head.
  const inFace = part => Math.abs(part.x - frame.x) < unit * .75 && part.y > frame.y - unit * 1.15 && part.y < chin && part.size < unit * unit * .1
  const crumb = part => part.size < unit * unit * .3 && part.top > chin - unit * .5 && part.y > chin && Math.abs(part.x - middleNeck) < unit * 1.9
  const whole = areas(map, width, height), parts = whole.filter((part, at) => kind === 'neck' || !at || !(inFace(part) && kind !== 'face') && !(crumb(part) && (kind === 'top' ? part.bottom - part.top < unit : true))).filter(part => kind === 'mask' || Math.abs(part.y - frame.y) > unit * .25 || Math.abs(part.x - frame.x) > unit * .85 || part.size > unit * unit * .16).filter(part => kind === 'neck' || part.top < chin + unit * (kind === 'top' ? .25 : .05)), least = Math.max(unit * unit * .02, (parts[0]?.size ?? 0) * (kind === 'hair' ? .012 : .008))
  map = new Uint8Array(size)
  const colour = new Map(parts.map(part => [part, meanColour(data, part)])), first = parts[0] && colour.get(parts[0])
  for (const part of parts) {
    if (part.size < least) continue
    const tint = colour.get(part), [, strength, shine] = hsv(...tint), far = Math.hypot(...tint.map((value, channel) => value - first[channel]))
    if (part !== parts[0] && kind === 'top' && far > 60 && part.size < parts[0].size * .35) continue
    if (part !== parts[0] && kind !== 'mask' && part.top > chin - unit * .35 && strength < .3 && shine > .45 && part.size < unit * unit * .6 && (kind === 'top' || part.bottom < chin + unit * 1.4)) continue
    for (const pixel of part.pixels) map[pixel] = 1
  }
  return map
}
function meanColour(data, { pixels }) {
  const sum = [0, 0, 0]
  for (const pixel of pixels) for (let channel = 0; channel < 3; channel++) sum[channel] += data[pixel * 4 + channel]
  return sum.map(value => value / pixels.length)
}

/** A hat covers everything between its crown and its brim, also where it has the colour of the head. Marks those spots with 2. */
function fillHat(map, data, width) {
  const limit = Math.round(frame.y - unit * .3), fill = (start, step, count) => {
    let last = -1
    for (let at = 0; at < count; at++) {
      const pixel = start + at * step
      if (data[pixel * 4 + 3] < 110) { last = -1; continue }
      if (!map[pixel]) continue
      if (last >= 0 && at - last > 1 && at - last < unit * 1.1) for (let gap = last + 1; gap < at; gap++) map[start + gap * step] = 2
      last = at
    }
  }
  for (let x = 0; x < width; x++) fill(x, width, limit)
}

/** Closes holes that the item surrounds, except the opening for the face. */
function fillGaps(map, data, width, height, kind) {
  const gaps = new Uint8Array(map.length), eye = Math.round(frame.y) * width + Math.round(frame.x)
  for (let pixel = 0; pixel < map.length; pixel++) gaps[pixel] = !map[pixel] && data[pixel * 4 + 3] > 110 ? 1 : 0
  for (const gap of areas(gaps, width, height)) {
    if (gap.size > unit * unit * .5 || (Math.abs(gap.x - eye % width) < unit * .9 && Math.abs(gap.y - frame.y) < unit * .4)) continue
    let edge = 0, held = 0, skin = 0
    for (const pixel of gap.pixels) {
      if (isSkin(hsv(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]))) skin++
      for (const next of [pixel - 1, pixel + 1, pixel - width, pixel + width]) if (!gaps[next]) { edge++; held += map[next] ?? 0 }
    }
    if (held / edge > .8 && (kind === 'hair' || skin < gap.size * .5)) for (const pixel of gap.pixels) map[pixel] = 1
  }
}

/** Softens the edge and applies the map to the same picture drawn `scale` times larger. */
export function applyMap(large, map, width, height, scale) {
  const out = new Uint8ClampedArray(large.data), soft = new Float32Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0, weight = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const px = x + dx, py = y + dy; if (px < 0 || py < 0 || px >= width || py >= height) continue; const part = dx || dy ? dx && dy ? .5 : 1 : 2; sum += map[py * width + px] * part; weight += part }
    soft[y * width + x] = sum / weight
  }
  for (let y = 0; y < large.height; y++) for (let x = 0; x < large.width; x++) {
    const fx = Math.min(width - 1.001, Math.max(0, (x + .5) / scale - .5)), fy = Math.min(height - 1.001, Math.max(0, (y + .5) / scale - .5)), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, at = iy * width + ix
    const value = (soft[at] * (1 - tx) + soft[at + 1] * tx) * (1 - ty) + (soft[at + width] * (1 - tx) + soft[at + width + 1] * tx) * ty
    out[(y * large.width + x) * 4 + 3] *= Math.min(1, Math.max(0, (value - .3) / .5))
  }
  return { data: out, width: large.width, height: large.height }
}

/** Map of a necklace or scarf. `plates`: the same bust without one, in its two coats. */
export function separateNeck(picture, plates) {
  const { data, width, height } = picture, size = width * height, chin = frame.y + unit, map = new Uint8Array(size)
  // The plate in the same coat as this picture.
  const miss = plate => { let sum = 0, count = 0; for (let pixel = Math.round(chin + unit * .6) * width; pixel < size; pixel += 3) if (plate.data[pixel * 4 + 3] && data[pixel * 4 + 3] > 200) { sum += Math.min(80, Math.abs(light(plate.data, pixel * 4) - light(data, pixel * 4))); count++ } return count ? sum / count : 999 }
  const plate = plates.reduce((best, one) => miss(one) < miss(best) ? one : best)
  for (let y = Math.round(chin - unit * .5); y < height - 1; y++) for (let x = 3; x < width - 3; x++) {
    const at = (y * width + x) * 4
    if (data[at + 3] < 140) continue
    let least = 999
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const spot = ((y + dy) * width + x + dx) * 4; if (plate.data[spot + 3]) least = Math.min(least, apart(data, at, plate.data, spot, 1)) }
    const tone = hsv(data[at], data[at + 1], data[at + 2])
    // Outside the plate only strong colours count: the coat is cut off differently each time.
    if (least === 999 ? !isCoat(tone) && !isSkin(tone) && tone[1] > .4 && tone[2] > .4 : least > (tone[1] < .3 && tone[2] > .3 ? 62 : 36)) map[y * width + x] = 1
  }
  const clean = open(close(map, width, height, 2), width, height, 1), parts = areas(clean, width, height), out = new Uint8Array(size), colour = new Map(parts.map(part => [part, meanColour(data, part)]))
  // The item hangs in the middle and has a colour of its own; scraps of collar and coat do neither.
  const weight = part => { const [, strength, shine] = hsv(...colour.get(part)); return part.size * (strength < .32 && shine > .3 ? .12 : 1) * (Math.abs(part.x - frame.x) > unit * 1.1 ? .3 : 1) }
  const main = parts.reduce((best, part) => !best || weight(part) > weight(best) ? part : best, null)
  if (!main) return out
  for (const part of parts) if (part === main || (part.size > Math.max(unit * unit * .012, main.size * .03) && part.bottom > chin + unit * .2 && Math.hypot(...colour.get(part).map((value, channel) => value - colour.get(main)[channel])) < 55)) for (const pixel of part.pixels) out[pixel] = 1
  return out
}
