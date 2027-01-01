import { setTimeout } from 'node:timers'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'

// K17: SkyGame-Data, MIT. The npm registry publishes a SHA-512 for every version, so the
// bytes are checked before anything is read from them.
export const sourcePackage = { name: 'skygame-data', repository: 'Silverfeelin/SkyGame-Data', license: 'MIT', file: 'package/assets/everything.json' }
const registry = 'https://registry.npmjs.org/'

export async function download(url, { limit = 64 * 1024 * 1024, timeout = 60000, fetcher = globalThis.fetch } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetcher(url, { signal: globalThis.AbortSignal.timeout(timeout), headers: { 'User-Agent': 'sky-guide-data-sync' } })
      if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}: ${url}`), { final: response.status < 500 && response.status !== 429 })
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length > limit) throw Object.assign(new Error(`Too large: ${url}`), { final: true })
      return { bytes, type: response.headers.get('content-type') ?? '' }
    } catch (error) {
      if (error.final || attempt === 4) throw error
      await new Promise(resolve => setTimeout(resolve, attempt * 1500))
    }
  }
}

/** One file of a .tgz. The archive is small and already checked, so a full tar reader is not needed. */
export function readTarball(tarball, wanted) {
  const tar = gunzipSync(tarball, { maxOutputLength: 256 * 1024 * 1024 })
  const text = (from, length) => tar.toString('utf8', from, from + length).replace(/\0.*$/s, '').trim()
  for (let at = 0; at + 512 <= tar.length;) {
    const name = text(at, 100), size = Number.parseInt(text(at + 124, 12) || '0', 8), prefix = text(at + 345, 155)
    if (!name) break
    if (!Number.isSafeInteger(size)) throw new Error('Unreadable package archive')
    if ((prefix ? `${prefix}/${name}` : name) === wanted) return tar.subarray(at + 512, at + 512 + size)
    at += 512 + Math.ceil(size / 512) * 512
  }
  throw new Error(`The package has no ${wanted}`)
}

export async function latestVersion(options) {
  const { bytes } = await download(`${registry}${sourcePackage.name}/latest`, options), { version, dist } = JSON.parse(bytes)
  if (!/^\d+\.\d+\.\d+$/.test(version) || !/^sha512-[A-Za-z0-9+/=]+$/.test(dist?.integrity) || dist.tarball !== `${registry}${sourcePackage.name}/-/${sourcePackage.name}-${version}.tgz`) throw new Error('Unexpected package listing')
  return { version, integrity: dist.integrity, tarball: dist.tarball }
}
export async function readVersion({ integrity, tarball }, options) {
  const { bytes } = await download(tarball, options)
  if (`sha512-${createHash('sha512').update(bytes).digest('base64')}` !== integrity) throw new Error('The package does not match its published checksum')
  return JSON.parse(readTarball(bytes, sourcePackage.file))
}
