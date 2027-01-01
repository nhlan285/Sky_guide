import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout } from 'node:timers'
import { DRUM_PADS, keyIndex, labelAt, MAX_MUSIC_VOICES, noteForKey, originalNotes } from '../../src/features/music/notes.ts'
import { createOriginalInstrument } from '../../src/features/music/originalInstrument.ts'
import { callFor, callRecipes, recipeFor, recipes } from '../../src/features/music/recipes.ts'
import { LOUDNESS, openCutoff, pitchOf, renderCall, renderNote, toneLoudness } from '../../src/features/music/render.ts'

const harp=recipeFor('Harp'),flute=recipeFor('Flute')
/** Stands in for an AudioContext: records what starts, stops, fades and is connected. */
function fakeAudio() {
  const sources=[],connected=new Set()
  const param=()=>({value:0,targets:[],setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(value,at){assert.ok(Number.isFinite(value)&&Number.isFinite(at));this.targets.push([value,at])}})
  const node=extra=>{const made={connect(){connected.add(made)},disconnect(){connected.delete(made)},...extra};return made}
  const source=(kind,extra)=>{const made=node({kind,started:null,stops:[],onended:null,start(at=context.currentTime){made.started=at},stop(at=context.currentTime){made.stops.push(at)},...extra});sources.push(made);return made}
  const context={state:'suspended',currentTime:10,sampleRate:24000,destination:{},
    async resume(){this.state='running'},async suspend(){this.state='suspended'},async close(){this.state='closed'},
    createGain:()=>node({gain:param()}),createConvolver:()=>node({buffer:null}),
    createDynamicsCompressor:()=>node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}),
    createBiquadFilter:()=>node({type:'',frequency:param(),Q:param(),gain:param()}),
    createBuffer:(channels,length)=>{const data=Array.from({length:channels},()=>new Float32Array(length));return {length,getChannelData:channel=>data[channel],copyToChannel:(samples,channel)=>data[channel].set(samples)}},
    createPeriodicWave:()=>({}),createOscillator:()=>source('tone',{frequency:param(),detune:param(),setPeriodicWave(){}}),createBufferSource:()=>source('buffer',{buffer:null,loop:false})}
  let allocations=0,active=[]
  const instrument=createOriginalInstrument(()=>{allocations++;return context},ids=>{active=ids})
  return {context,sources,connected,instrument,get allocations(){return allocations},get active(){return active}}
}

test('15 keys map to unique letters and the right pitches; drums use 8 of them',()=>{
  assert.equal(originalNotes.length,15);assert.equal(new Set(originalNotes.map(n=>n.id)).size,15)
  assert.equal(new Set(originalNotes.map(n=>n.key)).size,15)
  assert.equal(originalNotes.find(n=>n.label==='A4').frequency,440)
  assert.equal(originalNotes.at(-1).frequency/originalNotes[0].frequency,4)
  assert.equal(noteForKey('Q').id,originalNotes[0].id);assert.equal(noteForKey('ArrowDown'),undefined)
  assert.equal(labelAt(0,-2),'C2');assert.equal(labelAt(14,1),'C7');assert.equal(pitchOf(-1,5),220)
  assert.equal(keyIndex({key:'b',code:'KeyB'},false),14);assert.equal(keyIndex({key:'f',code:'KeyF'},true),DRUM_PADS-1)
  assert.equal(keyIndex({key:'Process',code:'KeyW'},false),1,'an input method may hide the letter')
  for(const key of ['z','g','Enter',' ','ArrowUp']) assert.equal(keyIndex({key,code:`Key${key.toUpperCase()}`},true),-1)
})
test('no context before a gesture; one context serves every note',async()=>{
  const audio=fakeAudio();audio.instrument.choose(harp);assert.equal(audio.allocations,0);assert.equal(audio.instrument.isRunning(),false)
  assert.equal(await audio.instrument.press('a',harp,0),true)
  assert.equal(audio.allocations,1);assert.deepEqual(audio.active,['note:harp:0']);assert.equal(audio.instrument.isRunning(),true)
  await audio.instrument.press('b',flute,1);await audio.instrument.call('89',callFor('Bird Call'),false)
  assert.equal(audio.allocations,1);assert.deepEqual(audio.active,['note:harp:0','note:flute:1','call:89'])
  for(const source of audio.sources) source.onended?.()
  assert.deepEqual(audio.active,[]);audio.instrument.dispose()
})
test('a plucked note rings on after release; a blown one lasts as long as the key is held',async()=>{
  const audio=fakeAudio()
  await audio.instrument.press('a',harp,0);audio.instrument.release('a')
  assert.deepEqual(audio.sources.map(source=>source.stops),[[]])
  await audio.instrument.press('b',flute,0);const blown=audio.sources.slice(1)
  assert.ok(blown.length>=3);assert.ok(blown.every(source=>source.started===10&&!source.stops.length))
  audio.context.currentTime=14;audio.instrument.release('b')
  assert.ok(blown.every(source=>source.stops.length===1&&source.stops[0]>14&&source.stops[0]<15))
  await audio.instrument.press('c',flute,1);audio.instrument.release('c')
  assert.ok(audio.sources.at(-1).stops[0]>14.12,'a quick tap still sounds')
  audio.instrument.dispose()
})
test('polyphony is bounded, a repeated key restarts, and mute, zero volume and stop silence everything',async()=>{
  const audio=fakeAudio(),piano=recipeFor('Piano'),play=(id,key)=>audio.instrument.press(id,key<15?harp:piano,key%15)
  for(let key=0;key<MAX_MUSIC_VOICES+4;key++) await play(`k${key}`,key)
  assert.equal(audio.active.length,MAX_MUSIC_VOICES);assert.ok(!audio.active.includes('note:harp:0'))
  await play('again',14);assert.equal(audio.active.filter(id=>id==='note:harp:14').length,1)
  audio.instrument.setMuted(true);assert.deepEqual(audio.active,[]);assert.ok(audio.sources.every(source=>source.stops.length))
  assert.equal(await play('x',0),false)
  audio.instrument.setMuted(false);audio.instrument.setVolume(0);assert.equal(await play('x',0),false)
  audio.instrument.setVolume(Number.NaN);audio.instrument.setVolume(.5);assert.equal(await play('x',0),true)
  audio.instrument.stop();assert.deepEqual(audio.active,[])
  audio.sources[0].onended?.();assert.deepEqual(audio.active,[],'a late ending cannot bring a voice back')
  audio.instrument.dispose()
})
test('ended voices free their nodes and leave only the shared master connected',async()=>{
  const audio=fakeAudio();await audio.instrument.activate();const master=audio.connected.size
  await audio.instrument.press('a',recipeFor('Dark Horn'),3);await audio.instrument.press('b',recipeFor('Drum'),3)
  assert.ok(audio.connected.size>master+8)
  for(const source of audio.sources) source.onended?.()
  assert.equal(audio.connected.size,master);audio.instrument.dispose();assert.equal(audio.connected.size,0)
})
test('hiding or leaving the page silences at once and cancels a start that was still pending',async()=>{
  const audio=fakeAudio();let resume
  audio.context.resume=()=>new Promise(resolve=>{resume=()=>{audio.context.state='running';resolve()}})
  const pending=audio.instrument.press('a',harp,0)
  audio.instrument.suspend();resume();assert.equal(await pending,false);assert.equal(audio.sources.length,0)
  audio.context.resume=async()=>{audio.context.state='running'}
  await audio.instrument.press('a',flute,0);audio.instrument.suspend()
  assert.equal(audio.context.state,'suspended');assert.deepEqual(audio.active,[]);assert.ok(audio.sources.every(source=>source.stops.length))
  // A context can still say it is running just after it was told to stop.
  let resumed=0;audio.context.suspend=async()=>{};audio.context.resume=async()=>{resumed++;audio.context.state='running'}
  await audio.instrument.press('a',flute,0);audio.instrument.suspend();assert.equal(audio.instrument.isRunning(),false)
  await audio.instrument.press('a',flute,0);assert.equal(resumed,2)
  audio.instrument.dispose()
  assert.equal(audio.context.state,'closed');assert.equal(audio.connected.size,0)
  assert.equal(await audio.instrument.press('a',harp,0),false);await assert.rejects(audio.instrument.activate(),/closed/)
})
test('a touch screen that only allows audio when the finger lifts still plays the first tap',async()=>{
  const refused=fakeAudio();let lifted=false
  refused.context.resume=async()=>{if(!lifted) throw new Error('NotAllowedError');refused.context.state='running'}
  await assert.rejects(refused.instrument.press('a',flute,0));assert.deepEqual(refused.active,[])
  lifted=true;refused.instrument.release('a');await new Promise(resolve=>setTimeout(resolve,0))
  assert.deepEqual(refused.active,['note:flute:0']);assert.ok(refused.sources.every(source=>source.stops.length),'already released, so it ends by itself');refused.instrument.dispose()
  const waiting=fakeAudio();const resolvers=[];lifted=false
  waiting.context.resume=()=>new Promise(resolve=>{resolvers.push(resolve);if(lifted){waiting.context.state='running';resolvers.forEach(done=>done())}})
  const press=waiting.instrument.press('a',harp,0);lifted=true;waiting.instrument.release('a')
  assert.equal(await press,true);waiting.instrument.dispose()
})

const rate=48000
/** Strength of one frequency over the first third of a second. */
function strength(samples,hz) {
  let re=0,im=0;const length=Math.min(samples.length-1200,16000)
  for(let i=0;i<length;i++) { const value=samples[i+1200]*(.5-.5*Math.cos(2*Math.PI*i/length)),turn=2*Math.PI*hz*i/rate;re+=value*Math.cos(turn);im+=value*Math.sin(turn) }
  return Math.hypot(re,im)
}
function measure(samples) {
  let peak=0,loudest=0
  for(let start=0;start<samples.length;start+=2400) { let sum=0;for(const value of samples.subarray(start,start+2400)) { assert.ok(Number.isFinite(value));peak=Math.max(peak,Math.abs(value));sum+=value*value } loudest=Math.max(loudest,Math.sqrt(sum/2400)) }
  return {peak,loudest,end:Math.abs(samples.at(-1))}
}
test('struck and plucked sounds are in tune, never clip and end in silence',()=>{
  for(const recipe of recipes.values()) {
    if(recipe.kind==='tone') continue
    for(const key of recipe.kind==='drum'?recipe.pads.keys():[0,7,14]) {
      const samples=renderNote(recipe,key,rate),{peak,loudest,end}=measure(samples),where=`${recipe.id} ${key}`
      assert.ok(peak<=.951&&loudest>.1&&loudest<=LOUDNESS+.001,where);assert.ok(end<1e-4,where);assert.ok(samples.length<=rate*5,where)
      if(recipe.kind==='drum') continue
      const hz=pitchOf(recipe.octave,key),off=[-24,-18,-12,-6,0,6,12,18,24].map(cents=>[strength(samples,hz*2**(cents/1200)),cents]).sort((a,b)=>b[0]-a[0])[0][1]
      assert.ok(Math.abs(off)<=6,`${where} is ${off} cents off`)
    }
  }
})
test('a held press gives a longer call, and new voices render too',()=>{
  for(const recipe of [...callRecipes.values(),callFor('Fox Call')]) {
    const small=renderCall(recipe,false,rate),big=renderCall(recipe,true,rate)
    assert.ok(big.length>small.length*1.8,recipe.id);assert.ok(big.length<rate*3,recipe.id)
    for(const samples of [small,big]) { const {peak,loudest,end}=measure(samples);assert.ok(peak<=.951&&loudest>.1,recipe.id);assert.ok(end<1e-4,recipe.id) }
  }
})
test('held instruments are levelled on every key',()=>{
  for(const recipe of recipes.values()) {
    if(recipe.kind!=='tone') continue
    for(const key of originalNotes.keys()) {
      const hz=pitchOf(recipe.octave,key),loudness=toneLoudness(recipe,hz)
      assert.ok(loudness>.15&&loudness<4,`${recipe.id} ${key}: ${loudness}`);assert.ok(openCutoff(recipe,hz)>hz,recipe.id)
    }
  }
})
