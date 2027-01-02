import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { Hub } from '../features/hub/Hub'
import { SectionCard } from '../shared/ui/primitives'
import { RouteLoadBoundary } from '../shared/ui/RouteLoadBoundary'
import { CalendarIcon, ExploreIcon, ItemsIcon, SearchIcon, SeasonsIcon, SoundIcon, WardrobeIcon } from '../shared/ui/Icons'
import { playUiChime, readUiSoundEnabled, writeUiSoundEnabled } from '../shared/audio/uiChimes'
import { SHOW_MEDIA, SHOW_MUSIC, SHOW_WARDROBE } from '../shared/config/experimental'
import { Sky } from './scenery/Sky'
import { ConstellationLanding } from '../features/constellation/ConstellationLanding'
import { SkyAtmosphere } from '../features/constellation/SkyAtmosphere'
import { SkyControls } from '../features/constellation/SkyControls'
import { ThemeProvider, useTheme } from '../features/constellation/useTheme.tsx'
import { LocaleProvider, useLocale } from '../shared/i18n/useLocale'
import { SourceCredits } from '../features/items/SourceCredits.tsx'

const SeasonStage = lazy(() => import('../features/stage/SeasonStage').then(module => ({ default: module.SeasonStage })))
const ItemBrowser = lazy(() => import('../features/stage/ItemBrowser').then(module => ({ default: module.ItemBrowser })))
const Closet = lazy(() => import('../features/closet/Closet').then(module => ({ default: module.Closet })))
const WardrobeEditor = lazy(() => import('../features/wardrobe/WardrobeEditor').then(module => ({ default: module.WardrobeEditor })))
const Items = lazy(() => import('../features/items/Items').then(module => ({ default: module.Items })))
const Spirits = lazy(() => import('../features/spirits/Spirits').then(module => ({ default: module.Spirits })))
const SpiritPage = lazy(() => import('../features/spirits/SpiritPage').then(module => ({ default: module.SpiritPage })))
const TravelingSpirits = lazy(() => import('../features/spirits/TravelingSpirits').then(module => ({ default: module.TravelingSpirits })))
const Archive = lazy(() => import('../features/archive/Archive').then(module => ({ default: module.Archive })))
const Intel = lazy(() => import('../features/intel/Intel').then(module => ({ default: module.Intel })))
const MusicPlayground = lazy(() => import('../features/music/MusicPlayground').then(module => ({ default: module.MusicPlayground })))
const MediaSamples = lazy(() => import('../features/media/MediaSamples').then(module => ({ default: module.MediaSamples })))
const Events = lazy(() => import('../features/events/Events').then(module => ({ default: module.Events })))
const News = lazy(() => import('../features/news/News').then(module => ({ default: module.News })))
const QuickSearch = lazy(() => import('../features/search/QuickSearch').then(module => ({ default: module.QuickSearch })))
const MemoizedSkyAtmosphere = memo(SkyAtmosphere)

function focusLookup() {
  document.getElementById('item-query')?.focus()
}

export const moreLinks = ([
  ['/traveling-spirits', 'hub.ts'],
  ['/news', 'hub.news'],
  ['/archive', 'nav.archive'],
  ['/spirits', 'nav.spirits'],
  ...(SHOW_MUSIC ? [['/music', 'nav.music'] as const] : []),
  ...(SHOW_MEDIA ? [['/media', 'nav.media'] as const] : []),
  ['/leaks', 'nav.leaks'],
  ['/about', 'nav.about'],
] as const)

function Header({ onOpenSearch }: { onOpenSearch: () => void }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(() => readUiSoundEnabled())
  const moreButton = useRef<HTMLButtonElement>(null), more = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const { locale, setLocale, t } = useLocale()
  useEffect(() => {
    if (!moreOpen) return
    const close = (event: PointerEvent) => { if (!more.current?.contains(event.target as Node)) setMoreOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [moreOpen])

  function closeMenu() {
    if (moreOpen) {
      setMoreOpen(false)
      moreButton.current?.focus()
    }
  }

  function toggleSound() {
    const next = !soundOn
    setSoundOn(next)
    writeUiSoundEnabled(next)
    if (next) playUiChime('star', true)
  }

  const nextLocale = locale === 'vi' ? 'en' : 'vi'

  return (
    <header className="top" onKeyDown={event => { if (event.key === 'Escape') closeMenu() }}>
      <Link to="/" className="brand" onClick={() => setMoreOpen(false)} aria-label={t('landing.title')}>
        <img src="/favicon-mark.svg" alt="" />Sky Guide
      </Link>
      <nav aria-label={t('a11y.mainNav')}>
        <NavLink to="/hub" onClick={() => setMoreOpen(false)}>{t('nav.hub')}</NavLink>
        <NavLink to="/seasons" onClick={() => setMoreOpen(false)}>{t('nav.seasons')}</NavLink>
        <NavLink to="/events" onClick={() => setMoreOpen(false)}>{t('nav.events')}</NavLink>
        <NavLink to="/items" onClick={() => setMoreOpen(false)}>{t('nav.itemLookup')}</NavLink>
        {SHOW_WARDROBE ? <NavLink to="/wardrobe" onClick={() => setMoreOpen(false)}>{t('nav.wardrobe')}</NavLink> : null}
        <div ref={more} className={`top__more${moreOpen ? ' top__more--open' : ''}`} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMoreOpen(false) }}>
          <button ref={moreButton} type="button" className={`top__more-toggle${moreLinks.some(([to]) => pathname === to || pathname.startsWith(`${to}/`)) ? ' is-current' : ''}`} aria-expanded={moreOpen} aria-controls="more-nav" onClick={() => setMoreOpen(!moreOpen)}>{t('nav.more')}</button>
          <div id="more-nav" className="top__more-menu">{moreLinks.map(([to, key]) => <NavLink key={to} to={to} onClick={() => setMoreOpen(false)}>{t(key)}</NavLink>)}</div>
        </div>
      </nav>
      <div className="top__side">
        <button type="button" className="find" aria-label={t('nav.searchPlaceholder')} onClick={onOpenSearch}>
          <SearchIcon />
          <span>{t('nav.searchPlaceholder')}</span>
        </button>
        <button
          type="button"
          className="round round--sound"
          aria-pressed={soundOn}
          title={locale === 'vi' ? (soundOn ? 'Tắt âm chuông giao diện' : 'Bật âm chuông Sky nhẹ') : (soundOn ? 'Mute UI chimes' : 'Enable subtle Sky chimes')}
          aria-label={locale === 'vi' ? (soundOn ? 'Tắt âm chuông giao diện' : 'Bật âm chuông Sky nhẹ') : (soundOn ? 'Mute UI chimes' : 'Enable subtle Sky chimes')}
          onClick={toggleSound}
        >
          <SoundIcon on={soundOn} />
        </button>
        <SkyControls iconOnly />
        <button type="button" className="round" lang={locale} aria-label={`${t('sky.language')}: ${t(`lang.${locale}`)}`} onClick={() => setLocale(nextLocale)}>
          {locale.toUpperCase()}
        </button>
      </div>
    </header>
  )
}

function BottomTabs() {
  const { t } = useLocale()
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) setKeyboardOpen(true)
    }
    const onFocusOut = () => setKeyboardOpen(false)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])
  return (
    <nav className={`tabs${keyboardOpen ? ' tabs--hidden' : ''}`} aria-label={t('a11y.mainNav')}>
      <NavLink to="/hub"><ExploreIcon />{t('nav.hub')}</NavLink>
      <NavLink to="/seasons"><SeasonsIcon />{t('nav.seasons')}</NavLink>
      <NavLink to="/items"><ItemsIcon />{t('nav.itemLookup')}</NavLink>
      {SHOW_WARDROBE ? <NavLink to="/wardrobe"><WardrobeIcon />{t('nav.wardrobe')}</NavLink> : null}
      <NavLink to="/events"><CalendarIcon />{t('nav.eventsShort')}</NavLink>
    </nav>
  )
}

function About() {
  const { t, locale } = useLocale()
  return (
    <div className="about-page">
      <section className="scene scene--melts read-head">
        <Sky />
        <div className="intro">
          <Link className="text-link" to="/hub">← {t('nav.hub')}</Link>
          <h1 id="page-title" className="title" tabIndex={-1}>{t('about.title')}</h1>
          <p>{t('about.description')}</p>
        </div>
      </section>
      <div className="ground reading reading--wide">
        <SectionCard id="about-data" title={t('about.data')}>
          <p>{t('about.data.text')}</p>
          <Link className="button button--glow" to="/items">{t('nav.itemLookup')}</Link>
          <SourceCredits />
        </SectionCard>
        <div className="card-columns">
          <SectionCard id="about-rights" title={t('about.rights')}>
            <p>{t('about.rights.text')}</p>
            <p>{t('about.rights.pending')}</p>
          </SectionCard>
          <SectionCard id="about-device" title={t('about.device')}>
            <p>{t('about.device.text')}</p>
            <p>{t('about.device.note')}</p>
          </SectionCard>
          <SectionCard id="about-analytics" title={locale === 'vi' ? 'Thống kê truy cập' : 'Visit statistics'}>
            <p>{locale === 'vi' ? 'Sky Guide dùng Vercel Web Analytics để xem số lượt truy cập các trang công khai. Nội dung outfit, tên outfit đã lưu và dữ liệu trong liên kết chia sẻ không được gửi vào thống kê.' : 'Sky Guide uses Vercel Web Analytics to count visits to public pages. Outfit contents, saved outfit names and share-link data are excluded from analytics.'}</p>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  const { t } = useLocale()
  return (
    <div className="not-found-page">
      <section className="scene scene--melts read-head">
        <Sky />
        <div className="intro">
          <h1 id="page-title" className="title" tabIndex={-1}>{t('notFound.title')}</h1>
          <p>{t('notFound.text')}</p>
        </div>
      </section>
      <div className="ground reading reading--wide">
        <div className="empty">
          <Link className="button button--glow" to="/hub">{t('nav.hub')}</Link>
        </div>
      </div>
    </div>
  )
}

function Footer() {
  const { t } = useLocale()
  return (
    <footer className="site-footer">
      <div>
        <p className="footer-brand">Sky Guide</p>
        <p>{t('footer.description')}</p>
      </div>
      <nav className="site-footer__links" aria-label={t('footer.nav')}>
        {moreLinks.map(([to, key]) => <Link key={to} to={to}>{t(key)}</Link>)}
        <Link to="/about#about-data">{t('about.data')}</Link>
        <Link to="/about#about-rights">{t('about.rights')}</Link>
        <Link to="/about#about-device">{t('about.device')}</Link>
      </nav>
    </footer>
  )
}

function SceneSkeleton({ label }: { label: string }) {
  return (
    <div className="scene-skeleton" role="status" aria-label={label}>
      <section className="scene scene--melts scene-skeleton__head">
        <Sky drift={false} towers={false} mist={false} />
        <div className="scene-skeleton__bars">
          <div className="scene-skeleton__bar scene-skeleton__bar--title" />
          <div className="scene-skeleton__bar" />
          <div className="scene-skeleton__bar scene-skeleton__bar--short" />
        </div>
      </section>
      <div className="scene-skeleton__grid" aria-hidden="true">
        <div className="scene-skeleton__tile" />
        <div className="scene-skeleton__tile" />
        <div className="scene-skeleton__tile" />
        <div className="scene-skeleton__tile" />
      </div>
    </div>
  )
}

/** The season stage fills the window and keeps its own title, place and focus while seasons change. */
const isSeasons = (pathname: string) => pathname === '/seasons' || pathname.startsWith('/seasons/')
const isSceneRoute = (pathname: string) =>
  isSeasons(pathname) ||
  pathname === '/hub' ||
  pathname === '/items' ||
  pathname.startsWith('/items/') ||
  pathname === '/wardrobe' ||
  pathname === '/spirits' ||
  pathname.startsWith('/spirits/') ||
  pathname === '/events' ||
  pathname === '/music' ||
  pathname === '/news' ||
  pathname === '/archive' ||
  pathname === '/leaks' ||
  pathname === '/media' ||
  pathname === '/traveling-spirits' ||
  pathname === '/about' ||
  (!pathname.startsWith('/wardrobe/') && pathname !== '/')

function AppContent() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const [searchOpen, setSearchOpen] = useState(false)
  // An empty hash here makes a first load with one count as a move to it.
  const previousLocation = useRef({ pathname, hash: '' })
  const { t, locale } = useLocale()
  const { visual } = useTheme()
  const isLanding = pathname === '/', isStage = isSeasons(pathname), hasScene = isSceneRoute(pathname)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(open => !open)
        return
      }
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const active = document.activeElement as HTMLElement | null
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) return
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    // An item page sets its own title once the item is known.
    if (!/^\/((items|spirits)\/|seasons)/.test(pathname)) document.title = pathname === '/' ? t('landing.title') : `${pathname === '/hub' ? t('nav.hub') : pathname === '/items' ? t('nav.itemLookup') : pathname.startsWith('/wardrobe') ? t('nav.wardrobe') : pathname === '/news' ? t('hub.news') : pathname === '/events' ? t('nav.events') : pathname === '/archive' ? t('nav.archive') : pathname === '/leaks' ? t('nav.leaks') : pathname === '/media' ? t('nav.media') : pathname === '/music' ? t('nav.music') : pathname === '/spirits' ? t('nav.spirits') : pathname === '/traveling-spirits' ? t('hub.ts') : pathname === '/about' ? t('nav.about') : t('notFound.title')} | Sky Guide`
    const changed = previousLocation.current.pathname !== pathname || previousLocation.current.hash !== hash, sameStage = isSeasons(pathname) && isSeasons(previousLocation.current.pathname)
    previousLocation.current = { pathname, hash }
    // Going back to the item list restores its own scroll position and focus.
    if (!changed || sameStage || (navigationType === 'POP' && pathname === '/items')) return
    const target = hash ? document.getElementById(hash.slice(1)) : document.getElementById('page-title')
    if (hash) target?.scrollIntoView({ block: 'start' })
    else window.scrollTo({ top: 0 })
    if (hash === '#item-lookup' && pathname === '/hub') focusLookup()
    else target?.focus({ preventScroll: true })
  }, [pathname, hash, navigationType, t])

  return (
    <div className={`app-shell ${isLanding ? 'app-shell--landing' : isStage ? 'app-shell--hub app-shell--stage app-shell--scene' : hasScene ? 'app-shell--hub app-shell--scene' : 'app-shell--hub'} ${visual.daylightWeight > 0.6 ? 'sky-ui--light' : 'sky-ui--dark'}${visual.sunsetWeight > 0.4 ? ' sky-ui--sunset' : ''}`}>
      <MemoizedSkyAtmosphere landing={isLanding} />
      <a className="skip-link" href="#main-content">{t('a11y.skipNav')}</a>
      {isLanding ? null : <Header onOpenSearch={() => setSearchOpen(true)} />}
      <main id="main-content" className={isLanding ? 'landing-main' : isStage ? 'stage-main' : hasScene ? 'scene-main' : 'page-width'} tabIndex={-1}>
        <RouteLoadBoundary key={isStage ? '/seasons' : pathname} vi={locale === 'vi'}><Routes>
          <Route path="/" element={<ConstellationLanding />} />
          <Route path="/hub" element={<Hub />} />
          <Route path="/seasons/:origin?" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><SeasonStage /></Suspense>} />
          <Route path="/items" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><ItemBrowser /></Suspense>} />
          <Route path="/items/:id" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Items /></Suspense>} />
          <Route path="/wardrobe" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Closet /></Suspense>} />
          <Route path="/wardrobe/classic" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><WardrobeEditor /></Suspense>} />
          <Route path="/spirits" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Spirits /></Suspense>} />
          <Route path="/spirits/:id" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><SpiritPage /></Suspense>} />
          <Route path="/traveling-spirits" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><TravelingSpirits /></Suspense>} />
          <Route path="/music" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><MusicPlayground /></Suspense>} />
          <Route path="/media" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><MediaSamples /></Suspense>} />
          <Route path="/events" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Events /></Suspense>} />
          <Route path="/archive" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Archive /></Suspense>} />
          <Route path="/leaks" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><Intel /></Suspense>} />
          <Route path="/news" element={<Suspense fallback={<SceneSkeleton label={t('state.loading')} />}><News /></Suspense>} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Routes></RouteLoadBoundary>
      </main>
      {isLanding ? null : <Footer />}
      {isLanding ? null : <BottomTabs />}
      {searchOpen ? <Suspense fallback={null}><QuickSearch onClose={() => setSearchOpen(false)} /></Suspense> : null}
    </div>
  )
}

export function App() {
  return <LocaleProvider><ThemeProvider><AppContent /></ThemeProvider></LocaleProvider>
}
