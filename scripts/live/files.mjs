import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

export const root = resolve(import.meta.dirname, '../..')
export const liveDir = join(root, 'data/live')
export const readJson = async (path, missing = null) => { try { return JSON.parse(await readFile(path, 'utf8')) } catch (error) { if (error.code === 'ENOENT') return missing; throw error } }
/** One record per line, so a Git diff shows exactly which items changed. */
export function lines(value) {
  const block = entry => Array.isArray(entry) ? entry.length ? `[\n${entry.map(row => JSON.stringify(row)).join(',\n')}\n]` : '[]' : JSON.stringify(entry)
  return `{\n${Object.entries(value).map(([key, entry]) => `${JSON.stringify(key)}: ${block(entry)}`).join(',\n')}\n}\n`
}
export const sorted = record => Object.fromEntries(Object.entries(record).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
/** Written beside the target first, so a stopped run never leaves half a file. */
export async function save(path, text) {
  await mkdir(dirname(path), { recursive: true })
  let before = null
  try { before = await readFile(path, 'utf8') } catch { /* New file. */ }
  if (before === text) return false
  await writeFile(`${path}.tmp`, text)
  await rename(`${path}.tmp`, path)
  return true
}
