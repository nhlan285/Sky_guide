import { catalogResult } from '../../data/itemLookup/catalog.ts'
import { origins, spirits } from '../../data/live/catalog.ts'
import { withoutOldFilters } from './oldFilters.ts'
import { plainName as plain } from './stageLink.ts'
import type { ItemGroup } from './words.ts'

const kinds: Record<string, ItemGroup> = {
  cape: 'cape', outfit: 'outfit', shoes: 'shoes', mask: 'mask', hair: 'hair', 'head-accessory': 'accessory', 'face-accessory': 'accessory', 'neck-accessory': 'accessory', accessory: 'accessory',
  prop: 'held', instrument: 'held', 'music-sheet': 'music', expression: 'emote', top: 'outfit', bottom: 'outfit',
}
/** Filters of the older list, by name, since both catalogues spell seasons and spirits alike. */
export function translateOldFilters(params: URLSearchParams): URLSearchParams {
  const next = withoutOldFilters(params), catalog = catalogResult.valid ? catalogResult.value : null
  const season = catalog?.seasons.find(({ id }) => id === params.get('season')), spirit = catalog?.spirits.find(({ id }) => id === params.get('spirit'))
  const origin = season && origins.find(({ kind, name }) => kind === 'season' && plain(name) === plain(season.name.default)), who = spirit && spirits.find(({ name }) => plain(name) === plain(spirit.name.default))
  const group = kinds[params.get('category') ?? ''] ?? kinds[params.get('slot') ?? '']
  if (origin ?? who) next.set('origin', (origin?.id ?? who?.origin)!)
  if (who && (!origin || who.origin === origin.id)) next.set('by', who.id)
  if (group) next.set('type', group)
  return next
}
