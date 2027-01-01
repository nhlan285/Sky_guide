import { appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { inspect, summarize } from './guard.mjs'
import { lines, liveDir, readJson, root, save, sorted } from './files.mjs'
import { datesOf } from './dates.mjs'
import { addPictures, assetKey, boxOf, pool } from './media.mjs'
import { legacyIndex, normalizeCatalog, wikiFile } from './normalize.mjs'
import { latestVersion, readVersion, sourcePackage } from './source.mjs'
import { openStore, storeSettings } from './store.mjs'
import { updateWear } from './wear.mjs'

// The daily update. Reads the newest public data, checks it, adds missing pictures, cuts new
// clothes out for the wardrobe, then writes data/live. Nothing is written when a check fails.
const path = name => join(liveDir, name), notes = []
const say = text => { notes.push(text); process.stdout.write(`${text}\n`) }

/** Picture addresses by Wiki file, for everything the catalogue shows. */
function pictureAddresses(data, catalog) {
  const wanted = new Set([...catalog.origins.map(({ icon }) => icon), ...catalog.spirits.map(({ picture }) => picture), ...catalog.items.flatMap(({ icon, picture }) => [icon, picture])].filter(Boolean)), found = new Map()
  for (const address of [...data.seasons.items.map(({ iconUrl }) => iconUrl), ...data.spirits.items.map(({ imageUrl }) => imageUrl), ...data.items.items.flatMap(({ icon, previewUrl }) => [icon, previewUrl])]) {
    const file = address && wikiFile(address)
    if (file && wanted.has(file) && !found.has(file)) found.set(file, address)
  }
  return found
}

async function main() {
  const before = await readJson(path('catalog.json')), media = await readJson(path('media.json'), {}), listing = await latestVersion()
  const data = await readVersion(listing)
  const pinned = name => readJson(join(root, 'data/public', name))
  const legacy = legacyIndex(await pinned('sky-item-icons-v1-3cb99790b5fc/icons.json'), (await pinned('tsa-v1-74007cf878ef/lookup.json')).records)
  const next = normalizeCatalog(data, { legacy }), problems = inspect(before, next)
  if (problems.length) throw new Error(`Dừng cập nhật ${listing.version}:\n- ${problems.join('\n- ')}`)

  const stores = storeSettings(process.env).map(settings => openStore(settings)), addresses = pictureAddresses(data, next)
  const missing = [...addresses].filter(([file]) => !media[file])
  let waiting = missing.length
  if (missing.length && stores.length) {
    const { added, failed, full } = await addPictures(missing, stores)
    Object.assign(media, added); waiting -= Object.keys(added).length
    say(`Ảnh mới: ${Object.keys(added).length}${failed.length ? `, lỗi ${failed.length} (${failed.slice(0, 3).map(({ file, reason }) => `${file}: ${reason}`).join('; ')})` : ''}`)
    if (full) throw new Error('Mọi kho ảnh đã tới giới hạn miễn phí. Cần thêm kho trước khi cập nhật tiếp.')
  }
  const framed = new Set([...next.spirits, ...next.items].map(({ picture }) => picture).filter(Boolean))
  await pool([...framed].filter(file => media[file]?.alpha && !media[file].box), 16, async file => {
    for (const store of stores) { const key = assetKey(media[file].hash, 'thumbnails'); if (await store.has(key)) { const box = await boxOf(await store.get(key)); if (box) media[file].box = box; return } }
  })
  if (waiting) say(`Ảnh đang chờ: ${waiting}${stores.length ? '' : ' (chưa có khóa kho ảnh)'}`)

  const hash = file => media[file]?.hash, seasonIcons = new Set(next.origins.map(({ icon }) => icon).filter(Boolean)), clean = record => Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined))
  const credits = {}
  const catalog = {
    schemaVersion: 1, dataVersion: `live-${listing.version}`, source: { id: 'K17', package: sourcePackage.name, version: listing.version, integrity: listing.integrity, repository: sourcePackage.repository, license: sourcePackage.license },
    origins: next.origins.map(origin => clean({ ...origin, icon: hash(origin.icon) })), spirits: next.spirits.map(spirit => clean({ ...spirit, picture: hash(spirit.picture), box: media[spirit.picture]?.box })),
    items: next.items.map(item => {
      // New items often carry their season's emblem until the Wiki has a drawing of them.
      const icon = seasonIcons.has(item.icon) ? undefined : item.icon
      credits[item.id] = [hash(icon) ? icon : null, hash(item.picture) ? item.picture : null]
      return clean({ ...item, icon: hash(icon), picture: hash(item.picture), box: media[item.picture]?.box })
    }),
    visits: next.visits, runs: next.runs,
  }
  const wear = await updateWear({ items: next.items, media, before: await readJson(path('wear.json')), stores, say })
  const { text } = summarize(before, catalog)
  text.forEach(say)
  for (const store of stores) { const { bytes, files, limit } = await store.usage(); say(`Kho ${store.name}: ${(bytes / 1e9).toFixed(2)} / ${limit / 1e9} GB, ${files} file`) }
  const changed = [await save(path('catalog.json'), lines(catalog)), await save(path('dates.json'), lines(datesOf(catalog))), await save(path('media.json'), lines(sorted(media))), await save(path('credits.json'), lines(credits)), await save(path('wear.json'), lines(wear))].some(Boolean)
  say(changed ? `Đã cập nhật dữ liệu lên ${listing.version}` : `Không có gì mới (${listing.version})`)
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nversion=${listing.version}\n`)
}

let failure = null
try { await main() } catch (error) { failure = error; say(error.message); process.exitCode = 1 }
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `## ${failure ? 'Cập nhật dữ liệu đã dừng' : 'Cập nhật dữ liệu'}\n\n${notes.map(note => `- ${note.replaceAll('\n', '\n  ')}`).join('\n')}\n`)
