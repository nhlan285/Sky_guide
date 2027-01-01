import { failure, success } from '../../data/core/index.ts'
import type { ValidationResult } from '../../data/core/index.ts'
import { itemById, items } from '../../data/live/catalog.ts'
import type { LiveCurrency, LiveItem } from '../../data/live/catalog.ts'
import { bareHeads, bareNape, wornById } from '../../data/live/wear.ts'
import type { Placed, Worn } from '../../data/live/wear.ts'
import { createVersionedStorage } from '../../shared/storage/versionedStorage.ts'
import type { KeyStorage } from '../../shared/storage/versionedStorage.ts'

/** The places a player can dress, in the game's own division. One item each. */
export const parts = ['outfit', 'shoes', 'cape', 'hair', 'mask', 'face', 'neck', 'hairpin', 'head', 'held'] as const
export type Part = typeof parts[number]
const partOfType: Record<string, Part> = { Outfit: 'outfit', OutfitShoes: 'outfit', Shoes: 'shoes', Cape: 'cape', Hair: 'hair', Mask: 'mask', FaceAccessory: 'face', Necklace: 'neck', HairAccessory: 'hairpin', HeadAccessory: 'head', Held: 'held' }
export const partOf = ({ type }: Pick<LiveItem, 'type'>): Part | undefined => partOfType[type]
export const itemsForPart = (part: Part): readonly LiveItem[] => items.filter(item => partOf(item) === part && (item.picture ?? item.icon))

/** A look is the numbers of its items, in the order of `parts`. */
export type Look = readonly number[]
/** Worn when nothing else is chosen, so the figure is never without clothes. */
export const baseOutfit = 1
const partOfId = (id: number) => { const item = itemById.get(id); return item && partOf(item) }
const ordered = (ids: readonly number[]) => [...ids].sort((a, b) => parts.indexOf(partOfId(a)!) - parts.indexOf(partOfId(b)!))

/** Keeps what exists and can be worn, one item for each place. Later ids win. */
export function tidyLook(ids: readonly number[]): Look {
  const chosen = new Map<Part, number>()
  for (const id of ids) { const part = partOfId(id); if (part) chosen.set(part, id) }
  const outfit = itemById.get(chosen.get('outfit') ?? 0)
  // An outfit that comes with its shoes leaves no room for others.
  if (outfit?.type === 'OutfitShoes') chosen.delete('shoes')
  return ordered([...chosen.values()])
}
export const inPart = (look: Look, part: Part): LiveItem | undefined => itemById.get(look.find(id => partOfId(id) === part) ?? 0)
/** Puts an item on, or takes it off when it is worn already. */
export function toggle(look: Look, item: LiveItem): Look {
  if (look.includes(item.id)) return look.filter(id => id !== item.id)
  const part = partOf(item)
  if (!part) return look
  // Choosing shoes means wanting to see them, so an outfit with shoes of its own steps aside.
  const kept = look.filter(id => partOfId(id) !== part && !(part === 'shoes' && itemById.get(id)?.type === 'OutfitShoes'))
  return tidyLook([...kept, item.id])
}

export const lookToText = (look: Look) => look.join('-')
export const lookFromText = (text: string | null): Look => text && /^\d{1,6}(-\d{1,6}){0,19}$/.test(text) ? tidyLook(text.split('-').map(Number)) : []
export const lookUrl = (look: Look, origin = '') => `${origin}/wardrobe?look=${lookToText(look)}`

export interface Total { costs: [LiveCurrency, number][]; usd: number; unpriced: number }
/** What the look costs at each item's latest price. */
export function totalOf(look: Look): Total {
  const costs = new Map<LiveCurrency, number>()
  let usd = 0, unpriced = 0
  for (const id of look) {
    const price = [...itemById.get(id)?.prices ?? []].reverse().find(entry => entry.costs || entry.usd)
    if (!price) { if (id !== baseOutfit) unpriced++; continue }
    if (price.costs) for (const [currency, amount] of Object.entries(price.costs) as [LiveCurrency, number][]) costs.set(currency, (costs.get(currency) ?? 0) + amount)
    else usd += price.usd ?? 0
  }
  return { costs: [...costs], usd: Math.round(usd * 100) / 100, unpriced }
}

const any = <Value>(list: readonly Value[], random: () => number): Value | undefined => list[Math.floor(random() * list.length)]
/** A full look made of things that can be drawn on the figure. */
export function randomLook(random: () => number = Math.random): Look {
  const chance: [Part, number][] = [['outfit', 1], ['hair', 1], ['cape', .85], ['mask', .5], ['shoes', .35], ['hairpin', .25], ['head', .25], ['neck', .3], ['face', .1]]
  return tidyLook(chance.flatMap(([part, likely]) => random() < likely ? any(itemsForPart(part).filter(({ id }) => wornById.has(id)), random)?.id ?? [] : []))
}

/** One picture on the figure, in units from the point between the eyes of the outfit's wearer. */
export interface Layer extends Placed { key: string; flip: boolean; dim?: boolean }
export type Side = 'front' | 'back'
const headTurn = -.19, sway = 1.75
const mirrored = ({ x, w }: Placed) => -(x + w)
/** A face turned to the side is narrower, so things for one turn are squeezed to fit another. */
const eyeGap = (turn: number) => 1.08 - .8 * Math.abs(turn)
const squeeze = (from: number, to: number) => Math.min(1.25, Math.max(.72, eyeGap(to) / eyeGap(from)))

/**
 * Lays the cut-outs over each other. The head of every picture is turned a little differently,
 * so each thing is moved, squeezed or mirrored to sit on the head of the chosen hair.
 */
export function layersOf(look: Look, side: Side): Layer[] {
  const worn = (part: Part): Worn | undefined => wornById.get(inPart(look, part)?.id ?? 0)
  const outfit = worn('outfit') ?? wornById.get(baseOutfit), hair = worn('hair'), mask = worn('mask'), cape = worn('cape'), shoes = worn('shoes'), body = outfit?.turn ?? 0, layers: Layer[] = []
  const add = (key: string, part: Placed | undefined | null, { dx = 0, flip = false, wide = 1, dim = false } = {}) => {
    if (part) layers.push({ key, hash: part.hash, x: (flip ? mirrored(part) : part.x) * wide + dx, y: part.y, w: part.w * wide, h: part.h, flip, ...dim && { dim } })
  }
  if (side === 'back') {
    const middle = sway * body, turned = (item: Worn) => ({ flip: true, dx: middle - sway * item.turn })
    add('outfit', outfit, { flip: true })
    if (shoes && outfit?.legs) add('shoes', shoes, { flip: true })
    add('cape', cape, { dx: middle })
    add('head', bareNape, { dx: middle })
    if (hair) add('hair', hair.back ?? hair, turned(hair))
    for (const part of ['hairpin', 'head'] as const) { const item = worn(part); if (item) add(`top-${part}`, item, turned(item)) }
    return layers
  }
  const turn = hair?.turn ?? mask?.turn ?? headTurn, dx = sway * (turn - body)
  const facing = (item: Worn) => { const flip = Math.abs(item.turn) > .12 && item.turn * turn < 0; return { flip, turn: flip ? -item.turn : item.turn } }
  add('cape', cape, { flip: true, dx: -sway * body, dim: true })
  add('outfit', outfit)
  if (shoes && outfit?.legs) add('shoes', shoes)
  if (mask) add('mask', mask, { dx, flip: facing(mask).flip, wide: squeeze(mask.turn, turn) })
  else {
    const heads = bareHeads.flatMap(head => [{ ...head, flip: false }, { ...head, turn: -head.turn, flip: true }])
    const head = heads.reduce<typeof heads[number] | null>((best, one) => !best || Math.abs(one.turn - turn) < Math.abs(best.turn - turn) ? one : best, null)
    if (head) add('head', head, { dx, flip: head.flip })
  }
  const face = worn('face'), neck = worn('neck')
  if (face) add('face', face, { dx, flip: facing(face).flip, wide: squeeze(face.turn, turn) })
  if (neck) add('neck', neck, { dx: -sway * .6 * body })
  add('hair', hair, { dx })
  for (const part of ['hairpin', 'head'] as const) { const item = worn(part); if (item) { const way = facing(item); add(`top-${part}`, item, { flip: way.flip, dx: dx - sway * (turn - way.turn) }) } }
  return layers
}
/** Chosen things that have no cut-out: they are shown beside the figure as their own picture. */
export const besideFigure = (look: Look): LiveItem[] => look.flatMap(id => { const item = itemById.get(id); return item && !wornById.has(id) ? [item] : [] })
/** True when the chosen shoes are hidden under a long outfit. */
export const shoesHidden = (look: Look) => { const outfit = wornById.get(inPart(look, 'outfit')?.id ?? baseOutfit); return Boolean(inPart(look, 'shoes') && wornById.has(inPart(look, 'shoes')!.id) && outfit && !outfit.legs) }

export interface SavedLook { id: string; name: string; items: number[] }
export interface ClosetState { draft: number[]; saved: SavedLook[] }
export const closetKey = 'sky-guide-looks'
export const maxSaved = 50, maxName = 60
const isIds = (input: unknown): input is number[] => Array.isArray(input) && input.length <= 20 && input.every(id => Number.isSafeInteger(id) && id > 0)
export function validateCloset(input: unknown): ValidationResult<ClosetState> {
  const bad = () => failure('invalid_value', 'Expected a wardrobe of looks.')
  if (!input || typeof input !== 'object' || !('draft' in input) || !('saved' in input) || !isIds(input.draft) || !Array.isArray(input.saved) || input.saved.length > maxSaved) return bad()
  const saved: SavedLook[] = []
  for (const entry of input.saved as unknown[]) {
    if (!entry || typeof entry !== 'object' || !('id' in entry) || !('name' in entry) || !('items' in entry) || typeof entry.id !== 'string' || !entry.id || entry.id.length > 64 || typeof entry.name !== 'string' || entry.name.length > maxName || !isIds(entry.items)) return bad()
    saved.push({ id: entry.id, name: entry.name, items: [...entry.items] })
  }
  return new Set(saved.map(({ id }) => id)).size === saved.length ? success({ draft: [...input.draft], saved }) : bad()
}
export const createClosetStorage = (storage: () => KeyStorage) => createVersionedStorage<ClosetState>({ key: closetKey, version: 1, defaultValue: { draft: [], saved: [] }, maxChars: 60_000, storage, validate: validateCloset })
