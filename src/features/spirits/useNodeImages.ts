import { useEffect, useState } from 'react'
import { selectItemAsset } from '../../data/itemLookup/assets.ts'
import type { ItemAsset } from '../../data/itemLookup/assets.ts'

type Entries = Record<string, { primary: ItemAsset | null } | undefined>
let index: Promise<Entries> | undefined
/** The item image index alone. The catalogue itself is far larger and is not needed to draw a tree. */
function load(): Promise<Entries> {
  index ??= fetch('/assets/items/manifests/index.json').then(async response => {
    const value: unknown = response.ok ? await response.json() : null
    if (!value || typeof value !== 'object' || !('schemaVersion' in value) || value.schemaVersion !== 1 || !('entries' in value) || !value.entries || typeof value.entries !== 'object') throw new Error('Invalid item asset index')
    return value.entries as Entries
  }).catch(error => { index = undefined; throw error })
  return index
}
export interface NodeImages {
  url: (itemId: string) => string | null
  /** The index lists every catalogue item, so it also tells which items have a page. */
  hasPage: (itemId: string) => boolean
}
export function useNodeImages(): NodeImages {
  const [entries, setEntries] = useState<Entries>({})
  useEffect(() => {
    let live = true
    load().then(value => { if (live) setEntries(value) }, () => { /* The tree reads fine without pictures. */ })
    return () => { live = false }
  }, [])
  return { url: itemId => selectItemAsset(entries[itemId]?.primary), hasPage: itemId => itemId in entries }
}
