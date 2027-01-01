// How each instrument and call is modelled. Plain numbers only: render.ts and
// synth.ts turn them into sound. Every value was chosen for Sky Guide; none was
// measured from the game.

/** Frequency relative to the note, loudness, and how long it rings relative to the whole. */
export type Mode = readonly [ratio: number, level: number, ring: number]
export type Resonance = readonly [hz: number, q: number, gain: number]
export type Family = 'plucked' | 'struck' | 'bell' | 'handpan' | 'blown' | 'bowed' | 'voice' | 'drum'

interface Common {
  id: string
  family: Family
  /** Octaves above or below the written C4–C6. */
  octave: number
  level: number
  /** Share sent to the reverb. */
  space: number
}
/** A string that is plucked and left to ring. */
export interface PluckRecipe extends Common {
  kind: 'pluck'
  /** Seconds to fall 60 dB at middle C, and for the 4 kHz part of the tone. */
  decay: number
  shine: number
  /** Steepness of the overtones: 1 is a hard pick, 2 is a fingertip. */
  softness: number
  /** Where along the string it is plucked. */
  position: number
  body: readonly Resonance[]
  /** Cents between the two strings of a course. */
  course?: number
  drive?: number
  cabinet?: number
}
/** Something struck: a sum of decaying modes and the knock of the beater. */
export interface ModalRecipe extends Common {
  kind: 'modal'
  modes: readonly Mode[]
  decay: number
  attack: number
  /** Loudness, brightness in Hz and seconds of the knock. */
  strike: readonly [level: number, hz: number, seconds: number]
  /** Slow beating between near-equal modes, in Hz. */
  beat: number
}
/** Blown, bowed or sung: sounds for as long as the key is held. */
export interface ToneRecipe extends Common {
  kind: 'tone'
  harmonics: readonly number[]
  attack: number
  release: number
  /** Loudness and narrowness of the air or bow noise around the note. */
  breath: readonly [level: number, q: number]
  vibrato: readonly [hz: number, cents: number, delay: number]
  /** Low-pass cutoff at the start and once the note has opened, as multiples of the note. */
  glow: readonly [from: number, to: number]
  /** Gain is in dB. */
  body: readonly Resonance[]
  /** Cents the note slides up from. */
  scoop?: number
  /** Cents between two players. */
  ensemble?: number
  growl?: readonly [hz: number, depth: number]
}
export type DrumName = 'deep' | 'low' | 'mid' | 'high' | 'slap' | 'rim' | 'shaker' | 'clap' | 'clapper' | 'cymbal' | 'gong'
export interface DrumHit {
  name: DrumName
  hz: number
  /** How far above its pitch the skin starts. */
  bend: number
  decay: number
  modes: readonly Mode[]
  noise: readonly [level: number, hz: number, q: number, seconds: number]
  bursts?: number
}
export interface DrumRecipe extends Common { kind: 'drum'; pads: readonly DrumHit[] }
export type InstrumentRecipe = PluckRecipe | ModalRecipe | ToneRecipe | DrumRecipe

export type Syllable = readonly [start: number, seconds: number, level: number, ...pitch: number[]]
/** A frequency-modulated voice shaped by formants. */
export interface CallRecipe {
  id: string
  fm: readonly [ratio: number, index: number]
  formants: readonly Resonance[]
  /** Formants slide between these factors, like a mouth opening. */
  open: readonly [from: number, to: number]
  /** Share of the voice that skips the formants. */
  dry: number
  breath: number
  vibrato: readonly [hz: number, cents: number]
  rasp: readonly [hz: number, depth: number]
  space: number
  small: readonly Syllable[]
  big: readonly Syllable[]
}

const overtones = (count: number, slope: number) => Array.from({ length: count }, (_, index) => 1 / (index + 1) ** slope)
/** Stiff strings ring slightly sharp of whole multiples, and the hammer misses every eighth one. */
const strings = (count: number, slope: number, stiffness: number): Mode[] => Array.from({ length: count }, (_, index) => {
  const n = index + 1
  return [n * Math.sqrt(1 + stiffness * n * n), Math.abs(Math.sin(n * Math.PI / 8)) / n ** slope, 1 / (1 + index * .28)]
})
const skin: readonly Mode[] = [[1, 1, 1], [1.59, .5, .6], [2.14, .3, .45], [2.3, .2, .4]]
const wood: readonly Mode[] = [[1, 1, 1], [2.71, .6, .6], [5.15, .3, .4]]
const metal: readonly Mode[] = [[1, .6, 1], [1.47, .8, .9], [2.09, 1, .8], [2.56, .7, .7], [3.17, .8, .6], [3.93, .6, .5], [5.11, .5, .4], [6.7, .4, .3]]

const list: InstrumentRecipe[] = [
  { id: 'harp', family: 'plucked', kind: 'pluck', octave: 0, level: 1, space: .26, decay: 3.6, shine: .55, softness: 1.5, position: .36, body: [[180, 2, .5], [420, 2, .3]] },
  { id: 'small-harp', family: 'plucked', kind: 'pluck', octave: 0, level: .95, space: .22, decay: 2.1, shine: .85, softness: 1.15, position: .19, body: [[330, 2, .6], [760, 2, .4]] },
  { id: 'guitar', family: 'plucked', kind: 'pluck', octave: -1, level: 1, space: .14, decay: 3, shine: .4, softness: 1.4, position: .24, body: [[105, 3, .8], [210, 3, .6], [420, 2, .25]] },
  { id: 'steel-guitar', family: 'plucked', kind: 'pluck', octave: -1, level: .95, space: .14, decay: 3.5, shine: 1.1, softness: 1.05, position: .13, course: 4, body: [[125, 3, .5], [250, 3, .4], [2500, 1, .3]] },
  { id: 'lute', family: 'plucked', kind: 'pluck', octave: -1, level: 1, space: .2, decay: 1.8, shine: .3, softness: 1.15, position: .09, course: 7, body: [[165, 3, .5], [340, 3, .7], [900, 2, .5]] },
  { id: 'ukulele', family: 'plucked', kind: 'pluck', octave: 0, level: 1, space: .12, decay: 1.05, shine: .26, softness: 1.55, position: .29, body: [[285, 3, .8], [570, 3, .5]] },
  { id: 'electric-guitar', family: 'plucked', kind: 'pluck', octave: -1, level: .8, space: .16, decay: 6, shine: 1.6, softness: 1, position: .1, body: [], drive: 9, cabinet: 3600 },
  { id: 'clean-electric-guitar', family: 'plucked', kind: 'pluck', octave: -1, level: .9, space: .3, decay: 4.6, shine: 1.3, softness: 1.1, position: .18, course: 8, body: [], drive: 2.2, cabinet: 5200 },
  { id: 'pluck', family: 'plucked', kind: 'pluck', octave: 0, level: 1, space: .18, decay: 1.6, shine: .4, softness: 1.5, position: .3, body: [[300, 2, .4]] },

  { id: 'piano', family: 'struck', kind: 'modal', octave: 0, level: 1, space: .16, modes: strings(14, 1.15, .0004), decay: 3.8, attack: .002, strike: [.2, 2200, .02], beat: .35 },
  { id: 'winter-piano', family: 'struck', kind: 'modal', octave: 0, level: .9, space: .42, modes: [[1, 1, 1], [2, .3, .8], [3.01, .42, .5], [5.04, .2, .35], [8.1, .1, .2]], decay: 3.3, attack: .007, strike: [.05, 5200, .012], beat: .8 },
  { id: 'xylophone', family: 'bell', kind: 'modal', octave: 1, level: 1, space: .14, modes: [[1, 1, 1], [3, .35, .35], [6.1, .15, .2]], decay: .6, attack: .001, strike: [.3, 3000, .008], beat: 0 },
  { id: 'kalimba', family: 'bell', kind: 'modal', octave: 0, level: 1, space: .2, modes: [[1, 1, 1], [2, .07, .6], [5.42, .18, .22], [6.9, .07, .15]], decay: 1.5, attack: .002, strike: [.3, 700, .03], beat: 0 },
  { id: 'small-bell', family: 'bell', kind: 'modal', octave: 1, level: .8, space: .34, modes: [[1, 1, 1], [2, .25, .8], [3.01, .55, .55], [4.2, .2, .4], [5.43, .18, .3], [6.8, .08, .2]], decay: 2.4, attack: .001, strike: [.1, 6000, .006], beat: 1.2 },
  { id: 'large-bell', family: 'bell', kind: 'modal', octave: -1, level: .95, space: .4, modes: [[.5, .55, 1.2], [1, .8, 1], [1.19, .55, .8], [1.5, .3, .6], [2, 1, .7], [2.51, .35, .45], [2.66, .25, .4], [3.01, .3, .35], [4.17, .2, .25], [5.4, .1, .18]], decay: 4.2, attack: .002, strike: [.15, 1800, .02], beat: .6 },
  { id: 'handpan', family: 'handpan', kind: 'modal', octave: -1, level: 1, space: .3, modes: [[1, 1, 1], [2, .65, .7], [3, .35, .5], [4.1, .06, .25], [5.9, .04, .15]], decay: 2.8, attack: .004, strike: [.18, 500, .03], beat: .9 },
  { id: 'bright-handpan', family: 'handpan', kind: 'modal', octave: 0, level: .95, space: .26, modes: [[1, 1, 1], [2, .45, .8], [2.99, .5, .55], [4.6, .16, .3], [6.3, .08, .2]], decay: 1.9, attack: .002, strike: [.14, 1400, .015], beat: 2.2 },

  { id: 'flute', family: 'blown', kind: 'tone', octave: 0, level: .9, space: .28, harmonics: [1, .35, .12, .05, .02], attack: .06, release: .14, breath: [.1, 3], vibrato: [5, 12, .35], glow: [2, 7], body: [] },
  { id: 'vessel-flute', family: 'blown', kind: 'tone', octave: 0, level: 1, space: .36, harmonics: [1, .05, .14, .02, .04], attack: .09, release: .2, breath: [.2, 5], vibrato: [4, 9, .5], glow: [1.5, 5], body: [], scoop: 35 },
  { id: 'bright-flute', family: 'blown', kind: 'tone', octave: 0, level: .8, space: .34, harmonics: [1, .55, .32, .15, .08, .04], attack: .035, release: .16, breath: [.07, 4], vibrato: [5.8, 16, .25], glow: [3, 10], body: [], ensemble: 5 },
  { id: 'panflute', family: 'blown', kind: 'tone', octave: 0, level: .9, space: .28, harmonics: [1, .08, .3, .03, .1], attack: .045, release: .12, breath: [.38, 2], vibrato: [4.6, 6, .5], glow: [2, 7], body: [], scoop: 25 },
  { id: 'ocarina', family: 'blown', kind: 'tone', octave: 0, level: 1, space: .26, harmonics: [1, .04, .03], attack: .04, release: .1, breath: [.06, 6], vibrato: [4.6, 20, .3], glow: [3, 8], body: [], scoop: 60 },
  { id: 'horn', family: 'blown', kind: 'tone', octave: -1, level: .9, space: .32, harmonics: overtones(10, 1.1), attack: .08, release: .18, breath: [.03, 2], vibrato: [4.5, 5, .6], glow: [1.5, 5.5], body: [[420, 1.5, 4]] },
  { id: 'dark-horn', family: 'blown', kind: 'tone', octave: -2, level: 1, space: .42, harmonics: [.8, 1, .9, .7, .6, .45, .35, .25, .2, .15], attack: .15, release: .3, breath: [.08, 1], vibrato: [3.4, 8, .5], glow: [1.5, 6], body: [[260, 2, 5]], growl: [23, .2] },
  { id: 'bugle', family: 'blown', kind: 'tone', octave: 0, level: .65, space: .24, harmonics: [.7, 1, .95, .8, .7, .6, .5, .4, .3, .25, .2, .15], attack: .03, release: .1, breath: [.02, 2], vibrato: [5.4, 7, .5], glow: [2, 9], body: [[1200, 1.2, 4]] },
  { id: 'saxophone', family: 'blown', kind: 'tone', octave: -1, level: .7, space: .2, harmonics: [.9, 1, .75, .6, .35, .4, .3, .2, .16, .12, .1, .08], attack: .045, release: .12, breath: [.12, 1.5], vibrato: [5.2, 18, .4], glow: [2.5, 11], body: [[600, 1.5, 5], [1400, 2, 6], [2800, 3, 3]], scoop: 80 },

  { id: 'violin', family: 'bowed', kind: 'tone', octave: 0, level: .7, space: .28, harmonics: overtones(18, 1), attack: .07, release: .16, breath: [.05, 1], vibrato: [5.8, 18, .25], glow: [4, 14], body: [[290, 4, 4], [480, 3, 4], [1000, 2, -3], [2700, 1.2, 6]] },
  { id: 'cello', family: 'bowed', kind: 'tone', octave: -1, level: .8, space: .28, harmonics: overtones(20, 1.05), attack: .1, release: .22, breath: [.06, 1], vibrato: [5.1, 15, .3], glow: [3, 13], body: [[110, 4, 4], [220, 3, 4], [520, 2, 3], [1500, 1.5, 3]] },
  { id: 'contrabass', family: 'bowed', kind: 'tone', octave: -2, level: 1, space: .22, harmonics: overtones(24, 1), attack: .14, release: .26, breath: [.09, .8], vibrato: [4.4, 9, .4], glow: [3, 14], body: [[62, 3, 3], [110, 3, 5], [240, 2, 4], [650, 2, 2]] },
  { id: 'voice', family: 'voice', kind: 'tone', octave: 0, level: .8, space: .46, harmonics: overtones(16, 1.5), attack: .1, release: .24, breath: [.09, 1.2], vibrato: [5.4, 22, .3], glow: [3, 12], body: [[620, 3, 12], [1080, 5, 11], [2900, 5, 12]], scoop: 40, ensemble: 4 },

  { id: 'drum', family: 'drum', kind: 'drum', octave: 0, level: 1, space: .12, pads: [
    { name: 'deep', hz: 72, bend: 1.7, decay: .7, modes: skin, noise: [.15, 300, .7, .03] },
    { name: 'low', hz: 112, bend: 1.5, decay: .5, modes: skin, noise: [.15, 500, .7, .03] },
    { name: 'mid', hz: 154, bend: 1.4, decay: .42, modes: skin, noise: [.18, 800, .7, .03] },
    { name: 'high', hz: 212, bend: 1.3, decay: .34, modes: skin, noise: [.2, 1200, .7, .03] },
    { name: 'slap', hz: 265, bend: 1.15, decay: .16, modes: skin, noise: [.9, 1900, .8, .09] },
    { name: 'rim', hz: 840, bend: 1, decay: .09, modes: wood, noise: [.3, 2600, 1, .015] },
    { name: 'shaker', hz: 0, bend: 1, decay: .1, modes: [], noise: [1, 6800, 1.2, .12], bursts: 2 },
    { name: 'clap', hz: 0, bend: 1, decay: .1, modes: [], noise: [1, 1500, 1.4, .16], bursts: 3 },
  ] },
  { id: 'great-drum', family: 'drum', kind: 'drum', octave: 0, level: 1, space: .3, pads: [
    { name: 'deep', hz: 50, bend: 1.9, decay: 1.3, modes: skin, noise: [.2, 220, .7, .05] },
    { name: 'low', hz: 74, bend: 1.6, decay: 1, modes: skin, noise: [.2, 340, .7, .04] },
    { name: 'mid', hz: 101, bend: 1.5, decay: .8, modes: skin, noise: [.2, 520, .7, .04] },
    { name: 'high', hz: 136, bend: 1.4, decay: .65, modes: skin, noise: [.2, 800, .7, .04] },
    { name: 'slap', hz: 176, bend: 1.2, decay: .3, modes: skin, noise: [.8, 1300, .8, .12] },
    { name: 'rim', hz: 560, bend: 1, decay: .14, modes: wood, noise: [.35, 1700, 1, .02] },
    { name: 'shaker', hz: 0, bend: 1, decay: .2, modes: [], noise: [1, 4200, 1.5, .22], bursts: 4 },
    { name: 'gong', hz: 118, bend: 1, decay: 3.4, modes: metal, noise: [.15, 900, .7, .2] },
  ] },
  { id: 'festival-drum', family: 'drum', kind: 'drum', octave: 0, level: 1, space: .18, pads: [
    { name: 'deep', hz: 94, bend: 1.35, decay: .55, modes: skin, noise: [.3, 600, .7, .03] },
    { name: 'low', hz: 131, bend: 1.3, decay: .45, modes: skin, noise: [.3, 800, .7, .03] },
    { name: 'mid', hz: 176, bend: 1.25, decay: .36, modes: skin, noise: [.3, 1100, .7, .03] },
    { name: 'high', hz: 240, bend: 1.2, decay: .28, modes: skin, noise: [.3, 1600, .7, .03] },
    { name: 'rim', hz: 1120, bend: 1, decay: .1, modes: wood, noise: [.25, 3200, 1, .012] },
    { name: 'clapper', hz: 1680, bend: 1, decay: .07, modes: wood, noise: [.6, 2400, 1.2, .05], bursts: 2 },
    { name: 'cymbal', hz: 640, bend: 1, decay: 1.1, modes: metal, noise: [.8, 7200, .6, .5] },
    { name: 'gong', hz: 262, bend: 1.12, decay: 1.7, modes: metal, noise: [.1, 1400, .7, .1] },
  ] },
]
export const recipes: ReadonlyMap<string, InstrumentRecipe> = new Map(list.map(recipe => [recipe.id, recipe]))

// First match wins, so particular instruments come before the word they share
// with others. Later rows only matter for instruments the game may add.
const words: readonly (readonly [RegExp, string])[] = [
  [/\bfledgling.*\bharp\b/, 'small-harp'], [/\b(harp|lyre)\b/, 'harp'],
  [/\bblue electric\b/, 'clean-electric-guitar'], [/\belectric\b/, 'electric-guitar'],
  [/\brhythm guitar\b/, 'steel-guitar'], [/\bguitar\b/, 'guitar'], [/\b(ukulele|banjo)\b/, 'ukulele'],
  [/\b(lute|pipa|oud|sitar|mandolin|guzheng|koto|zither)\b/, 'lute'],
  [/\b(winter piano|celesta|music box)\b/, 'winter-piano'], [/\b(piano|keyboard|harpsichord)\b/, 'piano'],
  [/\b(xylophone|marimba|glockenspiel)\b/, 'xylophone'], [/\bkalimba\b/, 'kalimba'],
  [/\b(large bell|gong)\b/, 'large-bell'], [/\b(bells?|chimes?)\b/, 'small-bell'],
  [/\b(triumph handpan|steel (drum|pan))\b/, 'bright-handpan'], [/\b(handpan|hang|tongue drum)\b/, 'handpan'],
  [/\bpan ?(flute|pipes?)\b/, 'panflute'], [/\bvessel\b/, 'vessel-flute'], [/\blightmending\b.*\bflute\b/, 'bright-flute'],
  [/\b(flute|whistle|recorder|piccolo)\b/, 'flute'], [/\bocarina\b/, 'ocarina'],
  [/\b(saxophone|sax|clarinet|oboe|bassoon|accordion|harmonica|organ)\b/, 'saxophone'],
  [/\bdark horn\b/, 'dark-horn'], [/\b(bugle|trumpet|cornet)\b/, 'bugle'], [/\b(horn|trombone|tuba)\b/, 'horn'],
  [/\b(violin|viola|fiddle|erhu)\b/, 'violin'], [/\bcello\b/, 'cello'], [/\b(contrabass|double bass|bass)\b/, 'contrabass'],
  [/\b(voice|vocals?|choir|singer)\b/, 'voice'],
  [/\b(prophecy.*drum|taiko|timpani)\b/, 'great-drum'], [/\bfortune drum\b/, 'festival-drum'],
  [/\b(drums?|tambourine|cymbals?|bongos?|djembe|maracas?|percussion)\b/, 'drum'],
]
export function recipeFor(name: string): InstrumentRecipe {
  const lower = name.toLowerCase()
  return recipes.get(words.find(([pattern]) => pattern.test(lower))?.[1] ?? 'pluck')!
}

const baseCall: CallRecipe = {
  id: 'base', fm: [1, 2.6], formants: [[560, 5, 1], [1150, 7, .6], [2600, 8, .25]], open: [.75, 1.1], dry: .15, breath: .05, vibrato: [6, 10], rasp: [0, 0], space: .24,
  small: [[0, .24, 1, 320, 400, 350]], big: [[0, .95, 1, 262, 392, 400, 380, 294]],
}
const callList: CallRecipe[] = [
  baseCall,
  { id: 'bird', fm: [1, .5], formants: [[3000, 2, .6]], open: [1, 1], dry: .8, breath: .03, vibrato: [0, 0], rasp: [0, 0], space: .26,
    small: [[0, .07, .8, 2300, 3300], [.1, .11, 1, 3400, 2500]], big: [[0, .08, .7, 2200, 3200], [.11, .08, .9, 2400, 3500], [.22, .08, .9, 2500, 3600], [.34, .36, 1, 3600, 2700, 3100, 2300]] },
  { id: 'whale', fm: [1, 2.2], formants: [[260, 3, 1], [620, 4, .6], [1300, 5, .25]], open: [.7, 1.3], dry: .3, breath: .03, vibrato: [3.2, 25], rasp: [0, 0], space: .5,
    small: [[0, .8, 1, 150, 235, 170]], big: [[0, 2.4, 1, 95, 165, 240, 205, 120, 82], [.9, 1.2, .3, 480, 720, 560]] },
  { id: 'manta', fm: [1, 1.1], formants: [[420, 3, 1], [900, 4, .5]], open: [.8, 1.2], dry: .5, breath: .05, vibrato: [4.5, 22], rasp: [0, 0], space: .42,
    small: [[0, .5, 1, 210, 330, 270]], big: [[0, 1.6, 1, 165, 300, 392, 350, 220]] },
  { id: 'cosmic manta', fm: [1.414, 1.8], formants: [[700, 2, .8], [1900, 3, .5]], open: [.8, 1.5], dry: .4, breath: .04, vibrato: [3.8, 30], rasp: [7.5, .45], space: .62,
    small: [[0, .6, 1, 247, 370, 330], [.12, .5, .35, 990, 1240]], big: [[0, 1.9, 1, 196, 294, 440, 392, 262], [.35, 1.4, .35, 1175, 1568, 1319]] },
  { id: 'blue bird', fm: [2, .25], formants: [[2600, 2, .4]], open: [1, 1], dry: 1, breath: .02, vibrato: [0, 0], rasp: [0, 0], space: .34,
    small: [[0, .06, .9, 2637, 2794], [.08, .06, .9, 2093, 2217], [.16, .13, 1, 2637, 3136]],
    big: [[0, .06, .7, 2637, 2794], [.08, .06, .7, 2093, 2217], [.16, .06, .8, 2637, 2794], [.24, .06, .8, 2093, 2217], [.32, .06, .9, 2637, 2794], [.4, .06, .9, 2093, 2217], [.5, .42, 1, 2349, 3136, 2794, 3136]] },
  { id: 'baby manta', fm: [1, .8], formants: [[800, 3, 1], [1700, 4, .5]], open: [.8, 1.3], dry: .5, breath: .04, vibrato: [7, 25], rasp: [0, 0], space: .34,
    small: [[0, .2, 1, 520, 780]], big: [[0, .22, .85, 494, 740], [.27, .22, .9, 554, 830], [.56, .55, 1, 622, 988, 880, 700]] },
  { id: 'crab', fm: [.5, 3.5], formants: [[750, 5, 1], [1700, 6, .8]], open: [1.1, .9], dry: .1, breath: .35, vibrato: [0, 0], rasp: [31, .85], space: .12,
    small: [[0, .13, 1, 300, 240], [.16, .1, .8, 330, 260]], big: [[0, .16, .8, 300, 240], [.2, .16, .9, 320, 250], [.42, .7, 1, 250, 370, 300, 180]] },
  { id: 'lighthorn', fm: [1, 3.4], formants: [[900, 3, .9], [2100, 4, .5]], open: [.7, 1.2], dry: .25, breath: .07, vibrato: [5.5, 14], rasp: [0, 0], space: .46,
    small: [[0, .42, 1, 392, 587, 560]], big: [[0, 1.5, 1, 294, 440, 740, 784, 740, 494]] },
  { id: 'nightbird', fm: [1, .35], formants: [[420, 3, .6]], open: [1, 1], dry: .9, breath: .14, vibrato: [5, 10], rasp: [0, 0], space: .42,
    small: [[0, .16, .8, 370, 392, 370], [.22, .34, 1, 392, 415, 349]], big: [[0, .18, .7, 370, 392, 370], [.25, .16, .8, 370, 392, 370], [.46, .16, .8, 370, 392, 370], [.72, .9, 1, 392, 440, 392, 330]] },
  { id: 'jellyfish', fm: [3, .5], formants: [[1100, 3, .6]], open: [.8, 1.2], dry: .7, breath: .02, vibrato: [11, 90], rasp: [0, 0], space: .44,
    small: [[0, .28, 1, 587, 880, 700]], big: [[0, .3, .7, 440, 660], [.25, .3, .8, 554, 830], [.5, 1, 1, 659, 1175, 880, 990]] },
  { id: 'manatee', fm: [1, 1.9], formants: [[480, 6, .7], [1250, 8, 1], [2500, 8, .3]], open: [.9, 1.15], dry: .1, breath: .06, vibrato: [8, 18], rasp: [0, 0], space: .28,
    small: [[0, .19, 1, 330, 520, 450], [.24, .16, .7, 420, 360]], big: [[0, .3, .9, 294, 494, 440], [.36, .26, .8, 370, 523], [.68, .9, 1, 330, 587, 494, 262]] },
]
export const callRecipes: ReadonlyMap<string, CallRecipe> = new Map(callList.map(recipe => [recipe.id, recipe]))

/** A new call borrows the base voice at a pitch of its own, the same on every visit. */
export function callFor(name: string): CallRecipe {
  const key = name.toLowerCase().replace(/\bcall\b/, '').trim().replace(/\s+/g, ' '), known = callRecipes.get(key)
  if (known) return known
  const seed = [...key].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) >>> 0, 7)
  const factor = 2 ** ([-7, -5, -3, -2, 2, 3, 5, 7, 9][seed % 9] / 12)
  const move = (syllables: readonly Syllable[]) => syllables.map(([start, seconds, level, ...pitch]): Syllable => [start, seconds, level, ...pitch.map(hz => hz * factor)])
  return { ...baseCall, id: `base-${key}`, small: move(baseCall.small), big: move(baseCall.big) }
}
