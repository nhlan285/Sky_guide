import { enumeration, failure, nullable, object, success, validateDateTime, validateId } from '../core/index.ts'
import type { DateTime, ID, ValidationError, ValidationResult } from '../core/index.ts'
import { array, boolean, nonBlank } from '../catalog/shared.ts'

export const treeCurrencies = ['candles', 'hearts', 'ascendedCandles', 'seasonalCandles', 'seasonalHearts'] as const
export type TreeCurrency = typeof treeCurrencies[number]
export const nodeTypes = ['hair', 'mask', 'face-accessory', 'cape', 'outfit', 'shoes', 'head-accessory', 'neck-accessory', 'prop', 'instrument', 'music-sheet', 'expression', 'other',
  'heart', 'seasonal-heart', 'blessing', 'wing-buff', 'quest', 'trust', 'dye', 'spell'] as const
export type NodeType = typeof nodeTypes[number]
export interface NodeCost { currency: TreeCurrency; amount: number }
export interface TreeNode {
  id: string
  /** Rows count from the bottom, as in the game. */
  level: number; side: 'left' | 'middle' | 'right'
  /** Position in a side branch: 0 grows from the trunk, 1 from that item, and so on. */
  depth: number; parentId: string | null
  itemId: ID; type: NodeType; word: string | null; number: number | null; name: string | null; grade: number | null
  costs: NodeCost[]; realMoney: boolean; seasonPass: boolean
}
/** `seasonal`: during its season. `return`: the latest known visit. `standard`: always open. */
export type TreeVariant = 'seasonal' | 'return' | 'standard'
/** `branches` opens item by item. `tiers` opens row by row through friendship, so its items have no parents. */
export interface FriendshipTree { variant: TreeVariant; layout: 'branches' | 'tiers'; nodes: TreeNode[] }
export type SpiritKind = 'regular' | 'elder' | 'seasonal' | 'guide'
export interface TreeSpirit { id: ID; name: string; kind: SpiritKind; seasonId: ID | null; realm: string | null; path: string; trees: FriendshipTree[] }
/** A price of the release that two other sources contradict. The release itself stays as published. */
export interface PriceCorrection { itemId: ID; variant: TreeVariant; costs: NodeCost[]; sourceUrl: string; checkedOn: string }
export interface SpiritTrees { schemaVersion: 1; dataVersion: string; generatedAt: DateTime; sourceIds: 'K15'[]; fixture: false; spirits: TreeSpirit[] }

const whole = (minimum: number) => (input: unknown) => Number.isSafeInteger(input) && Number(input) >= minimum ? success(Number(input)) : failure('invalid_value', `Expected an integer of at least ${minimum}.`)
const node = (value: unknown) => object<TreeNode>(value, {
  id: validateId, level: whole(1), side: enumeration(['left', 'middle', 'right']), depth: whole(0), parentId: nullable(validateId), itemId: validateId, type: enumeration(nodeTypes),
  word: nullable(nonBlank), number: nullable(whole(1)), name: nullable(nonBlank), grade: nullable(whole(2)),
  costs: array(cost => object<NodeCost>(cost, { currency: enumeration(treeCurrencies), amount: whole(1) })), realMoney: boolean, seasonPass: boolean,
})

/** Structure first, then identity, tree shape and one owner per item. */
export function validateSpiritTrees(input: unknown): ValidationResult<SpiritTrees> {
  const result = object<SpiritTrees>(input, {
    schemaVersion: value => value === 1 ? success(1 as const) : failure('invalid_value', 'Unsupported tree version.'),
    dataVersion: validateId, generatedAt: validateDateTime, sourceIds: array(enumeration(['K15'])),
    fixture: value => value === false ? success(false as const) : failure('invalid_value', 'The public trees must be non-fixture.'),
    spirits: array(value => object<TreeSpirit>(value, {
      id: validateId, name: nonBlank, kind: enumeration(['regular', 'elder', 'seasonal', 'guide']), seasonId: nullable(validateId), realm: nullable(validateId), path: nonBlank,
      trees: array(tree => object<FriendshipTree>(tree, { variant: enumeration(['seasonal', 'return', 'standard']), layout: enumeration(['branches', 'tiers']), nodes: array(node) })),
    })),
  })
  if (!result.valid) return result
  const errors: ValidationError[] = [], spiritIds = new Set<ID>(), owners = new Map<ID, ID>()
  const reject = (path: ValidationError['path'], code: ValidationError['code'], message: string) => { errors.push({ path, code, message }) }
  for (const [at, spirit] of result.value.spirits.entries()) {
    if (spiritIds.has(spirit.id)) reject(['spirits', at, 'id'], 'duplicate_id', 'Spirit IDs must be unique.')
    spiritIds.add(spirit.id)
    if ((spirit.seasonId === null) === (spirit.realm === null)) reject(['spirits', at], 'invalid_relationship', 'A spirit belongs to one season or one realm.')
    if (new Set(spirit.trees.map(({ variant }) => variant)).size !== spirit.trees.length) reject(['spirits', at, 'trees'], 'duplicate_id', 'One tree per variant.')
    for (const [index, { variant, layout, nodes }] of spirit.trees.entries()) {
      const path = ['spirits', at, 'trees', index], seen = new Set<string>(), items = new Set<ID>()
      if ((variant === 'standard') !== (spirit.realm !== null)) reject(path, 'invalid_relationship', 'Only realm spirits have a standard tree.')
      if (!nodes.length) reject(path, 'invalid_value', 'A tree has at least one item.')
      for (const entry of nodes) {
        if (seen.has(entry.id)) reject([...path, entry.id], 'duplicate_id', 'Node IDs must be unique in a tree.')
        // Parents come first, so a tree cannot contain a cycle. Only the root has none.
        const isRoot = layout === 'tiers' || !seen.size
        if (isRoot ? entry.parentId !== null : entry.parentId === null || !seen.has(entry.parentId)) reject([...path, entry.id, 'parentId'], 'unknown_reference', 'An item grows from an earlier item of the same tree.')
        seen.add(entry.id)
        if (items.has(entry.itemId) || (owners.get(entry.itemId) ?? spirit.id) !== spirit.id) reject([...path, entry.id, 'itemId'], 'duplicate_id', 'An item has one place in one spirit’s tree.')
        items.add(entry.itemId); owners.set(entry.itemId, spirit.id)
      }
    }
  }
  return errors.length ? { valid: false, errors } : result
}

/** How an item is obtained when the source lists no in-game price for it. */
export type Payment = 'price' | 'memory' | 'task' | 'pass' | 'money' | 'unlisted'
export function paymentOf(entry: TreeNode, tree: FriendshipTree, kind: SpiritKind): Payment {
  if (entry.costs.length) return 'price'
  if (entry.realMoney) return 'money'
  if (entry.seasonPass) return 'pass'
  if (entry.type === 'quest' || entry.type === 'trust') return 'task'
  // Reliving a spirit's memory teaches the first level of its expression.
  if (entry === tree.nodes[0] && entry.type === 'expression' && (kind === 'regular' || kind === 'seasonal')) return 'memory'
  return 'unlisted'
}

/** The item and everything below it that must be bought first. */
export function pathTo(tree: FriendshipTree, itemId: ID): TreeNode[] {
  const byId = new Map(tree.nodes.map(entry => [entry.id, entry])), path: TreeNode[] = []
  for (let entry = tree.nodes.find(value => value.itemId === itemId); entry; entry = entry.parentId === null ? undefined : byId.get(entry.parentId)) path.unshift(entry)
  return path
}
/** The item and everything that can only be bought after it. */
export function above(tree: FriendshipTree, itemId: ID): TreeNode[] {
  return tree.nodes.filter(entry => pathTo(tree, entry.itemId).some(value => value.itemId === itemId))
}
export function totalOf(nodes: readonly TreeNode[]): NodeCost[] {
  return treeCurrencies.map(currency => ({ currency, amount: nodes.flatMap(({ costs }) => costs).filter(cost => cost.currency === currency).reduce((sum, cost) => sum + cost.amount, 0) })).filter(({ amount }) => amount > 0)
}
/** Items left to buy, bottom first: each wanted item with its path, minus what the player owns. */
export function toBuy(tree: FriendshipTree, wanted: ReadonlySet<ID>, owned: ReadonlySet<ID>): TreeNode[] {
  const needed = new Set(tree.nodes.filter(({ itemId }) => wanted.has(itemId) && !owned.has(itemId)).flatMap(({ itemId }) => pathTo(tree, itemId)))
  return tree.nodes.filter(entry => needed.has(entry) && !owned.has(entry.itemId))
}

export function correctPrices(spirits: readonly TreeSpirit[], corrections: readonly PriceCorrection[]): TreeSpirit[] {
  return spirits.map(spirit => ({ ...spirit, trees: spirit.trees.map(tree => ({ ...tree, nodes: tree.nodes.map(entry => {
    const correction = corrections.find(({ itemId, variant }) => itemId === entry.itemId && variant === tree.variant)
    return correction ? { ...entry, costs: correction.costs } : entry
  }) })) }))
}

export interface PlacedNode { entry: TreeNode; column: 0 | 1 | 2; row: number }
export interface TreeLayout { rows: number; nodes: PlacedNode[]; links: { from: PlacedNode; to: PlacedNode }[] }
const columns = { left: 0, middle: 1, right: 2 } as const
/**
 * Where each item hangs, counted in rows from the ground. Side items start half a
 * row above the trunk item they grow from, and the trunk waits for them.
 */
export function layoutTree(tree: FriendshipTree): TreeLayout {
  const placed = new Map<string, PlacedNode>(), nodes: PlacedNode[] = [], tops: Record<TreeNode['side'], number> = { left: -1, middle: -1, right: -1 }
  let trunk = -1, level = 0
  for (const entry of tree.nodes) {
    if (tree.layout === 'branches' && entry.level !== level) {
      level = entry.level
      const sides = tree.nodes.filter(value => value.level === level && value.side !== 'middle').map(({ side }) => tops[side] + .5)
      trunk = Math.max(trunk + 1, ...sides)
    }
    const row = tree.layout === 'tiers' ? entry.level - 1 : entry.side === 'middle' ? trunk : trunk + .5 + entry.depth
    const node: PlacedNode = { entry, column: columns[entry.side], row }
    tops[entry.side] = row
    placed.set(entry.id, node); nodes.push(node)
  }
  return { rows: Math.max(...nodes.map(({ row }) => row)) + 1, nodes, links: nodes.flatMap(to => to.entry.parentId === null ? [] : [{ from: placed.get(to.entry.parentId)!, to }]) }
}
