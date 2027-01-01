import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard, StatusBadge } from '../../shared/ui/primitives'
import { CallBoard } from './CallBoard.tsx'
import { calls, instrumentById, instruments } from './catalog.ts'
import type { MusicItem } from './catalog.ts'
import { musicCopy } from './copy.ts'
import { InstrumentPicker } from './InstrumentPicker.tsx'
import { keyIndex, keyLetters } from './notes.ts'
import { createOriginalInstrument } from './originalInstrument.ts'
import { PlayKeys } from './PlayKeys.tsx'
import { callFor, recipeFor } from './recipes.ts'
import { SoundPicture } from './SoundPicture.tsx'

const noPresses: ReadonlyMap<string, number> = new Map()

export function MusicPlayground() {
  const copy = musicCopy[useLocale().locale]
  const [params, setParams] = useSearchParams()
  const requested = params.get('instrument'), found = instrumentById(requested), selected = found ?? instruments[0]
  const recipe = recipeFor(selected.name), drum = recipe.kind === 'drum'
  const player = useRef<ReturnType<typeof createOriginalInstrument> | null>(null), changeButton = useRef<HTMLButtonElement>(null), mounted = useRef(false)
  const [volume, setVolume] = useState(60), [muted, setMuted] = useState(false), [pickerOpen, setPickerOpen] = useState(false)
  const [status, setStatus] = useState<'idle' | 'ready' | 'error'>('idle')
  const [presses, setPresses] = useState(noPresses), [sounding, setSounding] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => { player.current?.choose(recipe) }, [recipe])
  useEffect(() => {
    mounted.current = true
    const pause = () => { player.current?.suspend(); setPresses(noPresses) }
    const visibility = () => { if (document.hidden) pause() }
    window.addEventListener('blur', pause); window.addEventListener('pagehide', pause); document.addEventListener('visibilitychange', visibility)
    return () => {
      mounted.current = false
      window.removeEventListener('blur', pause); window.removeEventListener('pagehide', pause); document.removeEventListener('visibilitychange', visibility)
      player.current?.dispose(); player.current = null
    }
  }, [])

  function getPlayer() {
    if (!player.current) {
      player.current = createOriginalInstrument(() => new AudioContext(), ids => {
        if (!mounted.current) return
        setSounding(new Set(ids))
        if (ids.length) setStatus('ready')
      })
      player.current.setVolume(volume / 100); player.current.setMuted(muted); player.current.choose(recipe)
    }
    return player.current
  }
  const failed = () => { if (mounted.current) setStatus('error') }
  function down(pressId: string, key: number) {
    setPresses(current => new Map(current).set(pressId, key))
    getPlayer().press(pressId, recipe, key).catch(failed)
  }
  function up(pressId: string) {
    player.current?.release(pressId)
    setPresses(current => { if (!current.has(pressId)) return current; const next = new Map(current); next.delete(pressId); return next })
  }
  function pick(item: MusicItem) {
    setPresses(noPresses)
    setParams({ instrument: String(item.id) }, { replace: true })
  }

  return <div className="information-page music-page">
    <Link className="text-link" to="/hub">{copy.back}</Link>
    <div className="page-intro"><h1 id="page-title" tabIndex={-1}>{copy.title}</h1>
      <StatusBadge>{copy.badge}</StatusBadge>
      <p>{copy.intro(instruments.length, calls.length)}</p>
    </div>
    <div className="music-table"
      onKeyDown={event => {
        if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
        const key = keyIndex(event, drum)
        if (key < 0) return
        event.preventDefault(); down(`code-${event.code}`, key)
      }}
      onKeyUp={event => up(`code-${event.code}`)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) for (const pressId of presses.keys()) if (pressId.startsWith('code-')) up(pressId) }}>
      <div className="music-now">
        <SoundPicture hashes={[selected.picture, selected.icon]} size="cards" className="music-now__picture" />
        <div>
          <h2 lang="en">{selected.name}</h2>
          <p>{copy.from} <span lang="en">{[selected.spirit, selected.origin].filter(Boolean).join(' · ')}</span></p>
          {selected.legacy ? <Link className="text-link" to={`/items/${selected.legacy}`}>{copy.viewItem}</Link> : null}
        </div>
        <button ref={changeButton} type="button" className="button button--quiet music-change" aria-expanded={pickerOpen} aria-controls="music-picker" onClick={() => setPickerOpen(!pickerOpen)}>{pickerOpen ? copy.close : copy.change}</button>
      </div>
      <InstrumentPicker id="music-picker" copy={copy} selected={selected} open={pickerOpen} onPick={pick} onDone={() => { if (pickerOpen) { setPickerOpen(false); changeButton.current?.focus() } }} />
      <div className="music-play">
        {requested && !found ? <p role="status">{copy.unknownLink}</p> : null}
        <PlayKeys copy={copy} recipe={recipe} playing={new Set(presses.values())} onDown={down} onUp={up} />
        <p id="music-key-help">{recipe.kind === 'tone' ? copy.holdHint : copy.tapHint} <span className="music-letters">{copy.keyboardHint(keyLetters(drum).join(' ').toUpperCase())}</span></p>
        <div className="music-controls">
          {status === 'ready' ? null : <Button onClick={() => { getPlayer().activate().then(() => { if (mounted.current) setStatus('ready') }, failed) }}>{status === 'error' ? copy.retry : copy.enable}</Button>}
          <Button className="button--quiet" onClick={() => { setMuted(!muted); player.current?.setMuted(!muted) }}>{muted ? copy.unmute : copy.mute}</Button>
          <Button className="button--quiet" onClick={() => player.current?.stop()}>{copy.stop}</Button>
          <div className="input-field"><label htmlFor="music-volume">{copy.volume} {volume}%</label><input id="music-volume" type="range" min="0" max="100" value={volume} onChange={event => { const next = Number(event.target.value); setVolume(next); player.current?.setVolume(next / 100) }} /></div>
        </div>
        <p role="status">{status === 'error' ? copy.error : muted ? copy.muted : status === 'ready' ? copy.ready : copy.idle}</p>
      </div>
    </div>
    <SectionCard id="music-calls" title={copy.callsTitle}>
      <CallBoard copy={copy} sounding={sounding} isRunning={() => player.current?.isRunning() ?? false} onCall={(item, big) => { getPlayer().call(String(item.id), callFor(item.name), big).catch(failed) }} />
    </SectionCard>
  </div>
}
