import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { pool } from './media.mjs'
import { limits, openStore, storeSettings } from './store.mjs'

// Copies the untouched original pictures to Oracle, so every picture of the site can be made
// again if this computer is lost. It can run again at any time: what is there is skipped.
const defaultFolder = 'E:\\SkyGuideAssets\\raw\\images', original = /^([a-f0-9]{64})\.(gif|jpeg|png|webp)$/
/** Oracle allows 50,000 requests a month. The rest is for the site and the daily update. */
export const maxRequests = 30000
const sideBySide = 8, maxFailures = 5

export async function listOriginals(folder) {
  const names = (await readdir(folder)).sort(), files = []
  for (const name of names) {
    const match = original.exec(name)
    if (match) files.push({ path: join(folder, name), hash: match[1], key: `originals/${name}`, type: `image/${match[2]}`, size: (await stat(join(folder, name))).size })
  }
  return { files, ignored: names.length - files.length }
}

/** One request for each upload, and one for each 1,000 files the store lists. */
export function requestsFor(uploads, stored = 0) {
  return uploads + Math.max(1, Math.ceil(stored / 1000))
}

/** Stops at the first file without room, and after a few failures, because each of those costs several requests. */
export async function backup(store, files, { read = readFile, say = () => {} } = {}) {
  const pending = []
  for (const file of files) if (!await store.has(file.key)) pending.push(file)
  const { files: stored } = await store.usage(), requests = requestsFor(pending.length, stored)
  say(`Đã có ${files.length - pending.length} ảnh, còn ${pending.length} ảnh. Cần khoảng ${requests} lượt gọi.`)
  if (requests > maxRequests) throw new Error(`Cần ${requests} lượt gọi, quá mức ${maxRequests} cho một lần chạy.`)

  const result = { sent: 0, skipped: files.length - pending.length, wrong: [], failed: [], full: false }
  await pool(pending, sideBySide, async file => {
    if (result.full || result.failed.length >= maxFailures) return
    try {
      const body = await read(file.path)
      if (createHash('sha256').update(body).digest('hex') !== file.hash) { result.wrong.push(file.key); return }
      if (await store.putAll([{ key: file.key, body, type: file.type }]) === null) { result.full = true; return }
      if (++result.sent % 500 === 0) say(`Đã gửi ${result.sent}/${pending.length}`)
    } catch (error) { result.failed.push({ key: file.key, reason: error.message }) }
  })
  return { ...result, left: pending.length - result.sent - result.wrong.length }
}

async function main() {
  const options = process.argv.slice(2), folder = resolve(options.find(value => !value.startsWith('--')) ?? defaultFolder)
  const say = text => process.stdout.write(`${text}\n`), { files, ignored } = await listOriginals(folder)
  const bytes = files.reduce((sum, { size }) => sum + size, 0)
  say(`${folder}: ${files.length} ảnh gốc, ${(bytes / 1e9).toFixed(2)} GB${ignored ? `, bỏ qua ${ignored} file khác` : ''}`)
  if (options.includes('--dry-run')) {
    const requests = requestsFor(files.length, files.length)
    say(`Chạy thử, không gọi Oracle. Lần đầu cần nhiều nhất khoảng ${requests} lượt gọi (mức cho phép ${maxRequests}) và ${(bytes / 1e9).toFixed(2)} trong ${limits.oracle / 1e9} GB.`)
    return requests <= maxRequests && bytes <= limits.oracle
  }
  const settings = storeSettings(process.env).find(({ name }) => name === 'oracle')
  if (!settings) throw new Error('Chưa có khóa OCI_*. Xem docs/plan/DATA_SYNC.md.')
  const store = openStore(settings), result = await backup(store, files, { say }), used = await store.usage()
  say(`Đã gửi ${result.sent} ảnh, bỏ qua ${result.skipped} ảnh có sẵn. Kho: ${(used.bytes / 1e9).toFixed(2)} / ${used.limit / 1e9} GB.`)
  if (result.full) say('Kho đã tới mức dừng nên các ảnh còn lại chưa được gửi.')
  if (result.wrong.length) say(`${result.wrong.length} ảnh có nội dung không khớp tên file, không gửi: ${result.wrong.slice(0, 5).join(', ')}`)
  if (result.failed.length) say(`${result.failed.length} ảnh lỗi: ${result.failed.slice(0, 3).map(({ key, reason }) => `${key}: ${reason}`).join('; ')}`)
  return !result.left && !result.wrong.length
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { if (!await main()) process.exitCode = 1 } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1 }
}
