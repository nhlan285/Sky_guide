/** Limits for one unattended update. Anything beyond them needs a person to look first. */
export const allowed = { missingItems: 5, missingSpirits: 1, changedPrices: 40, movedItems: 25 }

const priceKey = item => JSON.stringify((item.prices ?? []).map(({ at, costs, usd }) => [at, costs, usd]).sort())

/** Problems that stop an update. `before` is null on the first run. */
export function inspect(before, after) {
  const problems = [], origins = new Set(after.origins.map(({ id }) => id)), spirits = new Set(after.spirits.map(({ id }) => id))
  const repeated = (list, what) => { const seen = new Set(); for (const { id } of list) { if (seen.has(id)) problems.push(`${what} ${id} appears twice`); seen.add(id) } }
  repeated(after.items, 'Item'); repeated(after.spirits, 'Spirit'); repeated(after.origins, 'Origin')
  for (const item of after.items) if (!origins.has(item.origin) || (item.spirit && !spirits.has(item.spirit))) problems.push(`Item ${item.id} points to something that does not exist`)
  for (const spirit of after.spirits) if (!origins.has(spirit.origin)) problems.push(`Spirit ${spirit.id} has no place`)
  for (const visit of after.visits) for (const id of visit.spirits) if (!spirits.has(id)) problems.push(`A visit names an unknown spirit: ${id}`)
  if (!before) return problems
  const now = new Map(after.items.map(item => [item.id, item])), lost = before.items.filter(({ id }) => !now.has(id)), lostSpirits = before.spirits.filter(({ id }) => !spirits.has(id)), lostOrigins = before.origins.filter(({ id }) => !origins.has(id))
  const kept = before.items.filter(({ id }) => now.has(id)), changed = kept.filter(item => item.prices && priceKey(item) !== priceKey(now.get(item.id))), moved = kept.filter(item => item.origin !== now.get(item.id).origin), unlinked = kept.filter(item => item.legacy && item.legacy !== now.get(item.id).legacy)
  if (lost.length > allowed.missingItems) problems.push(`${lost.length} items disappeared, for example ${lost[0].name}`)
  if (lostSpirits.length > allowed.missingSpirits) problems.push(`${lostSpirits.length} spirits disappeared, for example ${lostSpirits[0].name}`)
  if (lostOrigins.length) problems.push(`Seasons or places disappeared: ${lostOrigins.map(({ name }) => name).join(', ')}`)
  if (changed.length > allowed.changedPrices) problems.push(`${changed.length} known prices changed at once`)
  if (moved.length > allowed.movedItems) problems.push(`${moved.length} items moved to another season or place`)
  if (unlinked.length) problems.push(`${unlinked.length} items lost their old address`)
  return problems
}

/** What a reader would want to know about an update, in Vietnamese for the owner. */
export function summarize(before, after) {
  const known = new Set((before?.items ?? []).map(({ id }) => id)), fresh = after.items.filter(({ id }) => !known.has(id))
  const spirits = new Set((before?.spirits ?? []).map(({ id }) => id)), names = after.spirits.filter(({ id }) => !spirits.has(id)).map(({ name }) => name)
  return { newItems: fresh, newSpirits: names, text: [`Món mới: ${fresh.length}${fresh.length && fresh.length <= 30 ? ` (${fresh.map(({ name }) => name).join(', ')})` : ''}`, `Spirit mới: ${names.length}${names.length && names.length <= 15 ? ` (${names.join(', ')})` : ''}`, `Tổng: ${after.items.length} món, ${after.spirits.length} spirit, ${after.origins.length} mùa và nơi chốn`] }
}
