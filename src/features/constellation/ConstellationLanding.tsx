import { useState } from 'react'
import { playUiChime, readUiSoundEnabled, writeUiSoundEnabled } from '../../shared/audio/uiChimes'
import { useLocale } from '../../shared/i18n/useLocale'
import { SoundIcon } from '../../shared/ui/Icons'
import { ConstellationScene } from './ConstellationScene'
import { SkyControls } from './SkyControls'

export function ConstellationLanding() {
  const { locale, setLocale, t } = useLocale()
  const [soundOn, setSoundOn] = useState(() => readUiSoundEnabled())
  const nextLocale = locale === 'vi' ? 'en' : 'vi'
  const soundLabel = locale === 'vi'
    ? (soundOn ? 'Tắt âm chuông giao diện' : 'Bật âm chuông Sky nhẹ')
    : (soundOn ? 'Mute UI chimes' : 'Enable subtle Sky chimes')

  function toggleSound() {
    const next = !soundOn
    setSoundOn(next)
    writeUiSoundEnabled(next)
    if (next) playUiChime('star', true)
  }

  return <div className="constellation-landing">
    <div className="landing-toolbar">
      <button
        type="button"
        className="round round--sound"
        aria-pressed={soundOn}
        title={soundLabel}
        aria-label={soundLabel}
        onClick={toggleSound}
      >
        <SoundIcon on={soundOn} />
      </button>
      <SkyControls iconOnly />
      <button type="button" className="round" lang={locale} aria-label={`${t('sky.language')}: ${t(`lang.${locale}`)}`} onClick={() => setLocale(nextLocale)}>
        {locale.toUpperCase()}
      </button>
    </div>
    <ConstellationScene />
    <p className="landing-disclosure">{t('landing.note')}</p>
  </div>
}
