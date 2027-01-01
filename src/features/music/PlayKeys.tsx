import type { ReactNode } from 'react'
import type { musicCopy } from './copy.ts'
import { keyLetters, labelAt, originalNotes } from './notes.ts'
import type { KeyShape } from './notes.ts'
import type { InstrumentRecipe } from './recipes.ts'

function Mark({ shape }: { shape: KeyShape }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    {shape === 'circle' ? null : <path d="M32 3 61 32 32 61 3 32Z" />}
    {shape === 'diamond' ? null : <circle cx="32" cy="32" r={shape === 'both' ? 20 : 27} />}
  </svg>
}

interface KeyHandlers { onDown: (pressId: string, key: number) => void; onUp: (pressId: string) => void }
function PlayKey({ index, label, letter, playing, className, children, onDown, onUp }: KeyHandlers & { index: number; label: string; letter: string; playing: boolean; className: string; children?: ReactNode }) {
  const held = `button-${index}`
  return <button type="button" className={`${className}${playing ? ' is-playing' : ''}`} aria-label={`${label}, ${letter}`}
    onPointerDown={event => {
      if (event.button !== 0) return
      // Safari does not focus a clicked button, and letter keys need focus nearby.
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture(event.pointerId)
      onDown(`pointer-${event.pointerId}`, index)
    }}
    onPointerUp={event => onUp(`pointer-${event.pointerId}`)}
    onPointerCancel={event => onUp(`pointer-${event.pointerId}`)}
    onLostPointerCapture={event => onUp(`pointer-${event.pointerId}`)}
    onKeyDown={event => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); if (!event.repeat) onDown(held, index) }}
    onKeyUp={event => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); onUp(held) }}
    onBlur={() => onUp(held)}
    // Assistive technology sends a bare click, with no press before it.
    onClick={event => { if (event.detail === 0) { onDown(held, index); onUp(held) } }}
  >{children}<span>{label}</span><kbd aria-hidden="true">{letter}</kbd></button>
}

export function PlayKeys({ copy, recipe, playing, onDown, onUp }: KeyHandlers & { copy: (typeof musicCopy)['vi']; recipe: InstrumentRecipe; playing: ReadonlySet<number> }) {
  const drum = recipe.kind === 'drum', letters = keyLetters(drum).map(letter => letter.toUpperCase())
  return <fieldset className={`music-keys${drum ? ' music-keys--drum' : ''}`} tabIndex={0} aria-describedby="music-key-help" onContextMenu={event => event.preventDefault()}>
    <legend>{drum ? copy.padsLabel : copy.keysLabel}</legend>
    {drum ? recipe.pads.map((pad, index) => <PlayKey key={pad.name} index={index} className="music-pad" label={copy.drums[pad.name]} letter={letters[index]} playing={playing.has(index)} onDown={onDown} onUp={onUp} />)
      : originalNotes.map((note, index) => <PlayKey key={note.id} index={index} className="music-note" label={labelAt(index, recipe.octave)} letter={letters[index]} playing={playing.has(index)} onDown={onDown} onUp={onUp}><Mark shape={note.shape} /></PlayKey>)}
  </fieldset>
}
