import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { backPose, bodyFrameOf, bodyUnit, separateCape, separateOutfit, toBodyFrame, frontPose } from './body.mjs'
import { applyMap, isBald, isSkin, separate, separateNeck } from './cutout.mjs'
import { hsv, readPixels } from './face.mjs'
import { assetKey, pool } from './media.mjs'
import { frameOf, headPose, jawPose, register, toFrame, unit } from './mannequin.mjs'
import { separateShoes, shoePose } from './shoes.mjs'
import { putTogether } from './store.mjs'

// Turns the picture of each wearable item into a cut-out the wardrobe can lay on the figure.
// Every cut-out is measured in "units" (eyes to chin) from the point between the eyes, so the
// site only has to place pictures, whatever size the source had.

/** Raise this when the cutter changes: every item is then cut again. */
export const recipe = 1
export const slots = { Hair: 'hair', Mask: 'mask', FaceAccessory: 'face', HairAccessory: 'top', HeadAccessory: 'top', Necklace: 'neck', Outfit: 'outfit', OutfitShoes: 'outfit', Shoes: 'shoes', Cape: 'cape' }
export const largest = 96
const work = 512
const round = value => Math.round(value * 1000) / 1000

/** Cuts away empty space and reports where the rest sits, in units from the eyes. */
export async function trim(picture, origin, size) {
  const { data, width, height } = picture
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y) }
  if (right < left) return null
  const wide = right - left + 1, high = bottom - top + 1
  const body = await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } }).extract({ left, top, width: wide, height: high }).webp({ quality: 88, alphaQuality: 92, effort: 5 }).toBuffer()
  return { body, x: round((left - origin.x) / size), y: round((top - origin.y) / size), w: round(wide / size), h: round(high / size) }
}
const share = map => map.reduce((sum, value) => sum + value, 0)

/**
 * The same hair from behind. Nobody photographed that side, so the opening for the face is closed
 * with the colour of the hair beside it, down to where the hair ends on either side.
 */
function closeFace(picture, size, turn) {
  // The head, not the point between the eyes, is the middle of the back.
  const { data, width, height } = picture, out = new Uint8ClampedArray(data), eyes = frameOf(size), origin = { x: Math.round(eyes.x - turn * 1.75 * size), y: eyes.y }, first = Math.round(origin.y - size * 1.7), sides = [-1, -1], tones = []
  const shown = (x, y) => data[(y * width + x) * 4 + 3] > 200, span = [Math.max(0, Math.round(origin.x - size * 1.5)), Math.min(width, Math.round(origin.x + size * 1.5))]
  // Scraps of the bare head must not colour the hair, unless the hair itself has that colour.
  const bare = (x, y) => { const at = (y * width + x) * 4, tone = hsv(data[at], data[at + 1], data[at + 2]); return isSkin(tone) || isBald(tone) }
  let all = 0, plain = 0
  for (let y = Math.max(0, first); y < height; y += 3) for (let x = span[0]; x < span[1]; x += 3) if (shown(x, y)) { all++; if (bare(x, y)) plain++ }
  const picky = plain < all * .5
  for (let y = Math.max(0, first); y < height; y++) {
    const row = [[], [], []]
    for (let x = span[0]; x < span[1]; x++) if (shown(x, y)) {
      if (Math.abs(x - origin.x) > size * .3) sides[x < origin.x ? 0 : 1] = y
      if (x % 2 && !(picky && bare(x, y))) for (let channel = 0; channel < 3; channel++) row[channel].push(data[(y * width + x) * 4 + channel])
    }
    tones[y] = row[0].length > size * .12 ? row.map(list => list.sort((one, two) => one - two)[Math.round(list.length * .6)]) : null
  }
  // Hair at the back of the head reaches the nape even where it is short at the front.
  const lowest = sides.map(y => Math.max(y, origin.y + size * .35)), reach = Math.round(size * .3)
  const tone = []
  for (let y = Math.max(0, first); y < height; y++) {
    const sum = [0, 0, 0]; let count = 0
    for (let near = Math.max(0, y - reach); near <= Math.min(height - 1, y + reach); near++) if (tones[near]) { count++; for (let channel = 0; channel < 3; channel++) sum[channel] += tones[near][channel] }
    tone[y] = count ? sum.map(value => value / count) : tone[y - 1]
  }
  for (let x = span[0]; x < span[1]; x++) {
    const across = (x - origin.x) / size, part = Math.min(1, Math.max(0, across / 2 + .5)), round = Math.sqrt(Math.max(0, 1 - (across / 1.16) ** 2))
    if (!round) continue
    const top = origin.y - size * (.25 + 1.3 * round), hang = lowest[0] * (1 - part) + lowest[1] * part
    // Strands end unevenly; above the neck the round of the head is the limit.
    const end = Math.min(height - 1, hang + size * (Math.sin(x / size * 9) * .05 + round * .12)), head = origin.y + size * (-.25 + 1.5 * round)
    for (let y = Math.max(0, Math.round(top)); y < end; y++) {
      if (y > head && !(hang > origin.y + size * 1.2 && Math.abs(across) < 1)) break
      const at = (y * width + x) * 4
      if (data[at + 3] > 235 || !tone[y]) continue
      const up = (y - origin.y) / size, strand = 1 + Math.sin(across * 15 + Math.sin(up * 2.2) * .8) * .022, shade = (1.02 - across * across * .1 - Math.max(0, up + .3) * .06) * strand, held = data[at + 3] / 255
      for (let channel = 0; channel < 3; channel++) out[at + channel] = data[at + channel] * held + tone[y][channel] * shade * (1 - held)
      out[at + 3] = 255
    }
  }
  return { data: out, width, height }
}
const soften = async (picture, sigma) => ({ ...picture, data: new Uint8ClampedArray(await sharp(Buffer.from(picture.data), { raw: { width: picture.width, height: picture.height, channels: 4 } }).blur(sigma).raw().toBuffer()) })

/** One item. Returns its cut-outs, or the reason why it cannot be cut. `kit`: bare mannequins. */
export async function cut(bytes, slot, kit) {
  const small = await readPixels(bytes, work), big = await readPixels(bytes, 1024), grown = big.width / small.width
  const larger = pose => ({ ...pose, x: pose.x * grown, y: pose.y * grown, unit: pose.unit * grown })
  if (slot === 'outfit' || slot === 'cape' || slot === 'shoes') {
    if (slot === 'cape' && headPose(small)?.sure) return { reason: 'photographed from the front' }
    const pose = slot === 'outfit' ? frontPose(small) : slot === 'cape' ? backPose(small) : shoePose(small)
    if (!pose) return { reason: 'figure not found' }
    if (slot === 'cape' && !pose.sure) return { reason: 'head not found' }
    const framed = await toBodyFrame(small, pose), { map, legs } = slot === 'outfit' ? separateOutfit(framed, pose) : slot === 'cape' ? { map: separateCape(framed, kit.back) } : { map: separateShoes(framed) }
    if (share(map) < bodyUnit * bodyUnit * .2) return { reason: 'almost nothing left' }
    const size = Math.min(80, Math.round(pose.unit * grown)), large = applyMap(await toBodyFrame(big, larger(pose), size), map, framed.width, framed.height, size / bodyUnit)
    return { front: await trim(large, bodyFrameOf(size), size), turn: round(pose.turn ?? 0), legs: legs || undefined }
  }
  const mask = slot === 'mask', neck = slot === 'neck', seen = headPose(small, { mask })
  const pose = seen?.sure ? { ...seen, match: 1 } : (neck && jawPose(small, kit.heads)) || await register(small, seen, kit.heads, { mask, neck })
  if (!(pose.match > (mask ? .12 : .36))) return { reason: `head not found (${round(pose.match)})` }
  const near = [...kit.heads].sort((a, b) => Math.abs(a.turn - pose.turn) - Math.abs(b.turn - pose.turn)).slice(0, 2), framed = await toFrame(small, pose), map = neck ? separateNeck(framed, kit.necks) : separate(framed, near, slot, pose.turn)
  if (share(map) < unit * unit * .02) return { reason: 'almost nothing left' }
  const size = Math.min(largest, Math.round(pose.unit * grown)), large = applyMap(await toFrame(big, larger(pose), size), map, framed.width, framed.height, size / unit)
  return { front: await trim(large, frameOf(size), size), back: slot === 'hair' ? await trim(await soften(closeFace(large, size, pose.turn), .6), frameOf(size), size) : undefined, turn: round(pose.turn), match: round(pose.match) }
}

const nameOf = body => createHash('sha256').update(body).digest('hex')
export async function storeCut(stores, body) {
  const hash = nameOf(body)
  await putTogether(stores, [{ key: assetKey(hash, 'detail'), type: 'image/webp', body }])
  return hash
}
const readAsset = async (stores, hash) => { for (const store of stores) { const key = assetKey(hash, 'detail'); if (await store.has(key)) return store.get(key) } throw new Error(`Picture ${hash} is missing`) }
const raw = async bytes => { const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8ClampedArray(data), width: info.width, height: info.height } }
export const openKit = async (stores, kit) => { const open = async hash => raw(await readAsset(stores, hash)); return { heads: await Promise.all(kit.heads.map(async ({ turn, hash }) => ({ ...await open(hash), turn }))), necks: await Promise.all(kit.necks.map(open)), back: await open(kit.back) } }

/** Cuts what is new since last time. Reviewed mistakes stay out through `skip` in data/live/wear.json. */
export async function updateWear({ items, media, before, stores, say }) {
  if (!before?.kit || !stores.length) return before ?? { recipe: 0, skip: [], items: [] }
  const fresh = before.recipe === recipe, known = new Map(before.items.map(item => [item.id, item])), missed = new Map((before.missed ?? []).map(item => [item.id, item]))
  const skipped = new Set(before.skip ?? []), wanted = items.filter(({ id, type, picture }) => slots[type] && media[picture] && !skipped.has(id)), todo = wanted.filter(({ id, picture }) => { const last = known.get(id) ?? missed.get(id); return !fresh || last?.from !== media[picture].hash })
  for (const id of skipped) { known.delete(id); missed.delete(id) }
  if (!todo.length) return before
  const kit = await openKit(stores, before.kit)
  await pool(todo, 4, async ({ id, type, picture }) => {
    const from = media[picture].hash, slot = slots[type]
    known.delete(id); missed.delete(id)
    const result = await cut(await readAsset(stores, from), slot, kit).catch(error => ({ reason: error.message }))
    if (result.reason || !result.front) { missed.set(id, { id, from, reason: result.reason ?? 'almost nothing left' }); return }
    const place = async part => part && { hash: await storeCut(stores, part.body), x: part.x, y: part.y, w: part.w, h: part.h }
    known.set(id, JSON.parse(JSON.stringify({ id, slot, from, ...await place(result.front), turn: result.turn, legs: result.legs, back: await place(result.back) })))
  })
  say(`Tủ đồ: cắt ${todo.length} món, ${[...missed.values()].length} món chưa ghép được`)
  const byId = (a, b) => a.id - b.id
  return { ...before, recipe, items: [...known.values()].sort(byId), missed: [...missed.values()].sort(byId) }
}
