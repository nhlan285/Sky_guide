import release from '../../../data/public/sky-archive-v1-bd29139e92f9/archive.json' with { type: 'json' }
import manifest from '../../../data/public/sky-archive-v1-bd29139e92f9/manifest.json' with { type: 'json' }
import dates from '../../../data/live/dates.json' with { type: 'json' }
import { withLiveDates } from './live.ts'
import { validateArchive } from './model.ts'

const result = validateArchive(release)
if (!result.valid || result.value.dataVersion !== manifest.dataVersion) throw new Error('Invalid Sky archive release.')

/** The reviewed release alone, as `archiveManifest` describes it. */
export const pinnedArchive = result.value
/** The release plus the seasons, event runs and visits that the daily update has added since. */
export const archive = withLiveDates(pinnedArchive, dates)
export const archiveManifest = manifest
export const liveSource = { version: dates.source.version, url: `https://github.com/${dates.source.repository}` }
export const spiritById = new Map(archive.spirits.map(spirit => [spirit.id, spirit]))
export const seasonById = new Map(archive.seasons.map(season => [season.id, season]))
/** Live records carry the address of their own source instead of a path in the release. */
export const archiveFileUrl = (path: string) => path.startsWith('https://') ? path : `https://github.com/${manifest.source.repository}/blob/${manifest.source.revision}/packages/utility/source/${path}`
