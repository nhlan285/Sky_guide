import { useEffect, useRef, useState } from 'react'
import { calls } from './catalog.ts'
import type { MusicItem } from './catalog.ts'
import type { musicCopy } from './copy.ts'
import { SoundPicture } from './SoundPicture.tsx'

/** How long a press must last to become a big call. */
const HOLD_MS = 420

function CallButton({ item, sounding, tapIsBig, isRunning, onCall }: { item: MusicItem; sounding: boolean; tapIsBig: boolean; isRunning: () => boolean; onCall: (item: MusicItem, big: boolean) => void }) {
  const [pressed, setPressed] = useState(false)
  const timer = useRef<number | undefined>(undefined), charged = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  function begin() {
    window.clearTimeout(timer.current)
    charged.current = false
    setPressed(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      // Until audio runs, a touch screen only lets it start when the finger lifts.
      if (isRunning()) onCall(item, true)
      else charged.current = true
    }, HOLD_MS)
  }
  function end(lifted: boolean) {
    setPressed(false)
    if (lifted && charged.current) onCall(item, true)
    else if (lifted && timer.current !== undefined) onCall(item, tapIsBig)
    window.clearTimeout(timer.current)
    timer.current = undefined
    charged.current = false
  }
  return <button type="button" className={`music-call${pressed ? ' is-pressed' : ''}${sounding ? ' is-sounding' : ''}`}
    onPointerDown={event => { if (event.button !== 0) return; event.currentTarget.setPointerCapture(event.pointerId); begin() }}
    onPointerUp={() => end(true)} onPointerCancel={() => end(false)} onBlur={() => end(false)} onContextMenu={event => event.preventDefault()}
    onKeyDown={event => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); if (!event.repeat) begin() }}
    onKeyUp={event => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); end(true) }}
    onClick={event => { if (event.detail === 0) onCall(item, tapIsBig) }}
  >
    <SoundPicture hashes={[item.icon, item.picture]} size="thumbnails" className="item-icon" />
    <span className="music-call__name" lang="en">{item.name}</span>
    <span className="music-call__from" lang="en">{item.spirit ?? item.origin}</span>
  </button>
}

export function CallBoard({ copy, sounding, isRunning, onCall }: { copy: (typeof musicCopy)['vi']; sounding: ReadonlySet<string>; isRunning: () => boolean; onCall: (item: MusicItem, big: boolean) => void }) {
  const [tapIsBig, setTapIsBig] = useState(false)
  return <>
    <p>{copy.callsHint}</p>
    <label className="music-check"><input type="checkbox" checked={tapIsBig} onChange={event => setTapIsBig(event.target.checked)} />{copy.alwaysBig}</label>
    <div className="music-calls">{calls.map(item => <CallButton key={item.id} item={item} sounding={sounding.has(`call:${item.id}`)} tapIsBig={tapIsBig} isRunning={isRunning} onCall={onCall} />)}</div>
  </>
}
