import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import { calls, instrumentById, instruments } from '../../src/features/music/catalog.ts'
import { musicInstruments, musicInstrumentForItem } from '../../src/features/music/catalogPilot.ts'
import { DRUM_PADS, originalNotes } from '../../src/features/music/notes.ts'
import { callFor, callRecipes, recipeFor, recipes } from '../../src/features/music/recipes.ts'

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'))
const live=read('../../data/live/catalog.json')
// The instruments and calls known when the sounds were written. A later catalogue may hold more.
const knownInstruments=['Harp','Drum','Piano','Contrabass','Horn','Sanctuary Ultimate Handpan','Prophecy Ultimate Drum','Assembly Ultimate Bugle','Small Bell','Large Bell','Flute','Panflute','Guitar','Ukulele','Winter Piano','Xylophone','Lute','Kalimba','Electric Guitar','Dark Horn','Voice of AURORA','Manta Ocarina','Triumph Saxophone','Triumph Violin','Fledgling Harp','Rhythm Guitar','Triumph Handpan','Blue Electric Guitar','Vessel Flute','Fortune Drum',"The Musicians' Legacy Cello",'Lightmending Light Catcher Flute']
const knownCalls=['Base Call','Bird Call','Whale Call','Manta Call','Cosmic Manta Call','Crab Call','Jellyfish Call','Baby Manta Call','Nightbird Call','Blue Bird Call','Manatee Call','Lighthorn Call']

test('the page lists every instrument and call of the live catalogue, with where it comes from',()=>{
  const wanted=live.items.filter(item=>item.instrument),wantedCalls=live.items.filter(item=>item.type==='Call')
  assert.ok(wanted.length>=32);assert.ok(wantedCalls.length>=12)
  assert.deepEqual(instruments.map(item=>item.id),wanted.map(item=>item.id))
  assert.deepEqual(calls.map(item=>item.id),wantedCalls.map(item=>item.id))
  for(const item of [...instruments,...calls]) { assert.ok(item.name);assert.ok(item.spirit||item.origin,item.name) }
})
test('every catalogue entry has a playable recipe',()=>{
  for(const {name} of instruments) {
    const recipe=recipeFor(name)
    assert.ok(recipes.has(recipe.id),name)
    if(recipe.kind==='drum') { assert.equal(recipe.pads.length,DRUM_PADS);assert.equal(new Set(recipe.pads.map(pad=>pad.name)).size,DRUM_PADS,'each pad is a different hit') }
  }
  for(const {name} of calls) { const recipe=callFor(name);assert.ok(recipe.small.length&&recipe.big.length,name) }
})
test('known instruments and calls each have a sound of their own',()=>{
  const sounds=knownInstruments.map(name=>recipeFor(name).id)
  assert.equal(new Set(sounds).size,knownInstruments.length);assert.ok(!sounds.includes('pluck'))
  const voices=knownCalls.map(name=>callFor(name))
  assert.equal(new Set(voices.map(voice=>voice.id)).size,knownCalls.length)
  assert.equal(new Set(voices.map(voice=>JSON.stringify({...voice,id:''}))).size,knownCalls.length)
  for(const voice of voices) assert.ok(callRecipes.has(voice.id))
})
test('families and registers suit the instrument',()=>{
  const family=name=>recipeFor(name).family,octave=name=>recipeFor(name).octave
  assert.deepEqual(['Lute','Winter Piano','Large Bell','Triumph Handpan','Panflute','Triumph Violin','Voice of AURORA','Fortune Drum'].map(family),['plucked','struck','bell','handpan','blown','bowed','voice','drum'])
  assert.ok(octave('Contrabass')<octave("The Musicians' Legacy Cello"));assert.ok(octave("The Musicians' Legacy Cello")<octave('Triumph Violin'))
  assert.ok(octave('Xylophone')>octave('Piano'));assert.ok(octave('Large Bell')<octave('Small Bell'))
  for(const name of knownInstruments) assert.equal(recipeFor(name).kind==='tone',['blown','bowed','voice'].includes(family(name)),name)
  assert.ok(recipeFor('Electric Guitar').drive>0);assert.equal(recipeFor('Guitar').drive,undefined)
})
test('instruments and calls the game may add still work',()=>{
  const ids=Object.fromEntries(['Season of X Ultimate Trumpet','Ember Erhu','Wooden Marimba','Steel Drum','Bass Guitar','Lighthorn Charm','Sharp Thing',''].map(name=>[name,recipeFor(name).id]))
  assert.deepEqual(ids,{'Season of X Ultimate Trumpet':'bugle','Ember Erhu':'violin','Wooden Marimba':'xylophone','Steel Drum':'bright-handpan','Bass Guitar':'guitar','Lighthorn Charm':'pluck','Sharp Thing':'pluck','':'pluck'})
  const fox=callFor('Fox Call'),otter=callFor('River Otter Call'),base=callFor('Base Call')
  assert.deepEqual(callFor('Fox Call'),fox,'same pitch on every visit')
  assert.notEqual(fox.id,base.id);assert.notEqual(fox.id,otter.id)
  for(const voice of [fox,otter]) { assert.notEqual(voice.small[0][3],base.small[0][3]);assert.deepEqual(voice.formants,base.formants) }
})
test('links with an old id or a catalogue number open the instrument',()=>{
  for(const record of read('../../src/features/music/catalog-pilot.json').records) {
    assert.equal(instrumentById(record.id)?.name,record.name.default)
    assert.equal(musicInstrumentForItem(record.id)?.itemId,record.id)
  }
  for(const item of instruments) {
    assert.equal(instrumentById(String(item.id)),item)
    if(item.legacy) { assert.equal(instrumentById(item.legacy),item);assert.equal(musicInstrumentForItem(item.legacy).name,item.name) }
  }
  assert.equal(musicInstruments.length,instruments.length)
  for(const id of ['tsa-cosmetic-6','tsa-cosmetic-','0','',null]) { assert.equal(instrumentById(id),undefined);assert.equal(musicInstrumentForItem(id),undefined) }
})
test('the keys keep the layout of 3 rows of 5 with both marks on every C',()=>{
  assert.deepEqual(originalNotes.filter(note=>note.shape==='both').map(note=>note.label),['C4','C5','C6'])
  assert.equal(originalNotes.filter(note=>note.shape==='diamond').length,6)
})
