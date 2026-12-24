import ts from 'typescript'
import { identityTable, literal, parseSource, property, reference, translations, unwrap, variable } from '../tsa/source.mjs'
import { addDays, skyDayOf, skyInstants } from '../../src/data/schedule/zone.ts'

// Static reads only, exactly like the K15 catalogue importer.
export const archiveRevision = 'bd29139e92f96090fdbf2ad2b18c76e214b0b11f'
export const archiveVersion = `sky-archive-v1-${archiveRevision.slice(0, 12)}`
const base = 'packages/utility/source/'

export function skyDateLiteral(node) {
  node = unwrap(node)
  if (!node || !ts.isCallExpression(node) || node.expression.getText() !== 'skyDate') throw new Error(`Expected skyDate(...): ${node?.getText().slice(0, 80)}`)
  const [year, month, day, hour = 0, minute = 0, ...rest] = node.arguments.map(literal)
  if (rest.length || node.arguments.length < 3) throw new Error(`Unsupported skyDate arity: ${node.getText()}`)
  const calendar = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const instants = skyInstants(calendar, hour * 60 + minute)
  if (instants.length !== 1) throw new Error(`Ambiguous source time: ${node.getText()}`)
  return new Date(instants[0]).toISOString()
}
function span(node, where) {
  const startsAt = skyDateLiteral(property(node, 'start')), endsAt = skyDateLiteral(property(node, 'end'))
  if (startsAt >= endsAt) throw new Error(`Source range is not ascending: ${where}`)
  return { startsAt, endsAt }
}
function constructed(source, kinds) {
  const found = []
  const visit = node => {
    if (ts.isNewExpression(node) && kinds.includes(node.expression.getText())) found.push(unwrap(node.arguments[0]))
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}
/** Plain string-keyed labels such as "days-of-feast": "Days of Feast". */
function labels(source, section) {
  let target
  const visit = node => {
    if (!target && ts.isPropertyAssignment(node) && node.name.getText().replace(/^['"]|['"]$/g, '') === section) target = unwrap(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return Object.fromEntries(target.properties.map(entry => [entry.name.getText().replace(/^['"]|['"]$/g, ''), literal(entry.initializer)]))
}
const chronological = (a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id, 'en', { numeric: true })

export function normalizeArchive(sources) {
  const read = path => parseSource(path, sources.get(base + path))
  const paths = pattern => [...sources.keys()].filter(path => pattern.test(path)).map(path => path.slice(base.length)).sort()
  const seasonIds = identityTable(read('season.ts'), 'SeasonId'), spiritIds = identityTable(read('utility/spirits.ts'), 'SpiritId')
  const eventIds = identityTable(read('utility/event.ts'), 'EventId'), familyIds = identityTable(read('utility/event.ts'), 'EventFamilyId')
  const locale = read('locales/en-gb.ts')
  const seasonNames = translations(locale, 'seasons', 'SeasonId', seasonIds), spiritNames = translations(locale, 'spirits', 'SpiritId', spiritIds), eventNames = labels(locale, 'event-names')

  const seasons = [], bonuses = []
  for (const path of paths(/\/kingdom\/seasons\/[^/]+\/index\.ts$/)) {
    for (const data of constructed(read(path), ['Season'])) {
      const number = reference(property(data, 'id'), 'SeasonId', seasonIds)
      seasons.push({ id: `tsa-season-${number}`, name: seasonNames[number], ...span(data, path), path })
      const dates = unwrap(property(unwrap(property(data, 'doubleSeasonalLight')), 'dates'))
      for (const entry of dates?.elements ?? []) bonuses.push({ kind: 'double-season-light', ...span(entry, path), detail: null, path })
    }
  }
  const events = paths(/\/events\/20\d\d\/(?!index\.ts$)[^/]+\.ts$/).flatMap(path => constructed(read(path), ['Event']).map(data => {
    const slug = literal(property(data, 'name'))
    if (!(slug in eventNames)) throw new Error(`Unnamed event ${slug}`)
    return { id: `tsa-event-${reference(property(data, 'id'), 'EventId', eventIds)}`, familyId: `tsa-event-family-${reference(property(data, 'family'), 'EventFamilyId', familyIds)}`, name: eventNames[slug], ...span(data, path), path }
  }))
  const spirits = [], stays = []
  for (const path of paths(/\/kingdom\/seasons\/[^/]+\/(?!index\.ts$)[^/]+\.ts$/)) {
    for (const data of constructed(read(path), ['SeasonalSpirit', 'GuideSpirit'])) {
      const number = reference(property(data, 'id'), 'SpiritId', spiritIds), id = `tsa-spirit-${number}`
      const guide = data.parent.expression.getText() === 'GuideSpirit'
      spirits.push({ id, name: spiritNames[number], seasonId: `tsa-season-${reference(property(data, 'seasonId'), 'SeasonId', seasonIds)}`, guide, path })
      const visits = unwrap(property(data, 'visits'))
      for (const [key, kind] of [['travelling', 'traveling'], ['returning', 'returning']]) {
        for (const entry of unwrap(property(visits, key))?.elements ?? []) stays.push({ kind, spiritId: id, ...span(entry, path) })
      }
    }
  }
  // One record per visit window; a returning group shares its window.
  const windows = new Map()
  for (const { kind, spiritId, startsAt, endsAt } of stays) {
    const key = kind === 'traveling' ? `${kind}|${startsAt}|${spiritId}` : `${kind}|${startsAt}|${endsAt}`
    if (!windows.has(key)) windows.set(key, { kind, spiritIds: [], startsAt, endsAt })
    windows.get(key).spiritIds.push(spiritId)
  }
  const numeric = (a, b) => a.localeCompare(b, 'en', { numeric: true })
  const visits = ['traveling', 'returning'].flatMap(kind => [...windows.values()].filter(visit => visit.kind === kind)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.endsAt.localeCompare(b.endsAt))
    .map((visit, index) => ({ id: `tsa-${kind}-${index + 1}`, number: index + 1, ...visit, spiritIds: visit.spiritIds.sort(numeric) })))

  const miscellaneous = read('events/miscellaneous.ts')
  for (const [name, kind] of [['RADIANCE_EVENTS', 'radiance'], ['DOUBLE_HEART_EVENTS', 'double-hearts']]) {
    for (const entry of variable(miscellaneous, name).elements) {
      const dyes = unwrap(property(entry, 'dyes'))
      bonuses.push({ kind, ...span(entry, name), detail: dyes ? dyes.elements.map(dye => dye.name.text).join(', ') : null, path: 'events/miscellaneous.ts' })
    }
  }
  const counters = {}
  return {
    seasons: seasons.sort(chronological), events: events.sort(chronological), visits,
    spirits: spirits.sort((a, b) => numeric(a.id, b.id)),
    bonuses: bonuses.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.kind.localeCompare(b.kind))
      .map(bonus => ({ id: `tsa-${bonus.kind}-${counters[bonus.kind] = (counters[bonus.kind] ?? 0) + 1}`, ...bonus })),
  }
}

const plain = value => value.normalize('NFKD').toLowerCase().replace(/colour/g, 'color').replace(/[^a-z0-9]/g, '')
// Compare whole names: "flight" also occurs inside "season of lightseekers".
const sameSeason = (a, b) => { const [x, y] = [a, b].map(name => plain(name.replace(/^season of (the )?/i, ''))); return x === y || x.startsWith(y) || y.startsWith(x) }
const lastDay = endsAt => skyDayOf(Date.parse(endsAt) - 1)
const firstDay = startsAt => skyDayOf(Date.parse(startsAt))
const verdict = (note, result = 'differs') => ({ crossCheck: result, crossCheckNote: note })

/** Compare with SkyGame-Data (K17). Disagreements are kept beside the K15 value, never merged into it. */
export function crossCheckArchive(archive, other) {
  const items = key => other[key].items, byGuid = key => new Map(items(key).map(item => [item.guid, item]))
  const spiritNames = new Map(items('spirits').map(item => [item.guid, item.name]))
  const names = new Map(archive.spirits.map(spirit => [spirit.id, spirit.name]))
  const compare = (record, match) => {
    if (!match) return verdict(null, 'absent')
    const start = firstDay(record.startsAt), end = lastDay(record.endsAt)
    const theirEnd = match.endDate ?? (record.kind === 'traveling' ? addDays(match.date, 3) : end)
    const notes = [start !== match.date && `starts ${match.date}`, end !== theirEnd && `ends ${theirEnd}`].filter(Boolean)
    return notes.length ? verdict(`K17: ${notes.join(', ')}`) : verdict(null, 'match')
  }
  const near = (list, startsAt, days) => list.filter(item => Math.abs(Date.parse(item.date) - Date.parse(firstDay(startsAt))) <= days * 86_400_000)
    .sort((a, b) => Math.abs(Date.parse(a.date) - Date.parse(startsAt)) - Math.abs(Date.parse(b.date) - Date.parse(startsAt)))[0]
  const seasons = archive.seasons.map(season => ({ ...season, ...compare(season, items('seasons').find(item => sameSeason(item.name, season.name))) }))
  const instances = byGuid('eventInstances')
  const families = items('events').map(event => ({ name: plain(event.name), instances: (event.instances ?? []).map(guid => instances.get(guid)) }))
  const events = archive.events.map(event => {
    const candidates = families.flatMap(family => family.instances.filter(item => family.name.includes(plain(event.name)) || plain(item.name ?? '').includes(plain(event.name)) || plain(event.name).includes(family.name)))
    return { ...event, ...compare(event, near(candidates, event.startsAt, 45)) }
  })
  const groupMembers = byGuid('specialVisitSpirits'), used = new Set()
  const visits = archive.visits.map(visit => {
    if (visit.kind === 'traveling') {
      const match = near(items('travelingSpirits').filter(item => plain(spiritNames.get(item.spirit)) === plain(names.get(visit.spiritIds[0]))), visit.startsAt, 10)
      if (match) used.add(match.guid)
      return { ...visit, ...compare(visit, match) }
    }
    const match = near(items('specialVisits'), visit.startsAt, 2)
    if (match) used.add(match.guid)
    const checked = compare(visit, match)
    if (!match) return { ...visit, ...checked }
    const theirs = match.spirits.map(guid => plain(spiritNames.get(groupMembers.get(guid).spirit))).sort(), ours = visit.spiritIds.map(id => plain(names.get(id))).sort()
    return { ...visit, ...(JSON.stringify(theirs) === JSON.stringify(ours) ? checked : verdict([checked.crossCheckNote, 'K17: different spirit list'].filter(Boolean).join('; '))) }
  })
  const unmatched = [
    ...items('travelingSpirits').filter(item => !used.has(item.guid)).map(item => ({ kind: 'traveling', date: item.date, spirits: [spiritNames.get(item.spirit)] })),
    ...items('specialVisits').filter(item => !used.has(item.guid)).map(item => ({ kind: 'returning', date: item.date, spirits: item.spirits.map(guid => spiritNames.get(groupMembers.get(guid).spirit)) })),
  ]
  return { archive: { ...archive, seasons, events, visits }, unmatched }
}
