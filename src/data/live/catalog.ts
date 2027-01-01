import source from '../../../data/live/catalog.json' with { type: 'json' }

/** Where the drawing sits inside its picture: left, top, width and height in thousandths, then width by height in hundredths. */
export type LiveBox = readonly [number, number, number, number, number]
export type OriginKind = 'season' | 'realm' | 'event' | 'shop'
export type LiveCurrency = 'candles' | 'hearts' | 'ascendedCandles' | 'seasonalCandles' | 'seasonalHearts' | 'eventCandles'
/** `at` says when this price holds: in its season, at an event, when its spirit visits, in a shop, or always. */
export interface LivePrice { at: 'always' | 'season' | 'event' | 'visit' | 'shop'; costs?: Partial<Record<LiveCurrency, number>>; usd?: number; bundle?: boolean }
export interface LiveOrigin { id: string; kind: OriginKind; name: string; short: string; icon?: string; date?: string; end?: string; runs?: number; wiki?: string }
export interface LiveSpirit { id: string; name: string; type: string; origin: string; picture?: string; box?: LiveBox; wiki?: string }
export interface LiveItem {
  id: number; type: string; name: string; origin: string; spirit?: string; icon?: string; picture?: string; box?: LiveBox; prices?: LivePrice[]
  /** Id in the older catalogue, which has a page of its own for the item. */
  legacy?: string
  /** An emote with several levels is one item. */
  levels?: number
  ultimate?: boolean; pass?: boolean; dye?: boolean; instrument?: boolean; wiki?: string
}

export const origins = source.origins as readonly LiveOrigin[]
export const spirits = source.spirits as unknown as readonly LiveSpirit[]
export const items = source.items as unknown as readonly LiveItem[]
export const liveVersion = source.source.version

const index = <Value extends { id: string | number }>(list: readonly Value[]) => new Map(list.map(value => [value.id, value]))
const byKey = <Value>(list: readonly Value[], key: (value: Value) => string | undefined) => {
  const groups = new Map<string, Value[]>()
  for (const value of list) { const name = key(value); if (name) groups.set(name, [...groups.get(name) ?? [], value]) }
  return groups
}
export const originById = index(origins) as ReadonlyMap<string, LiveOrigin>
export const spiritById = index(spirits) as ReadonlyMap<string, LiveSpirit>
export const itemById = index(items) as ReadonlyMap<number, LiveItem>
export const itemByLegacy: ReadonlyMap<string, LiveItem> = new Map(items.flatMap(item => item.legacy ? [[item.legacy, item]] : []))

const itemsOfSpirit = byKey(items, item => item.spirit), itemsOfOrigin = byKey(items, item => item.origin), spiritsOfOrigin = byKey(spirits, spirit => spirit.origin)
export const itemsBySpirit = (id: string): readonly LiveItem[] => itemsOfSpirit.get(id) ?? []
/** Everything that came with a season, a realm, an event or a shop. */
export const itemsByOrigin = (id: string): readonly LiveItem[] => itemsOfOrigin.get(id) ?? []
/** The spirits of a place that have something to offer. */
export const castOf = (id: string): readonly LiveSpirit[] => (spiritsOfOrigin.get(id) ?? []).filter(spirit => itemsOfSpirit.has(spirit.id))
export const itemsWithoutSpirit = (id: string) => itemsByOrigin(id).filter(({ spirit }) => !spirit)

/** Newest first, the way the source lists them. */
export const originsOfKind = (kind: OriginKind) => origins.filter(origin => origin.kind === kind && itemsOfOrigin.has(origin.id))
export const seasons = originsOfKind('season')
/** The season running on a day, or else the last one that began. */
export function seasonOn(day: string): LiveOrigin {
  const begun = seasons.filter(({ date }) => date && date <= day)
  return begun.reduce((latest, season) => season.date! > latest.date! ? season : latest, begun[0] ?? seasons[0])
}

export type PictureSize = 'thumbnails' | 'cards' | 'detail'
export const pictureUrl = (hash: string, size: PictureSize = 'cards') => `/assets/items/${size}/${hash}.webp`
