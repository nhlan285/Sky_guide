import { frequencyOf, originalNotes } from './notes.ts'
import type { CallRecipe, DrumHit, DrumRecipe, ModalRecipe, Mode, PluckRecipe, Resonance, ToneRecipe } from './recipes.ts'

// Sounds that end by themselves are computed here as plain samples, without Web
// Audio, so the same code can be measured in tests.
export type Samples = Float32Array<ArrayBuffer>
const TAU = 2 * Math.PI
const SHINE_HZ = 4000
const MAX_SECONDS = 5
/** Loudness every sound is brought to, as the root mean square of its strongest moment. */
export const LOUDNESS = .3

/** Repeatable noise, so a key sounds the same each time. */
export function noiseSource(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 2147483648 - 1
  }
}

/** Band-pass whose centre may move on every sample; unity gain at the centre. */
function bandpass(rate: number) {
  let low = 0, band = 0
  return (input: number, hz: number, q: number) => {
    const g = Math.tan(Math.PI * Math.min(hz, rate * .45) / rate), k = 1 / q
    const v1 = (band + g * (input - low)) / (1 + g * (g + k)), v2 = low + g * v1
    band = 2 * v1 - band
    low = 2 * v2 - low
    return k * v1
  }
}

/** Evens out loudness between sounds, then fades the last moments to silence. */
function finish(samples: Samples, rate: number): Samples {
  const block = Math.round(rate * .05)
  let peak = 0, loudest = 0
  for (let start = 0; start < samples.length; start += block) {
    let sum = 0
    for (let i = start; i < Math.min(start + block, samples.length); i++) {
      sum += samples[i] ** 2
      peak = Math.max(peak, Math.abs(samples[i]))
    }
    loudest = Math.max(loudest, Math.sqrt(sum / block))
  }
  if (!peak) return samples
  const gain = Math.min(.95 / peak, LOUDNESS / loudest), fade = Math.min(samples.length, Math.round(rate * .03))
  for (let i = 0; i < samples.length; i++) samples[i] *= gain * Math.min(1, (samples.length - 1 - i) / fade)
  return samples
}

function addBody(samples: Samples, body: readonly Resonance[], rate: number) {
  const filters = body.map(([hz, q, gain]) => ({ hz, q, gain, filter: bandpass(rate) }))
  for (let i = 0; i < samples.length; i++) {
    const dry = samples[i]
    for (const { hz, q, gain, filter } of filters) samples[i] += gain * filter(dry, hz, q)
  }
}

/** High notes die away sooner than low ones. */
const ring = (decay: number, hz: number) => decay * (261.6 / hz) ** .4

/** A string as a loop one period long that loses a little on each pass (Karplus-Strong). */
function addString(out: Samples, recipe: PluckRecipe, hz: number, rate: number, level: number, random: () => number) {
  const turn = TAU * hz / rate, decay = ring(recipe.decay, hz)
  const loss = 10 ** (-3 / (hz * decay)), shineLoss = 10 ** (-3 / (hz * Math.min(recipe.shine, decay * .8)))
  const ratio = (shineLoss / loss) ** 2, k = (1 - ratio * Math.cos(TAU * SHINE_HZ / rate)) / (1 - ratio), damping = k - Math.sqrt(k * k - 1)
  // The loop must last exactly one period, filter delays included, or the note is out of tune.
  const wanted = rate / hz - Math.atan2(damping * Math.sin(turn), 1 - damping * Math.cos(turn)) / turn
  const size = Math.floor(wanted - .3), rest = wanted - size
  const tuning = Math.sin((1 - rest) * turn / 2) / Math.sin((1 + rest) * turn / 2)
  const loop = new Float64Array(size), count = Math.min(Math.floor(size / 2) - 1, Math.floor(9000 / hz))
  for (let n = 1; n <= count; n++) {
    const amount = Math.sin(n * Math.PI * recipe.position) / n ** recipe.softness, phase = random() * .6
    for (let i = 0; i < size; i++) loop[i] += amount * Math.sin(TAU * n * i / size + phase)
  }
  let filtered = 0, before = 0, tuned = 0
  for (let i = 0, at = 0; i < out.length; i++) {
    const sample = loop[at]
    out[i] += level * sample
    filtered = (1 - damping) * sample + damping * filtered
    const next = loss * filtered
    tuned = tuning * next + before - tuning * tuned
    before = next
    loop[at] = tuned
    at = at + 1 === size ? 0 : at + 1
  }
}

export function renderPluck(recipe: PluckRecipe, hz: number, rate: number): Samples {
  const out = new Float32Array(Math.round(rate * Math.min(MAX_SECONDS, ring(recipe.decay, hz) * .9))), random = noiseSource(Math.round(hz * 8))
  addString(out, recipe, hz, rate, 1, random)
  if (recipe.course) addString(out, recipe, hz * 2 ** (recipe.course / 1200), rate, .7, random)
  addBody(out, recipe.body, rate)
  if (recipe.drive) {
    let peak = 0, first = 0, second = 0
    for (const sample of out) peak = Math.max(peak, Math.abs(sample))
    const smooth = 1 - Math.exp(-TAU * (recipe.cabinet ?? 5000) / rate)
    for (let i = 0; i < out.length; i++) {
      first += smooth * (Math.tanh(recipe.drive * out[i] / peak) - first)
      second += smooth * (first - second)
      out[i] = second
    }
  }
  const attack = Math.round(rate * .0015)
  for (let i = 0; i < attack; i++) out[i] *= i / attack
  return finish(out, rate)
}

function addModes(out: Samples, modes: readonly Mode[], hz: number, rate: number, decay: number, beat: number) {
  for (const [ratio, level, length] of modes) {
    // Beating pairs share the loudness of the mode they split.
    for (const [offset, share] of beat ? [[0, .65], [beat, .35]] : [[0, 1]]) {
      const turn = TAU * (hz * ratio + offset) / rate
      if (turn > Math.PI * .9) continue
      const loss = 10 ** (-3 / (rate * decay * length)), feedback = 2 * loss * Math.cos(turn), loss2 = loss * loss
      let previous = 0, current = level * share * Math.sin(turn)
      for (let i = 1, end = Math.min(out.length, Math.ceil(rate * decay * length * 1.2)); i < end; i++) {
        out[i] += current
        const next = feedback * current - loss2 * previous
        previous = current
        current = next
      }
    }
  }
}

function addNoise(out: Samples, rate: number, random: () => number, level: number, hz: number, q: number, seconds: number, bursts = 1) {
  const filter = bandpass(rate), gap = Math.round(rate * .018)
  for (let i = 0, end = Math.min(out.length, Math.round(rate * (seconds * 2.5)) + gap * bursts); i < end; i++) {
    const since = (i - Math.min(bursts - 1, Math.floor(i / gap)) * gap) / rate
    out[i] += level * filter(random(), hz, q) * Math.min(1, since * 1500) * 10 ** (-2 * since / seconds)
  }
}

export function renderModal(recipe: ModalRecipe, hz: number, rate: number): Samples {
  const decay = ring(recipe.decay, hz), longest = Math.max(...recipe.modes.map(([, , length]) => length))
  const out = new Float32Array(Math.round(rate * Math.min(MAX_SECONDS, decay * longest))), [level, centre, seconds] = recipe.strike
  addModes(out, recipe.modes, hz, rate, decay, recipe.beat)
  const attack = Math.round(rate * recipe.attack)
  for (let i = 0; i < attack; i++) out[i] *= i / attack
  addNoise(out, rate, noiseSource(Math.round(hz * 8)), level * 3, centre, .8, seconds)
  return finish(out, rate)
}

export function renderHit(hit: DrumHit, rate: number): Samples {
  const [level, centre, q, seconds] = hit.noise
  const out = new Float32Array(Math.round(rate * Math.min(MAX_SECONDS, Math.max(hit.modes.length ? hit.decay : 0, seconds * 1.6) + .05)))
  for (const [ratio, loudness, length] of hit.modes) {
    let phase = 0
    for (let i = 0; i < out.length; i++) {
      const time = i / rate
      phase += TAU * hit.hz * ratio * (1 + (hit.bend - 1) * Math.exp(-time * 28)) / rate
      out[i] += loudness * Math.sin(phase) * Math.min(1, time * 1000) * 10 ** (-3 * time / (hit.decay * length))
    }
  }
  addNoise(out, rate, noiseSource(hit.hz + centre), level * 3, centre, q, seconds, hit.bursts)
  return finish(out, rate)
}

/** Follows the pitches a syllable passes through, without corners. */
function glide(pitches: readonly number[], progress: number): number {
  const place = progress * (pitches.length - 1), index = Math.min(pitches.length - 2, Math.floor(place))
  if (index < 0) return pitches[0]
  const ease = (1 - Math.cos(Math.PI * (place - index))) / 2
  return pitches[index] * (pitches[index + 1] / pitches[index]) ** ease
}

export function renderCall(recipe: CallRecipe, big: boolean, rate: number): Samples {
  const syllables = big ? recipe.big : recipe.small, random = noiseSource(recipe.id.length * 97 + (big ? 1 : 0))
  const out = new Float32Array(Math.round(rate * (Math.max(...syllables.map(([start, seconds]) => start + seconds)) + .04)))
  const [ratio, index] = recipe.fm, [shake, cents] = recipe.vibrato, [rasp, depth] = recipe.rasp
  for (const [start, seconds, level, ...pitches] of syllables) {
    const filters = recipe.formants.map(([hz, q, gain]) => ({ hz, q, gain, filter: bandpass(rate) }))
    const first = Math.round(start * rate), length = Math.round(seconds * rate), attack = Math.min(.05, seconds * .25), release = Math.min(.35, seconds * .5)
    let carrier = 0, modulator = 0
    for (let i = 0; i < length; i++) {
      const time = i / rate, progress = i / length
      const hz = glide(pitches, progress) * 2 ** (cents * Math.sin(TAU * shake * time) * Math.min(1, time * 4) / 1200)
      carrier += TAU * hz / rate
      modulator += TAU * hz * ratio / rate
      const swell = Math.sin(Math.PI / 2 * Math.min(1, time / attack)) * Math.sin(Math.PI / 2 * Math.min(1, (seconds - time) / release)) ** 2
      const source = Math.sin(carrier + index * (.4 + .6 * swell) * Math.sin(modulator)) + recipe.breath * 2 * random()
      const mouth = recipe.open[0] + (recipe.open[1] - recipe.open[0]) * Math.sin(Math.PI * progress)
      let sample = recipe.dry * source
      for (const { hz: centre, q, gain, filter } of filters) sample += gain * filter(source, centre * mouth, q)
      out[first + i] += level * swell * sample * (1 - depth * (.5 + .5 * Math.sin(TAU * rasp * time)))
    }
  }
  return finish(out, rate)
}

export const pitchOf = (octave: number, key: number) => frequencyOf(originalNotes[key].midi + 12 * octave)

/** One key of an instrument that rings out by itself. */
export function renderNote(recipe: PluckRecipe | ModalRecipe | DrumRecipe, key: number, rate: number): Samples {
  if (recipe.kind === 'drum') return renderHit(recipe.pads[key % recipe.pads.length], rate)
  const hz = pitchOf(recipe.octave, key)
  return recipe.kind === 'pluck' ? renderPluck(recipe, hz, rate) : renderModal(recipe, hz, rate)
}

/** Highest the low-pass of a held note opens, kept below the range of every sample rate. */
export const openCutoff = (recipe: ToneRecipe, hz: number) => Math.min(16000, hz * recipe.glow[1])

/** Loudness of a held note after its filters, so that all of them can be brought to the same level. */
export function toneLoudness(recipe: ToneRecipe, hz: number): number {
  const cutoff = openCutoff(recipe, hz)
  return Math.sqrt(recipe.harmonics.reduce((sum, level, index) => {
    const frequency = hz * (index + 1)
    let power = level ** 2 / 2 / (1 + (frequency / cutoff) ** 4)
    for (const [centre, q, gain] of recipe.body) {
      const x = frequency / centre, boost = 10 ** (gain / 40), away = (1 - x * x) ** 2
      power *= (away + (boost * x / q) ** 2) / (away + (x / (boost * q)) ** 2)
    }
    return sum + power
  }, 0))
}

/** The echo of a small open place: noise that fades out and loses its highs. */
export function renderEcho(rate: number, seconds: number, seed: number): Samples {
  const out = new Float32Array(Math.round(rate * seconds)), random = noiseSource(seed)
  let soft = 0
  for (let i = 0; i < out.length; i++) {
    const progress = i / out.length
    soft += (.55 - .45 * progress) * (random() - soft)
    out[i] = soft * (1 - progress) ** 3 * Math.min(1, i / (rate * .012))
  }
  return out
}
