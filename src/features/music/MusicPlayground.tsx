import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { useLocale } from '../../shared/i18n/useLocale'
import { CallBoard } from './CallBoard.tsx'
import { calls, instrumentById, instruments } from './catalog.ts'
import type { MusicItem } from './catalog.ts'
import { musicCopy } from './copy.ts'
import { keyIndex, keyLetters } from './notes.ts'
import { createOriginalInstrument } from './originalInstrument.ts'
import { PlayKeys } from './PlayKeys.tsx'
import { callFor, recipeFor } from './recipes.ts'
import { SoundPicture } from './SoundPicture.tsx'

const noPresses: ReadonlyMap<string, number> = new Map()
const musicSkyStyle = {
  '--sky-top': '#0a1236',
  '--sky-middle': '#2c3f88',
  '--sky-low': '#6f7fce',
  '--sky-glow': '#c7e3ee',
  '--sky-ground': '#4b558f',
  '--cloud-light': 'color-mix(in srgb, #c7e3ee 72%, #fff)',
  '--cloud-shade': 'color-mix(in srgb, #2c3f88 74%, #6f7fce)',
} as CSSProperties

export function MusicPlayground() {
  const { locale } = useLocale()
  const copy = musicCopy[locale]
  const [params, setParams] = useSearchParams()
  const requested = params.get('instrument'), found = instrumentById(requested), selected = found ?? instruments[0]
  const recipe = recipeFor(selected.name), drum = recipe.kind === 'drum'
  const player = useRef<ReturnType<typeof createOriginalInstrument> | null>(null), mounted = useRef(false)
  const [volume, setVolume] = useState(60), [muted, setMuted] = useState(false), [tab, setTab] = useState<'instruments' | 'calls'>('instruments')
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
    setTab('instruments')
    setParams({ instrument: String(item.id) }, { replace: true })
  }

  return (
    <div
      className="music-page"
      onKeyDown={event => {
        if (tab !== 'instruments' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
        const key = keyIndex(event, drum)
        if (key < 0) return
        event.preventDefault(); down(`code-${event.code}`, key)
      }}
      onKeyUp={event => up(`code-${event.code}`)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) for (const pressId of presses.keys()) if (pressId.startsWith('code-')) up(pressId) }}
    >
      <section className="scene music" style={musicSkyStyle} aria-label={copy.title}>
        <Sky />

        <div className="music__who">
          <h1 id="page-title" className="title" tabIndex={-1} lang={tab === 'instruments' ? 'en' : undefined}>
            {tab === 'instruments' ? selected.name : copy.callsTitle}
          </h1>
          <p className="music__disclaimer">
            {locale === 'vi'
              ? 'Chạm phím hoặc gõ bàn phím. Âm thanh do Sky Guide mô phỏng.'
              : 'Tap the keys or type on your keyboard. Sound is simulated by Sky Guide.'}
          </p>
          {tab === 'instruments' ? (
            <>
              <SoundPicture hashes={[selected.picture, selected.icon]} size="cards" className="music__art" />
              <div className="music__meta">
                <p>{copy.from} <span lang="en">{[selected.spirit, selected.origin].filter(Boolean).join(' · ')}</span></p>
                {selected.legacy ? <Link className="music__link" to={`/items/${selected.legacy}`}>{copy.viewItem} →</Link> : null}
              </div>
            </>
          ) : (
            <p className="music__sub">{copy.intro(instruments.length, calls.length)}</p>
          )}
        </div>

        <div className="music__stage">
          {requested && !found ? <p className="music__status" role="status">{copy.unknownLink}</p> : null}
          {tab === 'instruments' ? (
            <>
              <PlayKeys copy={copy} recipe={recipe} playing={new Set(presses.values())} onDown={down} onUp={up} />
              <p id="music-key-help" className="music__hint">
                {recipe.kind === 'tone' ? copy.holdHint : copy.tapHint}{' '}
                <span className="music-letters">{copy.keyboardHint(keyLetters(drum).join(' ').toUpperCase())}</span>
              </p>
            </>
          ) : (
            <div className="music__calls-wrap">
              <CallBoard
                copy={copy}
                sounding={sounding}
                isRunning={() => player.current?.isRunning() ?? false}
                onCall={(item, big) => { getPlayer().call(String(item.id), callFor(item.name), big).catch(failed) }}
              />
            </div>
          )}

          <div className="music-controls">
            {status === 'ready' ? null : (
              <button type="button" className="button button--glow" onClick={() => { getPlayer().activate().then(() => { if (mounted.current) setStatus('ready') }, failed) }}>
                {status === 'error' ? copy.retry : copy.enable}
              </button>
            )}
            <button type="button" className="button button--sky" onClick={() => { setMuted(!muted); player.current?.setMuted(!muted) }}>
              {muted ? copy.unmute : copy.mute}
            </button>
            <button type="button" className="button button--sky" onClick={() => player.current?.stop()}>
              {copy.stop}
            </button>
            <label className="music-volume" htmlFor="music-volume">
              <span>{copy.volume} {volume}%</span>
              <input id="music-volume" type="range" min="0" max="100" value={volume} onChange={event => { const next = Number(event.target.value); setVolume(next); player.current?.setVolume(next / 100) }} />
            </label>
            <span className="music__live" role="status">{status === 'error' ? copy.error : muted ? copy.muted : status === 'ready' ? copy.ready : copy.idle}</span>
          </div>
        </div>

        <section className="choir" aria-label={locale === 'vi' ? 'Chọn nhạc cụ' : 'Choose instrument'}>
          <div className="choir__head">
            <h2 className="panel-title">{tab === 'instruments' ? (locale === 'vi' ? 'Chọn nhạc cụ' : 'Choose an instrument') : copy.callsTitle}</h2>
            <div className="switch" role="group" aria-label={copy.title}>
              <button type="button" aria-pressed={tab === 'instruments'} onClick={() => setTab('instruments')}>
                {locale === 'vi' ? 'Nhạc cụ' : 'Instruments'}
              </button>
              <button type="button" aria-pressed={tab === 'calls'} onClick={() => setTab('calls')}>
                {locale === 'vi' ? 'Tiếng gọi' : 'Calls'}
              </button>
            </div>
          </div>

          <div className="choir__cards">
            {instruments.map(item => (
              <button
                key={item.id}
                type="button"
                className="stage-card choir__card"
                aria-pressed={tab === 'instruments' && item.id === selected.id}
                onClick={() => pick(item)}
              >
                <SoundPicture hashes={[item.picture, item.icon]} size="cards" className="choir__pic" />
                <span className="stage-card__name" lang="en">{item.name}</span>
              </button>
            ))}
          </div>
        </section>
      </section>
    </div>
  )
}
