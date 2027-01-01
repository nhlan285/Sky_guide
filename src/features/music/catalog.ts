import live from '../../../data/live/catalog.json' with { type: 'json' }

interface LiveItem { id: number; type: string; name: string; origin: string; spirit?: string; icon?: string; picture?: string; instrument?: boolean; legacy?: string }

export interface MusicItem {
  id: number
  name: string
  /** Id in the older catalogue, which item pages still use. */
  legacy: string | null
  spirit: string | null
  origin: string | null
  icon: string | null
  picture: string | null
}

const names = (list: readonly { id: string; name: string }[]) => new Map(list.map(({ id, name }) => [id, name]))
const spirits = names(live.spirits), origins = names(live.origins)
const toMusicItem = (item: LiveItem): MusicItem => ({
  id: item.id, name: item.name, legacy: item.legacy ?? null,
  spirit: spirits.get(item.spirit ?? '') ?? null, origin: origins.get(item.origin) ?? null,
  icon: item.icon ?? null, picture: item.picture ?? null,
})
const items = live.items as readonly LiveItem[]

export const instruments = items.filter(item => item.instrument).map(toMusicItem)
export const calls = items.filter(item => item.type === 'Call').map(toMusicItem)
/** Accepts the catalogue's number or the older `tsa-cosmetic-…` id. */
export const instrumentById = (id: string | null) => id ? instruments.find(item => String(item.id) === id || item.legacy === id) : undefined
export const assetUrl = (hash: string, size: 'thumbnails' | 'cards') => `/assets/items/${size}/${hash}.webp`
