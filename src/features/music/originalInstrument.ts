import { DRUM_PADS, MAX_MUSIC_VOICES, originalNotes } from './notes.ts'
import type { CallRecipe, InstrumentRecipe } from './recipes.ts'
import { createSynth } from './synth.ts'
import type { Voice } from './synth.ts'

interface Press { voice: Voice | null; released: boolean; failed: boolean; play: () => Promise<boolean> }
type Start = (synth: ReturnType<typeof createSynth>, ended: () => void) => Voice

// Owns the page's one AudioContext. It is allocated only from the caller's user
// gesture; there is no download, microphone or global singleton.
export function createOriginalInstrument(factory: () => AudioContext, changed: (ids: string[]) => void) {
  let context: AudioContext | null = null, synth: ReturnType<typeof createSynth> | null = null, disposed = false, paused = false
  let volume = .6, muted = false, generation = 0, chosen: InstrumentRecipe | null = null, warming: ReturnType<typeof setTimeout> | undefined
  const voices = new Map<Voice, string>(), presses = new Map<string, Press>()
  const publish = () => { if (!disposed) changed([...voices.values()]) }
  const silent = () => disposed || muted || volume === 0
  const applyLevel = () => synth?.setLevel(muted ? 0 : volume)

  function forget(voice: Voice) { if (voices.delete(voice)) publish() }
  function silence(end: (voice: Voice) => void) {
    generation++
    presses.clear()
    const sounding = [...voices.keys()]
    voices.clear()
    sounding.forEach(end)
    if (sounding.length) publish()
  }
  const stop = () => silence(voice => voice.stop())

  function warmUp() {
    clearTimeout(warming)
    const recipe = chosen
    if (!synth || !recipe || recipe.kind === 'tone') return
    const count = recipe.kind === 'drum' ? DRUM_PADS : originalNotes.length
    const next = (key: number) => { warming = setTimeout(() => { synth?.warm(recipe, key); if (key + 1 < count) next(key + 1) }, 0) }
    next(0)
  }
  async function activate() {
    if (disposed) throw new Error('Instrument closed')
    if (!context) { context = factory(); synth = createSynth(context); applyLevel(); warmUp() }
    // `state` lags behind a suspend that was only just asked for.
    if (paused || context.state !== 'running') { paused = false; await context.resume() }
    if (disposed || context.state !== 'running') throw new Error('Audio unavailable')
  }
  async function begin(id: string, start: Start): Promise<Voice | null> {
    if (silent()) return null
    const requested = generation
    await activate()
    if (silent() || generation !== requested) return null
    // The same key again restarts its own sound; a full set gives up the oldest.
    for (const [voice, other] of [...voices]) if (other === id || voices.size >= MAX_MUSIC_VOICES) { voices.delete(voice); voice.stop() }
    const voice = start(synth!, () => forget(voice))
    voices.set(voice, id)
    publish()
    return voice
  }

  /** Starts a key. `pressId` is the finger, button or keyboard key that holds it. */
  async function press(pressId: string, recipe: InstrumentRecipe, key: number): Promise<boolean> {
    release(pressId)
    const entry: Press = { voice: null, released: false, failed: false, async play() {
      entry.voice = await begin(`note:${recipe.id}:${key}`, (made, ended) => made.note(recipe, key, ended))
      if (entry.released) entry.voice?.release()
      return entry.voice !== null
    } }
    presses.set(pressId, entry)
    try { return await entry.play() } catch (error) { entry.failed = true; throw error }
  }
  function release(pressId: string) {
    const entry = presses.get(pressId)
    if (!entry) return
    presses.delete(pressId)
    entry.released = true
    if (entry.voice) entry.voice.release()
    // On touch screens only lifting the finger counts as a gesture, so audio may not start before this.
    else if (entry.failed) void entry.play().catch(() => {})
    else if (context && context.state !== 'running') void context.resume().catch(() => {})
  }
  const call = async (id: string, recipe: CallRecipe, big: boolean) => await begin(`call:${id}`, (made, ended) => made.call(recipe, big, ended)) !== null

  /** Silences the previous instrument and gets the next one ready. */
  function choose(recipe: InstrumentRecipe) {
    if (recipe === chosen) return
    stop()
    chosen = recipe
    warmUp()
  }
  function setVolume(value: number) {
    if (!Number.isFinite(value)) return
    volume = Math.min(1, Math.max(0, value))
    applyLevel()
    if (volume === 0) stop()
  }
  function setMuted(value: boolean) { muted = value; if (value) stop(); applyLevel() }
  function suspend() {
    silence(voice => voice.cut())
    paused = true
    if (context && context.state !== 'closed') void context.suspend().catch(() => {})
  }
  function dispose() {
    if (disposed) return
    clearTimeout(warming)
    silence(voice => voice.cut())
    disposed = true
    synth?.close()
    if (context && context.state !== 'closed') void context.close().catch(() => {})
  }
  const isRunning = () => !paused && context?.state === 'running'
  return { activate, isRunning, choose, press, release, call, stop, suspend, dispose, setVolume, setMuted }
}
