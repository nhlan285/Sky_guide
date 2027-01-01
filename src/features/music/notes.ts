// Two octaves of C major, as the game lays its instruments out: 3 rows of 5.
const pitches = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84]
const labels = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6']
const keys = 'qwertasdfgzxcvb'
const drumKeys = 'qwerasdf'

/** The mark on a key: every C carries both, the rest alternate. */
export type KeyShape = 'both' | 'diamond' | 'circle'
const shapes: KeyShape[] = ['both', 'diamond', 'circle', 'diamond', 'circle', 'circle', 'diamond', 'both', 'diamond', 'circle', 'circle', 'diamond', 'circle', 'diamond', 'both']

export const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const originalNotes = pitches.map((midi, index) => ({ id: `original-note-${index + 1}`, label: labels[index], key: keys[index], shape: shapes[index], midi, frequency: frequencyOf(midi) }))
export const DRUM_PADS = drumKeys.length
export const MAX_MUSIC_VOICES = 16

/** C4 on an instrument one octave lower is C3. */
export const labelAt = (index: number, octave: number) => labels[index].replace(/\d/, digit => String(Number(digit) + octave))
export const keyLetters = (drum: boolean) => [...(drum ? drumKeys : keys)]
export function noteForKey(key: string) { return originalNotes.find(note => note.key === key.toLowerCase()) }
/** The key a keyboard event plays. `code` covers input methods that change `key` while typing. */
export function keyIndex(event: { key: string; code: string }, drum: boolean): number {
  const letters = keyLetters(drum), index = letters.indexOf(event.key.toLowerCase())
  return index >= 0 ? index : letters.indexOf(/^Key([A-Z])$/.exec(event.code)?.[1].toLowerCase() ?? '-')
}
