import { useLocale } from '../../shared/i18n/useLocale'
import { ConstellationScene } from './ConstellationScene'
import { SkyControls } from './SkyControls'

export function ConstellationLanding() {
  const { locale, setLocale, t } = useLocale()
  const nextLocale = locale === 'vi' ? 'en' : 'vi'
  return <div className="constellation-landing">
    <div className="landing-toolbar">
      <SkyControls iconOnly />
      <button type="button" className="round" lang={locale} aria-label={`${t('sky.language')}: ${t(`lang.${locale}`)}`} onClick={() => setLocale(nextLocale)}>
        {locale.toUpperCase()}
      </button>
    </div>
    <ConstellationScene />
    <p className="landing-disclosure">{t('landing.note')}</p>
  </div>
}
