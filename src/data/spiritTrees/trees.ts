import release from '../../../data/public/sky-spirit-trees-v1-bd29139e92f9/trees.json' with { type: 'json' }
import manifest from '../../../data/public/sky-spirit-trees-v1-bd29139e92f9/manifest.json' with { type: 'json' }
import { correctPrices, validateSpiritTrees } from './model.ts'
import type { PriceCorrection, TreeSpirit } from './model.ts'

const result = validateSpiritTrees(release)
if (!result.valid || result.value.dataVersion !== manifest.dataVersion) throw new Error('Invalid spirit tree release.')

// K15 repeats the cape's in-season amount (20) as its returning price. The Wiki and K17 both list 70 candles.
export const priceCorrections: readonly PriceCorrection[] = [
  { itemId: 'tsa-cosmetic-1228', variant: 'return', costs: [{ currency: 'candles', amount: 70 }], sourceUrl: 'https://sky-children-of-the-light.fandom.com/wiki/Ceasing_Commodore', checkedOn: '2026-12-26' },
]
export const treesManifest = manifest
export const treeSpirits = correctPrices(result.value.spirits, priceCorrections)
export const treeSpiritById = new Map(treeSpirits.map(spirit => [spirit.id, spirit]))
/** Every item in a tree belongs to exactly one spirit. */
export const ownerByItem = new Map<string, TreeSpirit>(treeSpirits.flatMap(spirit => spirit.trees.flatMap(tree => tree.nodes.map(({ itemId }) => [itemId, spirit] as const))))
export const treeSourceUrl = (path: string) => `https://github.com/${manifest.source.repository}/blob/${manifest.source.revision}/packages/utility/source/${path}`
