import { itemsBySpirit, originById, origins, spirits } from '../../data/live/catalog'
import type { LiveOrigin, LiveSpirit } from '../../data/live/catalog'
import type { TreeSpirit } from '../../data/spiritTrees/model'
import { plainName } from '../stage/stageLink'
import { originName } from './copy'

const originByPlain = new Map<string, LiveOrigin>()
const originRank = (kind: LiveOrigin['kind']) => kind === 'season' ? 3 : kind === 'realm' ? 2 : kind === 'event' ? 1 : 0
for (const origin of origins) {
  for (const raw of [origin.name, origin.short]) {
    if (!raw) continue
    const key = plainName(raw)
    const existing = originByPlain.get(key)
    if (!existing || originRank(origin.kind) > originRank(existing.kind)) {
      originByPlain.set(key, origin)
    }
  }
}

const spiritByPlain = new Map<string, LiveSpirit[]>()
for (const spirit of spirits) {
  if (!spirit.name) continue
  const key = plainName(spirit.name)
  spiritByPlain.set(key, [...(spiritByPlain.get(key) ?? []), spirit])
}

/** Matches an archive season/realm name to the newer visual catalogue's origin (for emblem and sky tint). */
export function liveOriginFor(name: string): LiveOrigin | undefined {
  return originByPlain.get(plainName(name))
}

/** Matches a spirit tree record to its visual sprite and season sky in the live catalogue. */
export function liveSpiritFor(spirit: Pick<TreeSpirit, 'name' | 'seasonId' | 'realm'>): LiveSpirit | undefined {
  const candidates = spiritByPlain.get(plainName(spirit.name))
  if (!candidates?.length) return undefined
  if (candidates.length === 1) return candidates[0]
  const targetOrigin = liveOriginFor(originName(spirit))
  return candidates.find(entry => targetOrigin && entry.origin === targetOrigin.id) ?? candidates[0]
}

export function liveOriginOfSpirit(spirit: Pick<TreeSpirit, 'name' | 'seasonId' | 'realm'>): LiveOrigin | undefined {
  const live = liveSpiritFor(spirit)
  if (live) return originById.get(live.origin)
  return liveOriginFor(originName(spirit))
}

/** Returns wearable live item IDs for a spirit so "Mặc thử bộ này" opens the wardrobe dressed in their outfit. */
export function wearableIdsForSpirit(spirit: Pick<TreeSpirit, 'name' | 'seasonId' | 'realm'>): number[] {
  const live = liveSpiritFor(spirit)
  if (!live) return []
  return itemsBySpirit(live.id)
    .filter(item => !['emote', 'music', 'call', 'stance', 'spell'].includes(item.type))
    .map(item => item.id)
}
