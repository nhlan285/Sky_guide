import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { Hub } from '../features/hub/Hub'
import { SectionCard } from '../shared/ui/primitives'
import { RouteLoadBoundary } from '../shared/ui/RouteLoadBoundary'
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
const MemoizedSkyAtmosphere = memo(SkyAtmosphere)

function focusLookup() {
  document.getElementById('item-query')?.focus()
}

const moreLinks = [
  ['/traveling-spirits', 'hub.ts'], ['/news', 'hub.news'], ['/archive', 'nav.archive'], ['/spirits', 'nav.spirits'],
  ['/music', 'nav.music'], ['/media', 'nav.media'], ['/leaks', 'nav.leaks'], ['/about', 'nav.about'],
] as const

function LanguageSwitch() {
  const { locale, setLocale, t } = useLocale()
  return <div className="language-switch" role="group" aria-label={t('sky.language')}>
    {(['vi', 'en'] as const).map(next => <button key={next} type="button" lang={next} aria-pressed={locale === next} aria-label={`${next.toUpperCase()}, ${t(`lang.${next}`)}`} onClick={() => setLocale(next)}>{next.toUpperCase()}</button>)}
  </div>
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false), [moreOpen, setMoreOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null), moreButton = useRef<HTMLButtonElement>(null), more = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const { t } = useLocale()
  useEffect(() => {
    if (!moreOpen) return
    const close = (event: PointerEvent) => { if (!more.current?.contains(event.target as Node)) setMoreOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [moreOpen])

  function closeMenu() {
    setMenuOpen(false)
    setMoreOpen(false)
    if (menuOpen) menuButton.current?.focus()
    if (moreOpen) moreButton.current?.focus()
  }

  return (
    <header className="site-header" onKeyDown={event => {
      if (event.key === 'Escape') closeMenu()
    }}>
      <div className="site-header__inner page-width">
        <Link to="/" className="wordmark" onClick={closeMenu} aria-label={t('landing.title')}>Sky <span>Guide</span></Link>
        <div className="header-controls">
          <SkyControls />
          <LanguageSwitch />
          <button ref={menuButton} type="button" className="button button--quiet menu-toggle" aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => {
            setMenuOpen(!menuOpen)
            if (menuOpen) menuButton.current?.focus()
          }}>{t(menuOpen ? 'nav.close' : 'nav.menu')}</button>
        </div>
        <nav id="main-nav" className={`main-nav${menuOpen ? ' main-nav--open' : ''}`} aria-label={t('a11y.mainNav')}>
          <LanguageSwitch />
          <NavLink to="/" end onClick={closeMenu}>{t('nav.home')}</NavLink>
          <NavLink to="/hub" onClick={closeMenu}>{t('nav.hub')}</NavLink>
          <NavLink to="/seasons" onClick={closeMenu}>{t('nav.seasons')}</NavLink>
          <NavLink to="/events" onClick={closeMenu}>{t('nav.events')}</NavLink>
          <NavLink to="/items" onClick={closeMenu}>{t('nav.itemLookup')}</NavLink>
          <NavLink to="/wardrobe" onClick={closeMenu}>{t('nav.wardrobe')}</NavLink>
          <div ref={more} className={`nav-more${moreOpen ? ' nav-more--open' : ''}`} onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMoreOpen(false) }}>
            <button ref={moreButton} type="button" className={`nav-more__toggle${moreLinks.some(([to]) => to === pathname) ? ' is-current' : ''}`} aria-expanded={moreOpen} aria-controls="more-nav" onClick={() => setMoreOpen(!moreOpen)}>{t('nav.more')} <span aria-hidden="true">⌄</span></button>
            <div id="more-nav" className="nav-more__links">{moreLinks.map(([to, key]) => <NavLink key={to} to={to} onClick={closeMenu}>{t(key)}</NavLink>)}</div>
          </div>
        </nav>
      </div>
    </header>
  )
}

function About() {
  const { t, locale } = useLocale()
  return (
    <div className="information-page">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>{t('about.title')}</h1>
        <p>{t('about.description')}</p>
      </div>
      <SectionCard id="about-data" title={t('about.data')}>
        <p>{t('about.data.text')}</p>
        <Link className="button" to="/items">{t('nav.itemLookup')}</Link>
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
      <Link className="text-link" to="/hub">{t('nav.hub')}</Link>
    </div>
  )
}

function NotFound() {
  const { t } = useLocale()
  return (
    <div className="information-page">
      <div className="page-intro">
        <h1 id="page-title" tabIndex={-1}>{t('notFound.title')}</h1>
        <p>{t('notFound.text')}</p>
      </div>
      <Link className="button" to="/">{t('nav.home')}</Link>
    </div>
  )
}

function Footer() {
  const { t } = useLocale()
  return (
    <footer className="site-footer page-width">
      <div><p className="footer-brand">Sky Guide</p><p>{t('footer.description')}</p></div>
      <nav aria-label={t('footer.nav')}>
        <Link to="/about#about-data">{t('about.data')}</Link>
        <Link to="/about#about-rights">{t('about.rights')}</Link>
        <Link to="/about#about-device">{t('about.device')}</Link>
      </nav>
    </footer>
  )
}

/** The season stage fills the window and keeps its own title, place and focus while seasons change. */
const isSeasons = (pathname: string) => pathname === '/seasons' || pathname.startsWith('/seasons/')

function AppContent() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  // An empty hash here makes a first load with one count as a move to it.
  const previousLocation = useRef({ pathname, hash: '' })
  const { t, locale } = useLocale()
  const { visual } = useTheme()
  const isLanding = pathname === '/', isStage = isSeasons(pathname)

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
    <div className={`app-shell ${isLanding ? 'app-shell--landing' : isStage ? 'app-shell--hub app-shell--stage' : 'app-shell--hub'} ${visual.daylightWeight > 0.6 ? 'sky-ui--light' : 'sky-ui--dark'}${visual.sunsetWeight > 0.4 ? ' sky-ui--sunset' : ''}`}>
      <MemoizedSkyAtmosphere landing={isLanding} />
      <a className="skip-link" href="#main-content">{t('a11y.skipNav')}</a>
      {isLanding ? null : <Header />}
      <main id="main-content" className={isLanding ? 'landing-main' : isStage ? 'stage-main' : 'page-width'} tabIndex={-1}>
        <RouteLoadBoundary key={isStage ? '/seasons' : pathname} vi={locale === 'vi'}><Routes>
          <Route path="/" element={<ConstellationLanding />} />
          <Route path="/hub" element={<Hub />} />
          <Route path="/seasons/:origin?" element={<Suspense fallback={<p className="stage-missing page-width" role="status">{t('state.loading')}</p>}><SeasonStage /></Suspense>} />
          <Route path="/items" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><ItemBrowser /></Suspense>} />
          <Route path="/items/:id" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Items /></Suspense>} />
          <Route path="/wardrobe" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Closet /></Suspense>} />
          <Route path="/wardrobe/classic" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><WardrobeEditor /></Suspense>} />
          <Route path="/spirits" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Spirits /></Suspense>} />
          <Route path="/spirits/:id" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><SpiritPage /></Suspense>} />
          <Route path="/traveling-spirits" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><TravelingSpirits /></Suspense>} />
          <Route path="/music" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><MusicPlayground /></Suspense>} />
          <Route path="/media" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><MediaSamples /></Suspense>} />
          <Route path="/events" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Events /></Suspense>} />
          <Route path="/archive" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Archive /></Suspense>} />
          <Route path="/leaks" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><Intel /></Suspense>} />
          <Route path="/news" element={<Suspense fallback={<p role="status">{t('state.loading')}</p>}><News /></Suspense>} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Routes></RouteLoadBoundary>
      </main>
      {isLanding ? null : <Footer />}
    </div>
  )
}

export function App() {
  return <LocaleProvider><ThemeProvider><AppContent /></ThemeProvider></LocaleProvider>
}
