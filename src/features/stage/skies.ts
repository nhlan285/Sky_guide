import type { LiveOrigin } from '../../data/live/catalog.ts'

/** Top of the sky, middle, horizon, glow, and the ground at the spirits' feet. */
export type Sky = readonly [top: string, middle: string, low: string, glow: string, ground: string]
const skies = {
  dusk: ['#14183a', '#4a3d6e', '#b9747c', '#f2c79c', '#7d5468'],
  dawn: ['#1d2a4d', '#57648f', '#c99a9b', '#f6dcae', '#80687a'],
  ocean: ['#071a33', '#14466a', '#3f93a0', '#b9e4d2', '#2b5f6d'],
  forest: ['#0c1f2b', '#21504f', '#6d9a78', '#dfe0a6', '#3d6253'],
  ember: ['#1f1226', '#6a2b3f', '#cb6544', '#f8c27a', '#74404a'],
  aurora: ['#0a1236', '#2c3f88', '#6f7fce', '#c7e3ee', '#4b558f'],
  rose: ['#241a3c', '#7a4a7e', '#dc93a8', '#fbdcd0', '#87607f'],
  storm: ['#0e1522', '#303f55', '#6f8194', '#cdd6d3', '#465565'],
  gold: ['#1b1f3f', '#5b5069', '#c99a5d', '#fbe3a4', '#81694f'],
} satisfies Record<string, Sky>

/** Seasons whose own colours are well known; a new one takes the sky its name falls on. */
const own: Record<string, keyof typeof skies> = {
  'season-pearl': 'ocean', 'season-dear-van-gogh': 'aurora', 'season-carnival': 'rose', 'season-lightmending': 'gold', 'season-migration': 'dawn', 'season-two-embers-part-1': 'ember', 'season-blue-bird': 'aurora',
  'season-radiance': 'gold', 'season-moomin': 'forest', 'season-duets': 'dusk', 'season-nesting': 'dawn', 'season-nine-colored-deer': 'ember', 'season-revival': 'dusk', 'season-moments': 'dawn', 'season-passage': 'forest',
  'season-remembrance': 'storm', 'season-aurora': 'aurora', 'season-shattering': 'storm', 'season-performance': 'rose', 'season-abyss': 'ocean', 'season-flight': 'dawn', 'season-the-little-prince': 'gold', 'season-assembly': 'forest',
  'season-dreams': 'aurora', 'season-prophecy': 'ember', 'season-sanctuary': 'ocean', 'season-enchantment': 'dusk', 'season-rhythm': 'rose', 'season-belonging': 'gold', 'season-lightseekers': 'dawn', 'season-gratitude': 'dusk',
  'realm-dawn': 'dawn', 'realm-prairie': 'forest', 'realm-forest': 'storm', 'realm-valley': 'rose', 'realm-wasteland': 'ember', 'realm-vault': 'aurora',
}
const names = Object.keys(skies) as (keyof typeof skies)[]
export function skyOf({ id }: Pick<LiveOrigin, 'id'>): Sky {
  return skies[own[id] ?? names[[...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7) % names.length]]
}

/** CSS variables for a season's sky and its derived cloud colours. */
export function skyVars(origin: Pick<LiveOrigin, 'id'>): Record<string, string> {
  const [top, middle, low, glow, ground] = skyOf(origin)
  return {
    '--sky-top': top,
    '--sky-middle': middle,
    '--sky-low': low,
    '--sky-glow': glow,
    '--sky-ground': ground,
    '--cloud-light': `color-mix(in srgb, ${glow} 72%, #fff)`,
    '--cloud-shade': `color-mix(in srgb, ${middle} 74%, ${low})`,
  }
}

/** Places emblems on the arc: `step` counts from the middle, `reach` is how many stand on each side. Percent across, 0 to 1 down. */
export function onArc(step: number, reach: number): { x: number; y: number } {
  const angle = step / (reach + .25) * 1.32
  return { x: 50 + 47 * Math.sin(angle), y: 1 - Math.cos(angle) }
}
