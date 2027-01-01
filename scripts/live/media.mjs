import { URL } from 'node:url'
import sharp from 'sharp'
import { assetName, validateImage, variants } from '../assets/images.mjs'
import { download } from './source.mjs'
import { putTogether } from './store.mjs'

// Adds pictures the site does not have yet. Names and sizes follow the existing store,
// so a picture that is already there is recognised and never stored twice.
const prefix = 'items'
export const assetKey = (hash, variant) => `${prefix}/${variant}/${hash}.webp`

/** The three sizes the site serves. `hash` is the public name of the picture. */
export async function makeVariants(bytes, contentType) {
  const image = await validateImage(bytes, contentType), hash = assetName(image.hash, 'cards').replace('.webp', '')
  const files = await Promise.all(Object.entries(variants).map(async ([variant, size]) => ({
    key: assetKey(hash, variant), type: 'image/webp',
    body: await sharp(bytes, { failOn: 'warning' }).rotate().resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100, lossless: image.hasAlpha, effort: 4 }).toBuffer(),
  })))
  return { hash, files, width: image.width, height: image.height, alpha: image.hasAlpha, original: { key: `originals/${image.hash}.${image.format}`, type: `image/${image.format}`, body: bytes } }
}

/**
 * Where the drawing sits inside its picture: left, top, width and height in thousandths, then
 * width divided by height in hundredths. The site uses it to show things without empty borders.
 */
export async function boxOf(bytes) {
  const { data, info: { width, height } } = await sharp(bytes).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true })
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[y * width + x] > 20) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y) }
  if (right < left) return null
  const wide = right - left + 1, high = bottom - top + 1
  return [left / width * 1000, top / height * 1000, wide / width * 1000, high / height * 1000, wide / high * 100].map(Math.round)
}

export async function pool(list, size, work) {
  let next = 0
  await Promise.all(Array.from({ length: Math.min(size, list.length) }, async () => { while (next < list.length) await work(list[next++]) }))
}

/** `addresses`: Wiki file → image address. Returns what was added and what failed; a failure never stops the rest. */
export async function addPictures(addresses, stores, { concurrency = 4, fetcher } = {}) {
  const added = {}, failed = [], archive = stores.find(({ name }) => name === 'oracle')
  let full = false
  await pool([...addresses], concurrency, async ([file, address]) => {
    if (full) return
    try {
      const url = new URL(address)
      url.searchParams.set('format', 'original')
      const { bytes, type } = await download(url.href, { fetcher }), picture = await makeVariants(bytes, type)
      await putTogether(stores, picture.files)
      await archive?.putAll([picture.original])
      added[file] = { hash: picture.hash, width: picture.width, height: picture.height, alpha: picture.alpha }
    } catch (error) {
      if (error.code === 'STORAGE_FULL') full = true
      failed.push({ file, reason: error.message })
    }
  })
  return { added, failed, full }
}
