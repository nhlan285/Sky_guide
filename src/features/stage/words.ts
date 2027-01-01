import type { LiveCurrency, LiveItem, LiveOrigin, LivePrice, OriginKind } from '../../data/live/catalog.ts'
import type { Locale } from '../../shared/i18n/translations.ts'

type Pair = readonly [vi: string, en: string]
export const say = (locale: Locale, vi: string, en: string) => locale === 'vi' ? vi : en
const pick = (locale: Locale, pair: Pair) => pair[locale === 'vi' ? 0 : 1]

/** Chips above the items, in the order a player dresses. A type nobody listed yet falls under `other`. */
export type ItemGroup = 'cape' | 'outfit' | 'shoes' | 'mask' | 'hair' | 'accessory' | 'held' | 'furniture' | 'music' | 'emote' | 'other'
export const groups: readonly ItemGroup[] = ['cape', 'outfit', 'shoes', 'mask', 'hair', 'accessory', 'held', 'furniture', 'music', 'emote', 'other']
const groupNames: Record<ItemGroup, Pair> = {
  cape: ['Áo choàng', 'Capes'], outfit: ['Trang phục', 'Outfits'], shoes: ['Giày', 'Shoes'], mask: ['Mặt nạ', 'Masks'], hair: ['Tóc', 'Hair'], accessory: ['Phụ kiện', 'Accessories'],
  held: ['Cầm tay', 'Held'], furniture: ['Đồ đặt', 'Placeable'], music: ['Bản nhạc', 'Sheets'], emote: ['Biểu cảm', 'Emotes'], other: ['Khác', 'Other'],
}
const types: Record<string, { group: ItemGroup; name: Pair }> = {
  Cape: { group: 'cape', name: ['Áo choàng', 'Cape'] },
  Outfit: { group: 'outfit', name: ['Trang phục', 'Outfit'] }, OutfitShoes: { group: 'outfit', name: ['Trang phục kèm giày', 'Outfit with shoes'] },
  Shoes: { group: 'shoes', name: ['Giày', 'Shoes'] }, Mask: { group: 'mask', name: ['Mặt nạ', 'Mask'] }, Hair: { group: 'hair', name: ['Tóc', 'Hair'] },
  HairAccessory: { group: 'accessory', name: ['Phụ kiện tóc', 'Hair accessory'] }, HeadAccessory: { group: 'accessory', name: ['Phụ kiện đầu', 'Head accessory'] },
  FaceAccessory: { group: 'accessory', name: ['Phụ kiện mặt', 'Face accessory'] }, Necklace: { group: 'accessory', name: ['Vòng cổ', 'Necklace'] },
  Held: { group: 'held', name: ['Đồ cầm tay', 'Held prop'] }, Prop: { group: 'furniture', name: ['Đồ đặt', 'Placeable prop'] }, Furniture: { group: 'furniture', name: ['Đồ nội thất', 'Furniture'] },
  Music: { group: 'music', name: ['Bản nhạc', 'Music sheet'] },
  Emote: { group: 'emote', name: ['Biểu cảm', 'Emote'] }, Stance: { group: 'emote', name: ['Dáng đứng', 'Stance'] }, Call: { group: 'emote', name: ['Tiếng gọi', 'Call'] },
}
export const groupOf = (type: string): ItemGroup => types[type]?.group ?? 'other'
export const groupName = (group: ItemGroup, locale: Locale) => pick(locale, groupNames[group])
export const typeName = ({ type, instrument }: Pick<LiveItem, 'type' | 'instrument'>, locale: Locale) =>
  instrument ? say(locale, 'Nhạc cụ', 'Instrument') : types[type] ? pick(locale, types[type].name) : type

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/**
 * What to print under a picture. Most items carry their spirit's name and their type, which the
 * screen shows already, so the type alone says it. Anything with a name of its own keeps it.
 */
export function shortName(item: LiveItem, spiritName: string | undefined, locale: Locale): string {
  const rest = plain(item.name.replace(spiritName ?? '', '')), known = plain(types[item.type]?.name[1] ?? item.type)
  return spiritName && (!rest || known.includes(rest) || rest === plain(item.type)) ? typeName(item, locale) : item.name
}

const kinds: Record<OriginKind, { one: Pair; many: Pair }> = {
  season: { one: ['Mùa', 'Season'], many: ['Các mùa', 'Seasons'] }, realm: { one: ['Vùng đất', 'Realm'], many: ['Vùng đất', 'Realms'] },
  event: { one: ['Sự kiện', 'Event'], many: ['Sự kiện', 'Events'] }, shop: { one: ['Cửa hàng', 'Shop'], many: ['Cửa hàng', 'Shops'] },
}
export const kindName = (kind: OriginKind, locale: Locale, many = false) => pick(locale, kinds[kind][many ? 'many' : 'one'])

const currencies: Record<LiveCurrency, Pair> = {
  candles: ['nến', 'candles'], hearts: ['tim', 'hearts'], ascendedCandles: ['nến thăng hoa', 'ascended candles'],
  seasonalCandles: ['nến mùa', 'season candles'], seasonalHearts: ['tim mùa', 'season hearts'], eventCandles: ['vé sự kiện', 'event currency'],
}
const when: Record<LivePrice['at'], Pair> = {
  always: ['Luôn có', 'Always available'], season: ['Trong mùa', 'During the season'], event: ['Trong sự kiện', 'During the event'],
  visit: ['Khi spirit ghé lại', 'When the spirit returns'], shop: ['Trong cửa hàng', 'In the shop'],
}
export const priceMoment = (price: LivePrice, locale: Locale) => pick(locale, when[price.at])
export function priceText({ costs, usd, bundle }: LivePrice, locale: Locale): string {
  const parts = Object.entries(costs ?? {}).map(([currency, amount]) => `${amount.toLocaleString(locale)} ${pick(locale, currencies[currency as LiveCurrency] ?? [currency, currency])}`)
  if (usd) parts.push(`${usd.toLocaleString(locale, { style: 'currency', currency: 'USD' })}${bundle ? say(locale, ' cả gói', ' bundle') : ''}`)
  return parts.join(say(locale, ' hoặc ', ' or '))
}
/** The price to show on a card: what it costs now if its spirit came back, else what it first cost. */
export function cardPrice({ prices = [], levels, pass }: LiveItem, locale: Locale): string {
  const price = [...prices].reverse().find(({ costs, usd }) => costs || usd)
  if (price) return priceText(price, locale)
  if (pass) return 'Season Pass'
  return levels && levels > 1 ? say(locale, `${levels} cấp`, `${levels} levels`) : prices.length ? say(locale, 'Mở theo cây', 'From the tree') : ''
}

/** Search without accents, so "ao choang" finds "Áo choàng". */
export const foldText = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()
export function searchText(item: LiveItem, ...more: (string | undefined)[]): string {
  const words = types[item.type]
  return foldText([item.name, item.type, ...words ? words.name : [], ...words ? groupNames[words.group] : [], item.instrument ? 'Nhạc cụ Instrument' : '', ...more].filter(Boolean).join(' '))
}

/** Short enough to stand under an emblem. */
export const originLabel = ({ kind, short, name }: Pick<LiveOrigin, 'kind' | 'short' | 'name'>) => kind === 'shop' ? name : short || name
