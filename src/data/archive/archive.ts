import release from '../../../data/public/sky-archive-v1-bd29139e92f9/archive.json' with { type: 'json' }
import manifest from '../../../data/public/sky-archive-v1-bd29139e92f9/manifest.json' with { type: 'json' }
import { validateArchive } from './model.ts'

const result = validateArchive(release)
if (!result.valid || result.value.dataVersion !== manifest.dataVersion) throw new Error('Invalid Sky archive release.')

export const archive = result.value
export const archiveManifest = manifest
export const spiritById = new Map(archive.spirits.map(spirit => [spirit.id, spirit]))
export const seasonById = new Map(archive.seasons.map(season => [season.id, season]))
export const archiveFileUrl = (path: string) => `https://github.com/${manifest.source.repository}/blob/${manifest.source.revision}/packages/utility/source/${path}`
