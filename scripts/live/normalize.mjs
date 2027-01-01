import { URL } from 'node:url'
// Turns SkyGame-Data into the one catalogue the site reads: where things come from
// (season, realm, event, shop), who offers them, and what they cost. Pure: no network, no files.

/** Things a player can own, wear, play or place. Hearts, wing buffs, quests and spells are left out. */
export const itemTypes = ['Cape', 'Outfit', 'OutfitShoes', 'Shoes', 'Hair', 'Mask', 'FaceAccessory', 'HairAccessory', 'HeadAccessory', 'Necklace', 'Held', 'Prop', 'Furniture', 'Emote', 'Stance', 'Call', 'Music']
const currencies = { c: 'candles', h: 'hearts', ac: 'ascendedCandles', sc: 'seasonalCandles', sh: 'seasonalHearts', ec: 'eventCandles' }
const shopNames = { office: 'Secret Area', harmony: 'Harmony Hall', cinema: 'Starlight Cinema', nesting: 'Nesting Workshop', wonderland: 'Wonderland Cafe', prairieheights: 'Prairie Heights', event: 'Event Shop', loyalty: 'Loyalty Shop', pearl: 'Pearl Shop', store: 'Premium Store', start: 'Starter Items' }

export const slug = value => value.normalize('NFKD').replace(/[^\w\s×-]/g, '').replace(/×/g, ' x ').trim().toLowerCase().replace(/[\s_-]+/g, '-')
/** The Wiki file behind an image address. Anything hosted elsewhere is not ours to copy. */
export function wikiFile(address) {
  let url
  try { url = new URL(address) } catch { return null }
  const match = url.protocol === 'https:' && url.hostname === 'static.wikia.nocookie.net' && /^\/sky-children-of-the-light\/images\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(url.pathname)
  return match ? decodeURIComponent(match[1]).replaceAll('_', ' ') : null
}
const day = value => { if (value === undefined) return undefined; if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Unexpected date: ${value}`); return value }
const compact = record => Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined && value !== null && value !== false && !(Array.isArray(value) && !value.length)))

/** `legacy`: Wiki icon file → items of the pinned K15 catalogue, so old links keep working. */
export function normalizeCatalog(data, { legacy = new Map() } = {}) {
  const rows = name => { const list = data[name]?.items; if (!Array.isArray(list)) throw new Error(`Missing table: ${name}`); return list }
  const index = name => new Map(rows(name).map(row => [row.guid, row]))
  const items = index('items'), nodes = index('nodes'), trees = index('spiritTrees'), tiers = index('spiritTreeTiers'), shops = index('shops'), iaps = index('iaps'), lists = index('itemLists'), spirits = index('spirits')
  const need = (table, guid, what) => { const row = table.get(guid); if (!row) throw new Error(`Broken reference: ${what} ${guid}`); return row }

  const origins = [], originOfSpirit = new Map(), originOfShop = new Map(), slugs = new Set()
  const unique = value => { let id = value; for (let next = 2; slugs.has(id); next++) id = `${value}-${next}`; slugs.add(id); return id }
  const addOrigin = origin => { const value = compact({ ...origin, id: unique(`${origin.kind}-${slug(origin.short ?? origin.name)}`) }); origins.push(value); return value.id }
  for (const season of [...rows('seasons')].sort((a, b) => b.date.localeCompare(a.date))) {
    const id = addOrigin({ kind: 'season', name: season.name, short: season.shortName, icon: wikiFile(season.iconUrl), date: day(season.date), end: day(season.endDate), wiki: season._wiki?.href })
    for (const spirit of season.spirits) originOfSpirit.set(spirit, id)
    for (const shop of season.shops ?? []) originOfShop.set(shop, id)
  }
  const areas = index('areas')
  for (const realm of rows('realms')) {
    if (realm.hidden) continue
    const own = [realm.elder, ...realm.areas.flatMap(area => need(areas, area, 'area').spirits ?? [])].filter(guid => guid && !originOfSpirit.has(guid))
    if (!own.length) continue
    const id = addOrigin({ kind: 'realm', name: realm.name, short: realm.shortName, icon: wikiFile(spirits.get(realm.elder)?.imageUrl), wiki: realm._wiki?.href })
    for (const spirit of own) originOfSpirit.set(spirit, id)
  }
  const instances = index('eventInstances'), visitors = index('eventInstanceSpirits'), runs = [], eventTrees = []
  const events = rows('events').map(event => ({ event, held: event.instances.map(guid => need(instances, guid, 'event run')).filter(run => !run.draft).sort((a, b) => b.date.localeCompare(a.date)) })).filter(({ held }) => held.length)
  for (const { event, held } of events.sort((a, b) => b.held[0].date.localeCompare(a.held[0].date))) {
    const id = addOrigin({ kind: 'event', name: event.name, short: event.shortName, date: day(held.at(-1).date), end: day(held[0].endDate), runs: held.length, wiki: event._wiki?.href })
    for (const run of held) {
      runs.push(compact({ origin: id, name: run.name, date: day(run.date), end: day(run.endDate) }))
      for (const shop of run.shops ?? []) if (!originOfShop.has(shop)) originOfShop.set(shop, id)
      for (const guid of run.spirits ?? []) {
        const visitor = need(visitors, guid, 'event spirit')
        if (!originOfSpirit.has(visitor.spirit)) originOfSpirit.set(visitor.spirit, id)
        eventTrees.push({ spirit: visitor.spirit, tree: visitor.tree, date: run.date })
      }
    }
  }
  const shopOrigins = new Map(), shopOrigin = key => { if (!shopOrigins.has(key)) shopOrigins.set(key, addOrigin({ kind: 'shop', name: shopNames[key] ?? key, short: key })); return shopOrigins.get(key) }

  // Who offers an item, and at what price. Later offers replace earlier ones of the same kind.
  const offers = new Map(), owner = new Map()
  const offer = (guid, at, price, date) => {
    const known = offers.get(guid) ?? new Map(), before = known.get(at)
    if (!before || (date ?? '') >= (before.date ?? '')) known.set(at, { at, ...price, date })
    offers.set(guid, known)
  }
  const costs = row => Object.fromEntries(Object.entries(currencies).filter(([key]) => row[key]).map(([key, name]) => { if (!Number.isSafeInteger(row[key]) || row[key] < 0) throw new Error(`Unexpected price: ${row.guid}`); return [name, row[key]] }))
  const treeNodes = guid => {
    const tree = need(trees, guid, 'tree'), found = [], seen = new Set()
    const walk = id => { if (!id || seen.has(id)) return; seen.add(id); const node = need(nodes, id, 'node'); found.push(node); for (const next of [node.n, node.nw, node.ne]) walk(next) }
    walk(tree.node)
    for (let tier = tiers.get(tree.tier); tier; tier = tiers.get(tier.next)) for (const id of tier.rows.flat()) walk(id)
    return found
  }
  const sell = (spirit, tree, at, date) => { for (const node of treeNodes(tree)) for (const guid of [node.item, ...(node.hiddenItems ?? [])]) {
    need(items, guid, 'item'); if (!owner.has(guid)) owner.set(guid, spirit)
    offer(guid, at, { costs: costs(node) }, date)
  } }
  for (const spirit of spirits.values()) {
    const at = spirit.type === 'Season' || spirit.type === 'Guide' ? 'season' : spirit.type === 'Event' ? 'event' : 'always'
    for (const tree of [spirit.tree, ...(spirit.treeRevisions ?? [])].filter(Boolean)) for (const node of treeNodes(tree)) for (const guid of [node.item, ...(node.hiddenItems ?? [])]) { if (!owner.has(guid)) owner.set(guid, spirit.guid); if (!offers.get(guid)?.has(at)) offer(guid, at, { costs: costs(node) }) }
  }
  const visits = []
  for (const visit of [...rows('travelingSpirits')].sort((a, b) => a.date.localeCompare(b.date))) { sell(visit.spirit, visit.tree, 'visit', day(visit.date)); visits.push({ kind: 'travel', spirits: [visit.spirit], date: visit.date, end: day(visit.endDate) }) }
  const guests = index('specialVisitSpirits')
  for (const visit of [...rows('specialVisits')].sort((a, b) => a.date.localeCompare(b.date))) {
    const group = visit.spirits.map(guid => need(guests, guid, 'visiting spirit'))
    for (const guest of group) sell(guest.spirit, guest.tree, 'visit', day(visit.date))
    visits.push({ kind: 'group', spirits: group.map(({ spirit }) => spirit), date: visit.date, end: day(visit.endDate) })
  }
  for (const { spirit, tree, date } of eventTrees.sort((a, b) => a.date.localeCompare(b.date))) sell(spirit, tree, 'event', day(date))
  const soldIn = new Map()
  for (const shop of shops.values()) {
    const origin = originOfShop.get(shop.guid) ?? (shop.spirit ? originOfSpirit.get(shop.spirit) : undefined) ?? shopOrigin(typeof shop.permanent === 'string' ? shop.permanent : 'store')
    const put = guid => { need(items, guid, 'item'); if (!soldIn.has(guid)) soldIn.set(guid, origin); if (shop.spirit && !owner.has(guid)) owner.set(guid, shop.spirit) }
    for (const id of shop.iaps ?? []) { const pack = need(iaps, id, 'pack'); for (const guid of pack.items) { put(guid); offer(guid, 'shop', { usd: pack.price || undefined, costs: pack.c ? { candles: pack.c } : {}, bundle: pack.items.length > 1 }) } }
    for (const entry of (shop.itemList ? need(lists, shop.itemList, 'list').items : [])) { put(entry.item); offer(entry.item, 'shop', { costs: costs(entry) }) }
  }

  const spiritIds = new Map(), used = new Set()
  for (const spirit of spirits.values()) { let id = slug(spirit.name); for (let next = 2; used.has(id); next++) id = `${slug(spirit.name)}-${next}`; used.add(id); spiritIds.set(spirit.guid, id) }
  const list = [], levels = new Map()
  for (const item of [...items.values()].sort((a, b) => a.id - b.id)) {
    if (!itemTypes.includes(item.type)) continue
    if (!Number.isSafeInteger(item.id) || !item.name?.trim()) throw new Error(`Unexpected item: ${item.guid}`)
    const spirit = owner.get(item.guid), origin = (spirit && originOfSpirit.get(spirit)) ?? soldIn.get(item.guid) ?? shopOrigin(item.autoUnlocked ? 'start' : 'store')
    const key = `${item.type}:${item.name}:${spirit ?? origin}`, first = levels.get(key)
    // Levels of one expression are one thing to find, with one picture.
    if (item.level && first) { first.levels++; continue }
    const icon = wikiFile(item.icon), prices = [...(offers.get(item.guid)?.values() ?? [])].map(price => compact({ at: price.at, costs: Object.keys(price.costs).length ? price.costs : undefined, usd: price.usd, bundle: price.bundle }))
    const value = { id: item.id, type: item.type, name: item.name.trim(), origin, spirit: spirit && spiritIds.get(spirit), icon, picture: wikiFile(item.previewUrl), prices, pass: item.group === 'SeasonPass', ultimate: item.group === 'Ultimate', dye: Boolean(item.dye), instrument: item.subtype === 'Instrument', sheet: item.sheet, legacy: legacy.get(`${item.type}:${icon}`)?.shift(), levels: 1 }
    if (item.level) levels.set(key, value)
    list.push(value)
  }
  const shown = new Set(list.flatMap(({ spirit }) => spirit ?? [])), people = []
  for (const spirit of spirits.values()) {
    const id = spiritIds.get(spirit.guid), origin = originOfSpirit.get(spirit.guid)
    if (origin) people.push(compact({ id, name: spirit.name, type: spirit.type, origin, picture: wikiFile(spirit.imageUrl) }))
    else if (shown.has(id)) people.push(compact({ id, name: spirit.name, type: spirit.type, origin: shopOrigin('store'), picture: wikiFile(spirit.imageUrl) }))
  }
  // Spirits keep the order the source gives them in their season: the way the season tells its story.
  const place = new Map(rows('seasons').flatMap(season => season.spirits.map((guid, at) => [spiritIds.get(guid), at])))
  people.sort((a, b) => a.origin.localeCompare(b.origin) || (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0) || a.id.localeCompare(b.id))
  const full = new Set([...list.map(({ origin }) => origin), ...people.map(({ origin }) => origin)])
  return {
    origins: origins.filter(({ id, kind }) => full.has(id) || kind === 'season'), spirits: people,
    items: list.map(({ levels: count, ...item }) => compact({ ...item, levels: count > 1 ? count : undefined })),
    visits: visits.sort((a, b) => a.date.localeCompare(b.date)).map(visit => compact({ ...visit, spirits: visit.spirits.map(guid => spiritIds.get(guid)) })),
    runs: runs.sort((a, b) => a.date.localeCompare(b.date)),
  }
}

/** Old catalogue items by type and icon file. Several levels of one expression share an icon: lowest ID first. */
export function legacyIndex(icons, lookup) {
  const files = new Map(icons.files.map(({ mediaId, file }) => [mediaId, file.replaceAll('_', ' ')])), kinds = { cape: ['Cape'], hair: ['Hair'], mask: ['Mask'], outfit: ['Outfit', 'OutfitShoes'], shoes: ['Shoes', 'OutfitShoes'], 'head-accessory': ['HairAccessory', 'HeadAccessory'], 'face-accessory': ['FaceAccessory', 'Mask'], 'neck-accessory': ['Necklace'], prop: ['Prop', 'Held', 'Furniture'], instrument: ['Held', 'Prop', 'Furniture'], expression: ['Emote', 'Stance', 'Call'], 'music-sheet': ['Music'] }
  const index = new Map(), number = id => Number(id.split('-').at(-1))
  for (const { id, category } of [...lookup].sort((a, b) => number(a.id) - number(b.id))) {
    const file = files.get(icons.items[id]?.icon)
    if (file) for (const type of kinds[category] ?? itemTypes) index.set(`${type}:${file}`, [...(index.get(`${type}:${file}`) ?? []), id])
  }
  return index
}
