import { LOUDNESS, noiseSource, openCutoff, pitchOf, renderCall, renderEcho, renderNote, toneLoudness } from './render.ts'
import type { Samples } from './render.ts'
import type { CallRecipe, InstrumentRecipe, ToneRecipe } from './recipes.ts'

// Builds sound out of Web Audio nodes: no recordings, no files, no downloads.
const VOICE_GAIN = .34
const CACHED_SOUNDS = 40
/** A quick tap on a held instrument still has to speak. */
const SHORTEST_NOTE = .12

export interface Voice {
  /** The key was let go. Struck and plucked sounds ring on. */
  release(): void
  /** Fades out at once, without a click. */
  stop(): void
  /** Silences and frees everything now, for when the context itself stops. */
  cut(): void
}

export function createSynth(context: AudioContext) {
  const rate = Math.min(context.sampleRate, 48000)
  const buffers = new Map<string, AudioBuffer>(), waves = new Map<string, PeriodicWave>()
  const bus = context.createGain(), limiter = context.createDynamicsCompressor(), output = context.createGain()
  const echo = context.createConvolver(), noise = context.createBuffer(1, rate * 2, rate)

  limiter.threshold.value = -16; limiter.knee.value = 14; limiter.ratio.value = 8
  limiter.attack.value = .003; limiter.release.value = .2
  output.gain.value = 0
  bus.connect(limiter); echo.connect(limiter); limiter.connect(output); output.connect(context.destination)

  const hiss = noiseSource(1), samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = hiss()
  const space = context.createBuffer(2, Math.round(context.sampleRate * 1.5), context.sampleRate)
  for (const channel of [0, 1]) space.copyToChannel(renderEcho(context.sampleRate, 1.5, channel + 2), channel)
  echo.buffer = space

  function buffer(key: string, render: () => Samples): AudioBuffer {
    let found = buffers.get(key)
    if (found) buffers.delete(key)
    else {
      const rendered = render()
      found = context.createBuffer(1, rendered.length, rate)
      found.copyToChannel(rendered, 0)
    }
    // Reinserting keeps the sounds in use at the end; the oldest one goes first.
    buffers.set(key, found)
    if (buffers.size > CACHED_SOUNDS) buffers.delete(buffers.keys().next().value!)
    return found
  }
  const noteBuffer = (recipe: Exclude<InstrumentRecipe, ToneRecipe>, key: number) => buffer(`${recipe.id}:${key}`, () => renderNote(recipe, key, rate))

  function gain(value: number) {
    const node = context.createGain()
    node.gain.value = value
    return node
  }

  /** Joins a sound to the master and handles how it ends. `sources[0]` decides when it is over. */
  function voice(sources: AudioScheduledSourceNode[], parts: AudioNode[], gate: GainNode, wet: number, ended: () => void, fade: number | null): Voice {
    const send = gain(wet), nodes = [...sources, ...parts, gate, send], started = context.currentTime
    let over = false
    gate.connect(bus); gate.connect(send); send.connect(echo)
    const finish = () => {
      if (over) return
      over = true
      for (const node of nodes) node.disconnect()
      ended()
    }
    const close = (at: number, seconds: number) => {
      if (over) return
      gate.gain.setTargetAtTime(0, at, seconds / 4)
      for (const source of sources) source.stop(at + seconds * 1.5)
    }
    sources[0].onended = finish
    return {
      release() { if (fade !== null) close(Math.max(context.currentTime, started + SHORTEST_NOTE), fade) },
      stop() { close(context.currentTime, .03) },
      cut() {
        if (over) return
        for (const source of sources) source.stop()
        finish()
      },
    }
  }

  function play(sound: AudioBuffer, level: number, wet: number, ended: () => void): Voice {
    const source = context.createBufferSource(), gate = gain(level * VOICE_GAIN)
    source.buffer = sound
    source.connect(gate)
    const made = voice([source], [], gate, wet, ended, null)
    source.start()
    return made
  }

  function wave(recipe: ToneRecipe): PeriodicWave {
    let found = waves.get(recipe.id)
    if (!found) {
      const sines = new Float32Array([0, ...recipe.harmonics])
      found = context.createPeriodicWave(new Float32Array(sines.length), sines, { disableNormalization: true })
      waves.set(recipe.id, found)
    }
    return found
  }

  function hold(recipe: ToneRecipe, key: number, ended: () => void): Voice {
    const now = context.currentTime, hz = pitchOf(recipe.octave, key), open = now + recipe.attack, sources: AudioScheduledSourceNode[] = [], parts: AudioNode[] = []
    const add = <Node extends AudioNode>(node: Node): Node => { parts.push(node); return node }
    const gate = gain(recipe.level * VOICE_GAIN), swell = add(gain(0))
    swell.gain.setValueAtTime(0, now)
    swell.gain.linearRampToValueAtTime(1, open)
    swell.gain.setTargetAtTime(.85, open, .25)
    swell.connect(gate)

    const players = recipe.ensemble ? [-recipe.ensemble / 2, recipe.ensemble / 2] : [0]
    const [wobble, cents, delay] = recipe.vibrato, vibrato = context.createOscillator(), depth = add(gain(0))
    vibrato.frequency.value = wobble
    depth.gain.setValueAtTime(0, now + delay)
    depth.gain.linearRampToValueAtTime(cents, now + delay + .4)
    vibrato.connect(depth)

    const mix = add(gain(LOUDNESS / toneLoudness(recipe, hz) / Math.sqrt(players.length)))
    for (const offset of players) {
      const oscillator = context.createOscillator()
      oscillator.setPeriodicWave(wave(recipe))
      oscillator.frequency.value = hz
      oscillator.detune.setValueAtTime(offset - (recipe.scoop ?? 0), now)
      oscillator.detune.linearRampToValueAtTime(offset, now + recipe.attack * 1.2)
      depth.connect(oscillator.detune)
      oscillator.connect(mix)
      sources.push(oscillator)
    }
    sources.push(vibrato)

    const lid = add(context.createBiquadFilter())
    lid.type = 'lowpass'
    lid.Q.value = -3 // dB for a low-pass: no bump at the cutoff
    lid.frequency.setValueAtTime(Math.min(openCutoff(recipe, hz), hz * recipe.glow[0]), now)
    lid.frequency.linearRampToValueAtTime(openCutoff(recipe, hz), now + recipe.attack * 1.5)
    mix.connect(lid)
    let last: AudioNode = lid
    for (const [centre, q, boost] of recipe.body) {
      const peak = add(context.createBiquadFilter())
      peak.type = 'peaking'; peak.frequency.value = centre; peak.Q.value = q; peak.gain.value = boost
      last.connect(peak)
      last = peak
    }
    last.connect(swell)

    const [air, narrow] = recipe.breath, breath = context.createBufferSource(), band = add(context.createBiquadFilter())
    // White noise left after the band-pass, so `air` is a share of the note's own loudness.
    const left = Math.sqrt(Math.min(1, Math.PI * hz / narrow / rate) / 3), blow = add(gain(air * LOUDNESS / left))
    breath.buffer = noise; breath.loop = true
    band.type = 'bandpass'; band.frequency.value = hz; band.Q.value = narrow
    breath.connect(band); band.connect(blow); blow.connect(swell)
    sources.push(breath)

    if (recipe.growl) {
      const growl = context.createOscillator(), amount = add(gain(recipe.growl[1]))
      growl.frequency.value = recipe.growl[0]
      growl.connect(amount); amount.connect(swell.gain)
      sources.push(growl)
    }
    const made = voice(sources, parts, gate, recipe.space, ended, recipe.release)
    for (const source of sources) source.start(now)
    return made
  }

  return {
    note: (recipe: InstrumentRecipe, key: number, ended: () => void): Voice => recipe.kind === 'tone' ? hold(recipe, key, ended) : play(noteBuffer(recipe, key), recipe.level, recipe.space, ended),
    call: (recipe: CallRecipe, big: boolean, ended: () => void): Voice => play(buffer(`call:${recipe.id}:${big}`, () => renderCall(recipe, big, rate)), big ? 1.25 : .8, recipe.space, ended),
    /** Computes a sound before it is needed, so the first press is not late. */
    warm(recipe: InstrumentRecipe, key: number) { if (recipe.kind !== 'tone') noteBuffer(recipe, key) },
    setLevel(level: number) { output.gain.setTargetAtTime(level, context.currentTime, .01) },
    close() { for (const node of [bus, echo, limiter, output]) node.disconnect() },
  }
}
