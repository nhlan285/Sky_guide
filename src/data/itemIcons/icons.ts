import release from '../../../data/public/sky-item-icons-v1-3cb99790b5fc/icons.json' with { type: 'json' }
import manifest from '../../../data/public/sky-item-icons-v1-3cb99790b5fc/manifest.json' with { type: 'json' }
import storage from '../itemLookup/assetStorage.json' with { type: 'json' }
import { validateItemIcons } from './model.ts'
import type { ItemLabel, WikiFile } from './model.ts'

const result = validateItemIcons(release)
if (!result.valid || result.value.dataVersion !== manifest.dataVersion) throw new Error('Invalid item icon release.')
const { files, items, misplaced } = result.value, fileById = new Map(files.map(file => [file.mediaId, file]))
const labelOf = (itemId: string): ItemLabel | null => Object.hasOwn(items, itemId) ? items[itemId] : null

export const iconManifest = manifest
export const itemLabels = items
export const inCatalogue = (itemId: string) => Object.hasOwn(items, itemId)
export const fileUrl = (file: WikiFile, size: 'cards' | 'detail' = 'cards') => `${storage.baseUrl}/${size}/${file.hash}.webp`
export const filePageUrl = (file: WikiFile) => `https://sky-children-of-the-light.fandom.com/wiki/File:${encodeURIComponent(file.file.replaceAll(' ', '_'))}`
/** The game's own drawing of an item: the image every list, tree and card shows. */
export const itemIcon = (itemId: string): WikiFile | null => fileById.get(labelOf(itemId)?.icon ?? '') ?? null
export const isIconFile = (mediaId: string) => fileById.get(mediaId)?.role === 'icon'

/**
 * Splits an item's own images: the picture of the item, then the rest. Icons and pictures of other items are left out.
 * `extra` is a labelled picture the image manifest does not list for this item.
 */
export function illustrate<Image extends { mediaId: string }>(itemId: string, images: readonly Image[]): { main: Image | null; extra: WikiFile | null; others: Image[] } {
  const shown = images.filter(({ mediaId }) => !isIconFile(mediaId) && !misplaced[itemId]?.includes(mediaId)), picture = labelOf(itemId)?.picture
  const labelled = shown.find(({ mediaId }) => mediaId === picture) ?? null, extra = labelled ? null : fileById.get(picture ?? '') ?? null
  const main = labelled ?? (extra ? null : shown[0] ?? null)
  return { main, extra, others: shown.filter(image => image !== main) }
}
