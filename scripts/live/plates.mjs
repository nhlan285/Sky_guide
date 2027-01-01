import { readFile } from 'node:fs/promises'
import { Buffer } from 'node:buffer'
import { join } from 'node:path'
import process from 'node:process'
import sharp from 'sharp'
import { backPose, bodyFrame, bodyUnit, buildBack, toBodyFrame } from './body.mjs'
import { applyMap, separate } from './cutout.mjs'
import { hsv, readPixels } from './face.mjs'
import { lines, liveDir, readJson, save } from './files.mjs'
import { assetKey, pool } from './media.mjs'
import { buildMannequins, buildNecks, frame, frameOf, headPose, jawPose, register, toFrame, unit } from './mannequin.mjs'
import { openStore, storeSettings } from './store.mjs'
import { largest, slots, storeCut, trim } from './wear.mjs'

// Run by hand, only when the mannequin on the Wiki changes: reads the bare mannequin out of
// hundreds of pictures and stores it. The daily update then cuts new items with it.
//   node --env-file=... scripts/live/plates.mjs [folder with detail pictures]

/** A clean head for each turn: a real picture with something small on, which is taken off again. */
export async function cleanHeads(samples, heads) {
  const made = []
  for (const bare of heads.filter(({ turn }) => turn < 0)) {
    let best = null
    for (const sample of samples) {
      if (sample.masked || Math.abs(sample.turn - bare.turn) > .05) continue
      const map = separate(sample.picture, [bare], 'top', sample.turn), { data, width } = sample.picture
      let worn = 0, holes = 0
      for (let pixel = 0; pixel < (frame.y + unit) * width; pixel++) { if (map[pixel]) { worn++; if (bare.data[pixel * 4 + 3]) holes++ } else if (bare.data[pixel * 4 + 3] && data[pixel * 4 + 3] < 128) holes++ }
      const score = holes * 6 + worn + Math.abs(sample.turn - bare.turn) * 9000
      if (!best || score < best.score) best = { score, sample, map }
    }
    if (!best) continue
    const { sample, map } = best, { width, height } = bare, keep = new Uint8Array(width * height), middle = frame.x - sample.turn * 1.75 * unit
    for (let y = 0; y < frame.y + unit * 1.12; y++) for (let x = 0; x < width; x++) {
      const pixel = y * width + x, [hue, strength, shine] = hsv(sample.picture.data[pixel * 4], sample.picture.data[pixel * 4 + 1], sample.picture.data[pixel * 4 + 2])
      if (((x - middle) / (unit * 1.36)) ** 2 + ((y - frame.y + unit * .25) / (unit * 1.42)) ** 2 > 1 || map[pixel]) continue
      if (y > frame.y + unit * .7 && strength < .24 && shine > .4) continue
      if (hue > 180 && hue < 330 && strength > .4) continue
      keep[pixel] = sample.picture.data[pixel * 4 + 3] > 110 ? 1 : 0
    }
    made.push({ turn: bare.turn, sample, keep, bare, width, height })
  }
  return made
}

async function main() {
  const folder = process.argv[2], stores = storeSettings(process.env).map(settings => openStore(settings))
  const catalog = await readJson(join(liveDir, 'catalog.json')), before = await readJson(join(liveDir, 'wear.json'))
  const open = async hash => { if (folder) try { return await readFile(join(folder, `${hash}.webp`)) } catch { /* Not in the folder. */ } for (const store of stores) if (await store.has(assetKey(hash, 'detail'))) return store.get(assetKey(hash, 'detail')); return null }
  const wanted = catalog.items.filter(({ type, picture }) => picture && ['HeadAccessory', 'FaceAccessory', 'HairAccessory', 'Mask', 'Necklace', 'Cape'].includes(type))
  const samples = [], masks = [], neckPictures = [], backs = []
  await pool(wanted, 6, async ({ id, type, picture }) => {
    const bytes = await open(picture)
    if (!bytes) return
    const pixels = await readPixels(bytes), slot = slots[type]
    if (slot === 'cape') { const pose = backPose(pixels); if (pose.sure && !headPose(pixels)?.sure) backs.push({ id, picture: await toBodyFrame(pixels, pose) }); return }
    if (slot === 'neck') { neckPictures.push({ id, pixels }); return }
    const pose = headPose(pixels, { mask: slot === 'mask' })
    if (slot === 'mask') { if (pose) masks.push({ id, pixels, pose }) } else if (pose?.sure) samples.push({ id, hash: picture, turn: pose.turn, pose, picture: await toFrame(pixels, pose) })
  })
  const order = (a, b) => a.id - b.id
  samples.sort(order); masks.sort(order); neckPictures.sort(order); backs.sort(order)
  let heads = buildMannequins(samples)
  await pool(masks, 4, async ({ id, pixels, pose: start }) => { const pose = await register(pixels, start, heads, { mask: true }); if (pose.match > .33) samples.push({ id, turn: pose.turn, masked: true, picture: await toFrame(pixels, pose) }) })
  samples.sort(order)
  heads = buildMannequins(samples)
  const necks = []
  for (const { pixels } of neckPictures) { const seen = headPose(pixels), pose = seen?.sure ? seen : jawPose(pixels, heads); if (pose) necks.push(await toFrame(pixels, pose)) }
  const plates = buildNecks(necks), back = buildBack(backs.map(({ picture }) => picture)), clean = await cleanHeads(samples, heads)
  const pack = async ({ data, width, height }) => storeCut(stores, await sharp(Buffer.from(data), { raw: { width, height, channels: 4 } }).webp({ lossless: true, effort: 5 }).toBuffer())
  const shown = []
  for (const { turn, sample, keep, bare, width, height } of clean) {
    const big = await readPixels(await open(sample.hash), 1024), grown = big.width / (await readPixels(await open(sample.hash))).width, size = Math.min(largest, Math.round(sample.pose.unit * grown)), origin = frameOf(size)
    const large = applyMap(await toFrame(big, { ...sample.pose, x: sample.pose.x * grown, y: sample.pose.y * grown, unit: sample.pose.unit * grown }, size), keep, width, height, size / unit)
    // Spots that were covered are mended with the agreed colours.
    for (let y = 0; y < Math.min(large.height, origin.y + size * 1.05); y++) for (let x = 0; x < large.width; x++) {
      const at = (y * large.width + x) * 4, from = ((y * unit / size | 0) * width + (x * unit / size | 0)) * 4
      if (large.data[at + 3] > 250 || !bare.data[from + 3]) continue
      const held = large.data[at + 3] / 255
      for (let channel = 0; channel < 3; channel++) large.data[at + channel] = large.data[at + channel] * held + bare.data[from + channel] * (1 - held)
      large.data[at + 3] = 255
    }
    const part = await trim(large, origin, size)
    shown.push({ turn, hash: await storeCut(stores, part.body), x: part.x, y: part.y, w: part.w, h: part.h })
  }
  const nape = { ...back, data: new Uint8ClampedArray(back.data) }, line = (bodyFrame.y + bodyUnit * 1.15) * back.width * 4
  nape.data.fill(0, Math.round(line / 4) * 4)
  // Only the head: shoulders and capes of the pictures it was read from stay out.
  for (let y = 0; y < back.height; y++) for (let x = 0; x < back.width; x++) if (Math.abs(x - bodyFrame.x) > bodyUnit * (y > bodyFrame.y + bodyUnit * .6 ? .72 : 1.2)) nape.data[(y * back.width + x) * 4 + 3] = 0
  const behind = await trim(nape, bodyFrame, bodyUnit)
  const kit = { heads: [], necks: [], back: await pack(back) }
  for (const head of heads) kit.heads.push({ turn: head.turn, hash: await pack(head) })
  for (const plate of plates) kit.necks.push(await pack(plate))
  await save(join(liveDir, 'wear.json'), lines({ recipe: 0, kit, heads: shown, nape: { hash: await storeCut(stores, behind.body), x: behind.x, y: behind.y, w: behind.w, h: behind.h }, skip: before?.skip ?? [], items: [], missed: [] }))
  process.stdout.write(`${samples.length} đầu, ${backs.length} lưng, ${necks.length} cổ; đầu trần lấy từ ${clean.map(({ sample }) => sample.id).join(', ')}\n`)
}
if (process.argv[1]?.endsWith('plates.mjs')) await main()
