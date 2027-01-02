/** Optional ethereal Sky-inspired Web Audio chimes (off by default, zero external audio assets). */
const STORAGE_KEY = 'sky-guide-ui-sound'
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] // C5 D5 E5 G5 A5 C6

let audioCtx: AudioContext | null = null
let noteIndex = 0

export function readUiSoundEnabled(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}

export function writeUiSoundEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // Ignore storage errors in private browsing.
  }
}

export type ChimeKind = 'star' | 'candle' | 'soft'

/** Plays a quiet, warm Sky harp/bell harmonic if the user enabled UI sound. */
export function playUiChime(kind: ChimeKind = 'soft', force = false): void {
  if (typeof window === 'undefined') return
  if (!force && !readUiSoundEnabled()) return
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) return
  try {
    if (!audioCtx) audioCtx = new AudioCtor()
    if (audioCtx.state === 'suspended') void audioCtx.resume()
    const now = audioCtx.currentTime
    const baseFreq = kind === 'candle'
      ? PENTATONIC_HZ[noteIndex++ % PENTATONIC_HZ.length]
      : kind === 'star'
        ? PENTATONIC_HZ[(noteIndex++ + 2) % PENTATONIC_HZ.length]
        : PENTATONIC_HZ[0]

    const osc = audioCtx.createOscillator()
    const harmonic = audioCtx.createOscillator()
    const gain = audioCtx.createGain()

    osc.type = 'sine'
    harmonic.type = 'triangle'
    osc.frequency.setValueAtTime(baseFreq, now)
    harmonic.frequency.setValueAtTime(baseFreq * 2, now)

    const peak = kind === 'candle' ? 0.065 : kind === 'star' ? 0.055 : 0.04
    const decay = kind === 'star' ? 0.85 : 0.55
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay)

    const harmonicGain = audioCtx.createGain()
    harmonicGain.gain.setValueAtTime(0.18, now)

    osc.connect(gain)
    harmonic.connect(harmonicGain)
    harmonicGain.connect(gain)
    gain.connect(audioCtx.destination)

    osc.start(now)
    harmonic.start(now)
    osc.stop(now + decay + 0.04)
    harmonic.stop(now + decay + 0.04)
  } catch {
    // Audio playback is strictly optional.
  }
}
