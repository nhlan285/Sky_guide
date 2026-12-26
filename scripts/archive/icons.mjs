// Labels the Wiki files we already hold: which one is an item's in-game icon and which
// one shows the item itself. K17 lists both for each item; nothing is guessed from
// image size, transparency or position on a page.
const fileKey = value => value.replace(/^File:/, '').replaceAll('_', ' ').trim().toLowerCase()
export function wikiFile(url) {
  const match = /\/images\/\w\/\w\w\/([^/?]+)/.exec(url ?? '')
  return match ? fileKey(decodeURIComponent(match[1])) : null
}
const nameKey = value => (value ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
const saysIcon = file => /(^|[ \-(])icon([ \-.)\d]|$)/.test(file)

// K15 categories and tree types against K17 types.
const kinds = {
  cape: ['Cape'], hair: ['Hair'], mask: ['Mask'], outfit: ['Outfit', 'OutfitShoes'], shoes: ['Shoes', 'OutfitShoes'], 'head-accessory': ['HairAccessory', 'HeadAccessory'],
  'face-accessory': ['FaceAccessory', 'Mask'], 'neck-accessory': ['Necklace'], prop: ['Prop', 'Held', 'Furniture'], instrument: ['Held', 'Prop', 'Furniture'], expression: ['Emote', 'Stance', 'Call'], 'music-sheet': ['Music'],
}

// Blessings, wing buffs and quests are not things a player wears or places.
const passive = new Set(['Special', 'Quest', 'WingBuff', 'Spell'])

function itemsBySpirit(other) {
  const index = name => new Map(other[name].items.map(value => [value.guid, value]))
  const items = index('items'), nodes = index('nodes'), tiers = index('spiritTreeTiers'), trees = index('spiritTrees'), spirits = index('spirits'), result = new Map()
  const add = (spiritId, treeId) => {
    const spirit = spirits.get(spiritId), tree = trees.get(treeId)
    if (!spirit || !tree) return
    const key = nameKey(spirit.name), sold = result.get(key) ?? new Map(), seen = new Set()
    const walk = id => {
      const node = nodes.get(id)
      if (!node || seen.has(id)) return
      seen.add(id)
      for (const guid of [node.item, ...(node.hiddenItems ?? [])]) if (items.has(guid)) sold.set(guid, items.get(guid))
      for (const next of [node.n, node.nw, node.ne]) walk(next)
    }
    walk(tree.node)
    for (let tier = tiers.get(tree.tier); tier; tier = tiers.get(tier.next)) for (const id of tier.rows.flat()) walk(id)
    result.set(key, sold)
  }
  for (const spirit of spirits.values()) for (const treeId of [spirit.tree, ...(spirit.treeRevisions ?? [])]) add(spirit.guid, treeId)
  for (const name of ['travelingSpirits', 'specialVisitSpirits', 'eventInstanceSpirits']) for (const visit of other[name].items) add(visit.spirit, visit.tree)
  return result
}

/**
 * `entries`: catalogue items. `records`: Wiki files with the items they were mapped to.
 * `spirits`: K15 friendship trees. `other`: K17. `reviewed`: pairs checked by hand.
 */
export function labelIcons({ entries, records, spirits, other, reviewed = { spiritAliases: {}, items: {} } }) {
  const held = new Map(records.map(record => [fileKey(record.fileTitle), record])), iconOf = new Map(), pictureOf = new Map()
  for (const item of other.items.items) {
    const icon = wikiFile(item.icon), picture = wikiFile(item.previewUrl)
    if (icon) iconOf.set(icon, [...(iconOf.get(icon) ?? []), item])
    if (icon && picture) pictureOf.set(picture, [...(pictureOf.get(picture) ?? []), item])
  }
  const files = new Map(entries.map(({ id }) => [id, []]))
  for (const [file, record] of held) for (const id of record.itemIds) files.get(id)?.push(file)
  const labels = new Map(), claimed = new Map(), conflicts = [], gaps = []
  const settle = (id, by, icon, sources) => {
    if (!held.has(icon)) { gaps.push({ id, icon }); return }
    const pictures = [...new Set(sources.map(item => wikiFile(item.previewUrl)).filter(file => file && held.has(file)))]
    labels.set(id, { icon, picture: pictures.find(file => files.get(id).includes(file)) ?? (pictures.length === 1 ? pictures[0] : null), by })
    for (const item of sources) claimed.set(item.guid, id)
  }
  const kindFits = ({ category }, item) => !(category in kinds) || kinds[category].includes(item.type)
  for (const [id, name] of Object.entries(reviewed.items)) {
    const matches = other.items.items.filter(item => nameKey(item.name) === nameKey(name) && !passive.has(item.type)), icons = [...new Set(matches.map(item => wikiFile(item.icon)))]
    const mine = icons.filter(icon => files.get(id)?.includes(icon)), icon = icons.length === 1 ? icons[0] : mine.length === 1 ? mine[0] : null
    if (!files.has(id) || !icon) throw new Error(`Reviewed icon needs another look: ${id} ${name} (${icons.length} icons)`)
    settle(id, 'reviewed', icon, matches.filter(item => wikiFile(item.icon) === icon))
  }
  for (const entry of entries) {
    if (labels.has(entry.id)) continue
    const own = files.get(entry.id), direct = own.filter(file => iconOf.get(file)?.some(item => kindFits(entry, item)))
    const shown = own.flatMap(file => pictureOf.get(file) ?? []).filter(item => kindFits(entry, item)), viaPicture = [...new Set(shown.map(item => wikiFile(item.icon)))]
    // Two icons on one item: keep the one whose picture is on the item too.
    const best = direct.length > 1 ? direct.filter(file => viaPicture.includes(file)) : direct
    if (best.length === 1) settle(entry.id, 'file', best[0], iconOf.get(best[0]))
    else if (direct.length > 1) conflicts.push({ id: entry.id, icons: direct })
    else if (viaPicture.length === 1) settle(entry.id, 'picture', viaPicture[0], shown)
    else if (viaPicture.length > 1) conflicts.push({ id: entry.id, icons: viaPicture })
    else {
      const named = own.filter(saysIcon)
      if (named.length === 1) settle(entry.id, 'name', named[0], [])
    }
  }
  // Items the Wiki mapping never reached: the same spirit sells the same thing in both sources.
  const sold = itemsBySpirit(other), known = new Set(entries.map(({ id }) => id)), unknownSpirits = [], disagreements = []
  for (const spirit of spirits) {
    const theirs = sold.get(nameKey(reviewed.spiritAliases[spirit.name] ?? spirit.name)), ours = new Map(spirit.trees.flatMap(({ nodes }) => nodes.map(node => [node.itemId, node])))
    if (!theirs) { unknownSpirits.push(spirit.name); continue }
    for (const node of ours.values()) {
      const label = labels.get(node.itemId)
      if (label && !['name', 'reviewed'].includes(label.by) && !(iconOf.get(label.icon) ?? []).some(item => theirs.has(item.guid))) disagreements.push({ id: node.itemId, spirit: spirit.name, icon: label.icon })
    }
    const open = [...ours.values()].filter(node => known.has(node.itemId) && !labels.has(node.itemId) && node.type in kinds)
    for (const node of open) {
      const offers = [...theirs.values()].filter(item => kinds[node.type].includes(item.type)), fits = offers.filter(item => !claimed.has(item.guid))
      let matches
      if (node.type === 'expression') {
        // Levels of one expression often share one icon; a pose for two can be a single item there.
        const word = nameKey(node.name).replace(/\d+$/, ''), named = offers.filter(item => nameKey(item.name).replace(/\d+$/, '') === word)
        const level = list => list.filter(item => (item.level ?? 1) === (node.grade ?? 1))
        matches = [level(named), named, level(offers)].find(list => list.length) ?? []
      } else if (node.type === 'music-sheet') matches = fits
      // Anything else must be the only one left on both sides.
      else matches = fits.length === 1 && open.filter(value => kinds[value.type].some(type => kinds[node.type].includes(type))).length === 1 ? fits : []
      const icons = [...new Set(matches.map(item => wikiFile(item.icon)).filter(Boolean))]
      if (icons.length === 1) settle(node.itemId, 'spirit', icons[0], node.type === 'expression' || node.type === 'music-sheet' ? [] : matches)
    }
  }
  return { labels, held, iconFiles: new Set(iconOf.keys()), conflicts, gaps, unknownSpirits, disagreements }
}
