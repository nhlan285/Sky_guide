import { registerHooks } from 'node:module'

// The daily update adds dates to the archive. A test about one fixed day reads the pinned
// release alone, so new data never changes what it expects.
const target = '/src/data/archive/live.ts'
const source = 'export const isLive = () => false\nexport const withLiveDates = pinned => pinned\n'

/** For tests that import the data modules themselves. Call it first, then import them with `await import()`. */
export const usePinnedDates = () => registerHooks({
  load: (url, context, next) => url.endsWith(target) ? { format: 'module', source, shortCircuit: true } : next(url, context),
})
/** For tests that render pages through Vite. */
export const pinnedDates = { name: 'pinned-dates', enforce: 'pre', load: id => id.replaceAll('\\', '/').endsWith(target) ? source : null }
