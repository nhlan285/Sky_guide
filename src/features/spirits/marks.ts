import { useState } from 'react'
import { failure, object, success } from '../../data/core/index.ts'
import type { ID, ValidationResult } from '../../data/core/index.ts'
import { above, pathTo } from '../../data/spiritTrees/model.ts'
import type { FriendshipTree } from '../../data/spiritTrees/model.ts'
import { createVersionedStorage } from '../../shared/storage/versionedStorage.ts'
import type { KeyStorage } from '../../shared/storage/versionedStorage.ts'

/** What the player ticked, by item, so a mark follows its item from the season tree to the returning one. */
export interface SpiritMarks { wanted: ID[]; owned: ID[] }
export const spiritMarksKey = 'sky-guide-spirit-marks'
const itemIds = (input: unknown): ValidationResult<ID[]> => Array.isArray(input) && input.length <= 5000 && new Set(input).size === input.length && input.every(id => typeof id === 'string' && /^tsa-cosmetic-\d{1,6}$/.test(id))
  ? success([...input] as ID[]) : failure('invalid_value', 'Expected distinct item IDs.')
export const validateSpiritMarks = (input: unknown) => object<SpiritMarks>(input, { wanted: itemIds, owned: itemIds })
export const createSpiritMarkStorage = (storage: () => KeyStorage) => createVersionedStorage<SpiritMarks>({ key: spiritMarksKey, version: 1, defaultValue: { wanted: [], owned: [] }, maxChars: 250_000, storage, validate: validateSpiritMarks })

const without = (ids: readonly ID[], gone: ReadonlySet<ID>) => ids.filter(id => !gone.has(id))
/** Tick an item, or untick it together with whatever needs it. `lit` says whether it shows as ticked now. */
export function toggleWanted(marks: SpiritMarks, tree: FriendshipTree, itemId: ID, lit: boolean): SpiritMarks {
  return { ...marks, wanted: lit ? without(marks.wanted, new Set(above(tree, itemId).map(entry => entry.itemId))) : [...marks.wanted, itemId] }
}
/** Owning an item means owning its path; losing it means losing what grows above. */
export function toggleOwned(marks: SpiritMarks, tree: FriendshipTree, itemId: ID): SpiritMarks {
  if (marks.owned.includes(itemId)) return { ...marks, owned: without(marks.owned, new Set(above(tree, itemId).map(entry => entry.itemId))) }
  const path = pathTo(tree, itemId).map(entry => entry.itemId)
  return { wanted: without(marks.wanted, new Set(path)), owned: [...new Set([...marks.owned, ...path])] }
}

export function useSpiritMarks(preselected?: ID) {
  const [storage] = useState(() => createSpiritMarkStorage(() => localStorage))
  const [state, setState] = useState(() => {
    const saved = storage.read(), { wanted, owned } = saved.value
    return preselected && !wanted.includes(preselected) && !owned.includes(preselected) ? { ...saved, value: { owned, wanted: [...wanted, preselected] } } : saved
  })
  return { marks: state.value, saved: !state.issue, update: (next: SpiritMarks) => setState(storage.write(next)) }
}
