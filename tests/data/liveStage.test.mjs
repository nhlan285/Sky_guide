import assert from 'node:assert/strict'
import test from 'node:test'
import { URLSearchParams } from 'node:url'
import { itemById, items, originById, origins, spirits } from '../../src/data/live/catalog.ts'
import { bareHeads, bareNape, wornById, wornItems } from '../../src/data/live/wear.ts'
import { baseOutfit, besideFigure, createClosetStorage, layersOf, lookFromText, lookToText, partOf, randomLook, shoesHidden, tidyLook, toggle, totalOf, validateCloset } from '../../src/features/closet/look.ts'
import { translateOldFilters } from '../../src/features/stage/oldLinks.ts'
import { stageFromNames, stageLink } from '../../src/features/stage/stageLink.ts'
import { groupOf } from '../../src/features/stage/words.ts'

const first = type => wornItems.map(({ id }) => itemById.get(id)).find(item => item.type === type)
const memory = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) } }

test('every cut-out belongs to an item that can be worn and has a sensible size', () => {
  assert.ok(wornItems.length > 700)
  assert.equal(wornById.size, wornItems.length)
  for (const worn of wornItems) {
    assert.ok(partOf(itemById.get(worn.id)), `${worn.id}`)
    assert.match(worn.hash, /^[a-f0-9]{64}$/)
    assert.ok(worn.w > .2 && worn.w < 16 && worn.h > .2 && worn.h < 16 && Math.abs(worn.turn) <= 1, `${worn.id}: ${worn.w} × ${worn.h}`)
  }
  assert.ok(bareHeads.length && bareNape)
})

test('a look holds one item for each place and survives its address', () => {
  const outfit = first('Outfit'), other = wornItems.map(({ id }) => itemById.get(id)).filter(({ type }) => type === 'Outfit')[1], hair = first('Hair')
  const look = tidyLook([hair.id, outfit.id, other.id, 999999])
  assert.deepEqual(look, [other.id, hair.id])
  assert.deepEqual(lookFromText(lookToText(look)), look)
  for (const text of [null, '', 'abc', '1-', '-1', '1--2', '1,2', `${'1-'.repeat(40)}1`]) assert.deepEqual(lookFromText(text), [], `${text}`)
  assert.deepEqual(toggle(look, hair), [other.id])
  assert.deepEqual(toggle(look, outfit), [outfit.id, hair.id])
})

test('an outfit with shoes of its own and separate shoes never meet', () => {
  const whole = first('OutfitShoes'), shoes = first('Shoes')
  assert.deepEqual(tidyLook([shoes.id, whole.id]), [whole.id])
  assert.deepEqual(toggle([whole.id], shoes), [shoes.id])
  assert.deepEqual(toggle([shoes.id], whole), [whole.id])
})

test('the figure is always dressed, and the cape goes behind in front and over it at the back', () => {
  assert.deepEqual(layersOf([], 'front').map(({ key }) => key), ['outfit', 'head'])
  assert.equal(layersOf([], 'front')[0].hash, wornById.get(baseOutfit).hash)
  const look = tidyLook(['Outfit', 'Cape', 'Hair', 'Mask', 'Necklace', 'HeadAccessory'].map(type => first(type).id))
  assert.deepEqual(layersOf(look, 'front').map(({ key }) => key), ['cape', 'outfit', 'mask', 'neck', 'hair', 'top-head'])
  assert.deepEqual(layersOf(look, 'back').map(({ key }) => key), ['outfit', 'cape', 'head', 'hair', 'top-head'])
  for (const layer of [...layersOf(look, 'front'), ...layersOf(look, 'back')]) for (const value of [layer.x, layer.y, layer.w, layer.h]) assert.ok(Number.isFinite(value))
})

test('random looks contain only what can be drawn on the figure', () => {
  let seed = 7
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  for (let round = 0; round < 50; round++) { const look = randomLook(random); assert.ok(look.length >= 2); assert.deepEqual(besideFigure(look), []); assert.equal(typeof shoesHidden(look), 'boolean') }
})

test('the total adds the newest known prices and counts what has none', () => {
  const priced = items.filter(item => partOf(item) && item.prices?.at(-1)?.costs?.candles && Object.keys(item.prices.at(-1).costs).length === 1), hair = priced.find(({ type }) => type === 'Hair'), cape = priced.find(({ type }) => type === 'Cape')
  assert.deepEqual(totalOf([hair.id, cape.id]), { costs: [['candles', hair.prices.at(-1).costs.candles + cape.prices.at(-1).costs.candles]], usd: 0, unpriced: 0 })
  const free = items.find(item => partOf(item) && !item.prices?.some(({ costs, usd }) => costs || usd) && item.id !== baseOutfit)
  assert.equal(totalOf([free.id]).unpriced, 1)
})

test('saved looks are checked before they are trusted', () => {
  const good = { draft: [1], saved: [{ id: 'a', name: 'Bộ 1', items: [1, 2] }] }
  assert.ok(validateCloset(good).valid)
  for (const bad of [null, [], {}, { draft: 'x', saved: [] }, { draft: [1.5], saved: [] }, { draft: [], saved: [{ id: '', name: '', items: [] }] }, { draft: [], saved: [good.saved[0], good.saved[0]] }, { draft: [], saved: Array.from({ length: 51 }, (_, id) => ({ id: `${id}`, name: '', items: [] })) }]) assert.ok(!validateCloset(bad).valid, JSON.stringify(bad)?.slice(0, 80))
  const kept = memory(), storage = createClosetStorage(() => kept)
  assert.equal(storage.write(good).issue, null)
  assert.deepEqual(createClosetStorage(() => kept).read().value, good)
})

test('links of the older list and of other pages reach the new ones', () => {
  const translate = text => translateOldFilters(new URLSearchParams(text)).toString()
  assert.equal(translate('category=mask&season=tsa-season-11&page=3&q=abyss'), 'q=abyss&origin=season-abyss&type=mask')
  assert.ok(translate('season=tsa-season-11&spirit=tsa-spirit-114').startsWith('origin=season-abyss&by='))
  assert.equal(translate('season=tsa-season-999'), '')
  const open = link => stageFromNames(new URLSearchParams(link.split('?')[1]), origins, spirits)
  assert.equal(open(stageLink({ who: 'Crab Walker', from: 'Season of Enchantment' })), '/seasons/season-enchantment?spirit=crab-walker')
  assert.equal(open(stageLink({ who: 'Nobody', from: 'Daylight Prairie' })), '/seasons/realm-prairie')
  assert.equal(open(stageLink({ who: 'Nobody' })), null)
  assert.equal(stageLink({}), '/seasons')
})

test('each item has a place and a known kind, so nothing is lost from the lists', () => {
  for (const item of items) { assert.ok(originById.has(item.origin), `${item.id}`); assert.notEqual(groupOf(item.type), 'other', item.type) }
})
