import { useSyncExternalStore } from 'react'

export type Screen = 'phone' | 'tablet' | 'desktop'
const wide = '(min-width: 1000px)', middle = '(min-width: 600px)'
const subscribe = (notify: () => void) => {
  const queries = [matchMedia(wide), matchMedia(middle)]
  for (const query of queries) query.addEventListener('change', notify)
  return () => { for (const query of queries) query.removeEventListener('change', notify) }
}
const read = (): Screen => matchMedia(wide).matches ? 'desktop' : matchMedia(middle).matches ? 'tablet' : 'phone'
/** The layout in use, for the few things CSS cannot decide, such as how many emblems fit on the arc. */
export const useScreen = () => useSyncExternalStore(subscribe, read, () => 'desktop' as const)
