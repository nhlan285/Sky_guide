export const features = ['items', 'seasons', 'ts', 'news', 'music', 'wardrobe'] as const
export type FeatureId = typeof features[number]
export const destinations: Record<FeatureId, string> = {
  items: '/items', seasons: '/events', ts: '/seasons',
  news: '/news', music: '/music', wardrobe: '/wardrobe',
}

export interface LocalStar { id: string; x: number; y: number; radius: number }
export interface Cluster {
  id: FeatureId
  stars: readonly LocalStar[]
  edges: readonly (readonly [string, string])[]
  dust: readonly (readonly [number, number])[]
}

// Six Sky-inspired realm constellations ordered to match `features`.
export const clusters: readonly Cluster[] = [
  // Món đồ (/items) — Daylight Prairie winged arc
  { id: 'items', stars: [
    { id: 'a', x: 16, y: 64, radius: 2.7 }, { id: 'b', x: 35, y: 32, radius: 1.7 },
    { id: 'c', x: 58, y: 46, radius: 1.6 }, { id: 'd', x: 84, y: 20, radius: 1.8 },
    { id: 'e', x: 70, y: 78, radius: 1.5 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[24, 42], [49, 72], [86, 48]] },
  // Lịch Sky (/events) — Valley of Triumph twin-peak horizon
  { id: 'seasons', stars: [
    { id: 'a', x: 14, y: 32, radius: 2.7 }, { id: 'b', x: 36, y: 60, radius: 1.6 },
    { id: 'c', x: 52, y: 22, radius: 1.8 }, { id: 'd', x: 74, y: 52, radius: 1.6 },
    { id: 'e', x: 88, y: 72, radius: 1.5 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[26, 22], [64, 34], [48, 78]] },
  // Mùa (/seasons) — Isle of Dawn crescent arc
  { id: 'ts', stars: [
    { id: 'a', x: 50, y: 14, radius: 2.7 }, { id: 'b', x: 22, y: 44, radius: 1.6 },
    { id: 'c', x: 40, y: 66, radius: 1.7 }, { id: 'd', x: 72, y: 58, radius: 1.8 },
    { id: 'e', x: 86, y: 28, radius: 1.5 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[34, 24], [58, 78], [78, 42]] },
  // Tin chính thức (/news) — Hidden Forest descending cascade
  { id: 'news', stars: [
    { id: 'a', x: 14, y: 56, radius: 2.7 }, { id: 'b', x: 36, y: 72, radius: 1.6 },
    { id: 'c', x: 58, y: 36, radius: 1.8 }, { id: 'd', x: 88, y: 42, radius: 1.5 },
    { id: 'e', x: 74, y: 14, radius: 1.6 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[24, 32], [50, 68], [84, 64]] },
  // Chơi nhạc (/music) — Golden Wasteland lyrical wave
  { id: 'music', stars: [
    { id: 'a', x: 14, y: 72, radius: 2.7 }, { id: 'b', x: 32, y: 28, radius: 1.7 },
    { id: 'c', x: 48, y: 62, radius: 1.5 }, { id: 'd', x: 68, y: 20, radius: 1.8 },
    { id: 'e', x: 86, y: 56, radius: 1.6 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[22, 46], [58, 76], [82, 28]] },
  // Tủ đồ (/wardrobe) — Vault of Knowledge lantern chalice
  { id: 'wardrobe', stars: [
    { id: 'a', x: 50, y: 14, radius: 2.8 }, { id: 'b', x: 24, y: 36, radius: 1.6 },
    { id: 'c', x: 30, y: 78, radius: 1.6 }, { id: 'd', x: 72, y: 80, radius: 1.7 },
    { id: 'e', x: 78, y: 38, radius: 1.5 },
  ], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e']], dust: [[36, 52], [62, 54], [50, 88]] },
]

type Point = readonly [number, number]
export type CompositionName = 'wide' | 'desktop' | 'tablet' | 'portrait' | 'landscape' | 'compact'
interface Preset { title: Point; clusters: Record<FeatureId, Point> }
// Positions are group centers in normalized scene space, matching the 2027 celestial arch.
export const compositions: Record<CompositionName, Preset> = {
  wide: { title: [.5, .51], clusters: { ts: [.14, .26], items: [.31, .16], wardrobe: [.69, .16], seasons: [.86, .26], news: [.1, .53], music: [.9, .53] } },
  desktop: { title: [.5, .51], clusters: { ts: [.14, .26], items: [.31, .16], wardrobe: [.69, .16], seasons: [.86, .26], news: [.1, .53], music: [.9, .53] } },
  tablet: { title: [.5, .52], clusters: { ts: [.15, .24], items: [.35, .15], wardrobe: [.65, .15], seasons: [.85, .24], news: [.12, .52], music: [.88, .52] } },
  portrait: { title: [.5, .64], clusters: { ts: [.2, .15], items: [.5, .12], wardrobe: [.8, .15], seasons: [.2, .33], music: [.5, .3], news: [.8, .33] } },
  landscape: { title: [.5, .17], clusters: { ts: [.1, .54], items: [.26, .74], wardrobe: [.42, .56], seasons: [.58, .74], music: [.74, .54], news: [.9, .74] } },
  compact: { title: [.5, .14], clusters: { ts: [.17, .44], items: [.5, .48], wardrobe: [.83, .42], seasons: [.17, .8], music: [.5, .84], news: [.83, .78] } },
}

export function compositionForViewport(width: number, height: number) {
  const name: CompositionName = width < 640
    ? height < 360 ? 'compact' : 'portrait'
    : height < 480 || width / height > 2.2 ? 'landscape'
      : width < 1100 ? 'tablet' : width < 1600 ? 'desktop' : 'wide'
  const preset = compositions[name]
  const inline = name === 'compact'
  const clusterWidth = Math.min(name === 'portrait' ? 104 : inline ? 98 : 164,
    width * (name === 'portrait' ? .29 : inline ? .29 : name === 'landscape' ? .15 : .18))
  const clusterHeight = Math.max(44, Math.min(inline ? 58 : 138,
    height * (name === 'portrait' ? .14 : inline ? .26 : name === 'landscape' ? .36 : .2)))
  const titleWidth = name === 'portrait' ? width * .9 : inline ? width * .96 : name === 'landscape' ? width * .64 : width * .42
  const titleHeight = inline || name === 'landscape' ? 52 : name === 'portrait' ? Math.min(180, height * .28) : Math.min(220, height * .3)
  const positions = { ...preset.clusters }
  for (const id of features) positions[id] = [preset.clusters[id][0] * width, preset.clusters[id][1] * height]
  return {
    name, inline, clusterWidth, clusterHeight, titleWidth, titleHeight,
    title: [preset.title[0] * width, preset.title[1] * height] as Point,
    clusters: positions,
  }
}
