import source from '../../../data/live/wear.json' with { type: 'json' }
import type { LiveItem } from './catalog.ts'

/** A cut-out and where it sits: in units (eyes to chin) from the point between the eyes, y downwards. */
export interface Placed { hash: string; x: number; y: number; w: number; h: number }
export type WearSlot = 'outfit' | 'shoes' | 'cape' | 'hair' | 'mask' | 'face' | 'neck' | 'top'
/** `turn`: how far the head looks to one side in the picture. `legs`: the outfit leaves the legs free for shoes. */
export interface Worn extends Placed { id: number; slot: WearSlot; from: string; turn: number; legs?: boolean; back?: Placed }
interface WearFile { heads?: readonly (Placed & { turn: number })[]; nape?: Placed; items: readonly Worn[] }

const file = source as unknown as WearFile
export const bareHeads = file.heads ?? []
export const bareNape = file.nape ?? null
export const wornItems = file.items
export const wornById: ReadonlyMap<number, Worn> = new Map(file.items.map(item => [item.id, item]))
/** Things held in the hand stand beside the figure, so they need no cut-out. */
export const isHeld = ({ type, picture, icon }: Pick<LiveItem, 'type' | 'picture' | 'icon'>) => type === 'Held' && Boolean(picture ?? icon)
export const canWear = (item: LiveItem) => wornById.has(item.id) || isHeld(item)
