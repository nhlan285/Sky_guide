import ts from 'typescript'
import { classify } from '../tsa/normalize.mjs'
import { identityTable, literal, parseSource, property, reference, translations, unwrap, variable } from '../tsa/source.mjs'
import { archiveRevision } from './normalize.mjs'

// Friendship trees of every spirit, read statically from the archive's K15 revision.
export const treesRevision = archiveRevision
export const treesVersion = `sky-spirit-trees-v1-${treesRevision.slice(0, 12)}`
const base = 'packages/utility/source/'
const kinds = { StandardSpirit: 'regular', ElderSpirit: 'elder', SeasonalSpirit: 'seasonal', GuideSpirit: 'guide' }
const sides = { branches: ['middle', 'left', 'right'], tiers: ['left', 'middle', 'right'] }
const currencies = ['candles', 'hearts', 'ascendedCandles', 'seasonalCandles', 'seasonalHearts']
const nodeTypes = { Heart: 'heart', SeasonalHeart: 'seasonal-heart', Blessing: 'blessing', WingBuff: 'wing-buff', Quest: 'quest', Trust: 'trust',
  Hug: 'expression', HighFive: 'expression', DoubleFive: 'expression', Expression: 'expression', Pendant: 'neck-accessory', Umbrella: 'prop', BouncePad: 'prop' }
function nodeType(word, identifier) {
  if (word in nodeTypes) return nodeTypes[word]
  if (/Dye$/.test(word ?? identifier)) return 'dye'
  if (/Spell$/.test(word ?? '')) return 'spell'
  if (/^MusicSheet/.test(identifier)) return 'music-sheet'
  if (/^FriendAction/.test(identifier)) return 'expression'
  const { category } = classify(identifier, word ? [word] : [])
  return category === 'unknown' ? 'other' : category
}
/** Expressions have no label in the source; its identifier carries their name: EmoteKungFu2. */
const expressionName = identifier => identifier.replace(/^(Emote|Stance|Call)|(Stance|Call)$/g, '').replace(/\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\bDont\b/, 'Don’t')
const isNull = node => !node || node.kind === ts.SyntaxKind.NullKeyword

/** The source draws two layouts; this repeats its own rule for choosing one. */
function layoutRule(source, spiritIds, seasonIds) {
  const modern = new Set(unwrap(variable(source, 'MODERN_SEASONAL_SPIRITS').arguments[0]).elements.map(node => reference(node, 'SpiritId', spiritIds)))
  return ({ kind, number, seasonNumber, variant }) => kind === 'regular' || kind === 'elder' || modern.has(number) || seasonNumber >= seasonIds.Migration ||
    (kind === 'guide' && variant === 'return' && seasonNumber >= seasonIds.Enchantment) ? 'tiers' : 'branches'
}

export function normalizeTrees(sources) {
  const read = path => parseSource(path, sources.get(base + path))
  const spiritIds = identityTable(read('utility/spirits.ts'), 'SpiritId'), seasonIds = identityTable(read('season.ts'), 'SeasonId')
  const cosmeticSource = read('cosmetics.ts'), cosmetics = identityTable(cosmeticSource, 'Cosmetic'), commons = identityTable(cosmeticSource, 'CosmeticCommon')
  const locale = read('locales/en-gb.ts')
  const spiritNames = translations(locale, 'spirits', 'SpiritId', spiritIds), itemNames = translations(locale, 'cosmetic-names', 'Cosmetic', cosmetics)
  const layoutOf = layoutRule(read('friendship-tree.ts'), spiritIds, seasonIds)

  const readNode = (node, place, where) => {
    const known = new Set(['cosmetic', 'translation', 'cost', 'seasonPass', 'regularHeart', 'level', 'children'])
    for (const entry of node.properties) if (!ts.isPropertyAssignment(entry) || !known.has(entry.name.getText())) throw new Error(`Unknown node field in ${where}: ${entry.getText().slice(0, 60)}`)
    const cosmetic = unwrap(property(node, 'cosmetic'))
    const number = reference(cosmetic, 'Cosmetic', cosmetics), identifier = cosmetic.name.text
    const translation = unwrap(property(node, 'translation'))
    const word = translation && ts.isObjectLiteralExpression(translation) ? property(translation, 'key') : translation
    if (word) reference(word, 'CosmeticCommon', commons)
    const label = word ? unwrap(word).name.text.replace(/(Multiple)?(Level)?$/, '') : null, type = nodeType(label, identifier)
    const cost = unwrap(property(node, 'cost'))
    const amounts = Object.fromEntries((cost?.properties ?? []).map(entry => [entry.name.getText(), literal(entry.initializer)]))
    for (const key of Object.keys(amounts)) if (key !== 'money' && !currencies.includes(key)) throw new Error(`Unknown currency ${key} in ${where}`)
    return {
      ...place, itemId: `tsa-cosmetic-${number}`, type, word: label,
      number: (translation && ts.isObjectLiteralExpression(translation) && literal(property(translation, 'number'))) || null,
      name: itemNames[number] ?? (type === 'expression' && !['Hug', 'HighFive', 'DoubleFive'].includes(label) ? expressionName(identifier) : null),
      grade: literal(property(node, 'level')) ?? null,
      costs: currencies.filter(key => key in amounts).map(currency => ({ currency, amount: amounts[currency] })),
      realMoney: 'money' in amounts, seasonPass: literal(property(node, 'seasonPass')) === true,
    }
  }
  const readTree = (node, variant, layout, where) => {
    const nodes = []
    let trunk = null
    unwrap(node).elements.forEach((row, level) => {
      let middle = null
      unwrap(row).elements.forEach((cell, index) => {
        cell = unwrap(cell)
        if (isNull(cell)) return
        const side = sides[layout][index], branches = layout === 'branches'
        const add = (entry, depth, parentId) => {
          const id = `${level + 1}${side[0]}${depth ? depth + 1 : ''}`
          nodes.push(readNode(entry, { id, level: level + 1, side, depth, parentId }, where))
          return id
        }
        if (branches && index === 0) { middle = add(cell, 0, trunk); return }
        if (branches && !middle) throw new Error(`Side item without a trunk item in ${where}`)
        let last = add(cell, 0, branches ? middle : null)
        const children = unwrap(property(cell, 'children'))
        if (children && !branches) throw new Error(`Unexpected children in ${where}`)
        children?.elements.forEach((child, depth) => { last = add(unwrap(child), depth + 1, last) })
      })
      if (layout === 'branches') trunk = middle ?? trunk
    })
    return { variant, layout, nodes }
  }

  const spirits = []
  for (const path of [...sources.keys()].filter(path => /\/kingdom\/(seasons|realms)\/.+\.ts$/.test(path)).map(path => path.slice(base.length)).sort()) {
    const visit = node => {
      ts.forEachChild(node, visit)
      if (!ts.isNewExpression(node) || !(node.expression.getText() in kinds)) return
      const data = unwrap(node.arguments[0]), kind = kinds[node.expression.getText()]
      const number = reference(property(data, 'id'), 'SpiritId', spiritIds)
      const seasonNumber = property(data, 'seasonId') ? reference(property(data, 'seasonId'), 'SeasonId', seasonIds) : null
      const grouped = unwrap(property(data, 'friendshipTrees'))
      const variants = grouped ? [['seasonal', property(unwrap(property(grouped, 'seasonal')), 'friendshipTree')], ['return', property(unwrap(property(grouped, 'postSeason')), 'friendshipTree')]] : [['standard', property(data, 'friendshipTree')]]
      spirits.push({
        id: `tsa-spirit-${number}`, name: spiritNames[number], kind, seasonId: seasonNumber === null ? null : `tsa-season-${seasonNumber}`,
        realm: path.match(/^kingdom\/realms\/([^/]+)\//)?.[1] ?? null, path,
        trees: variants.filter(([, tree]) => tree && unwrap(tree).elements?.length).map(([variant, tree]) => readTree(tree, variant, layoutOf({ kind, number, seasonNumber, variant }), path)),
      })
    }
    visit(read(path))
  }
  return spirits.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
}
