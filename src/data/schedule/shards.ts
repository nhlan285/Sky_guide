import { MINUTE, addDays, dayOfMonth, skyDayOf, skyInstants, weekday } from './zone.ts'
import type { SkyDay } from './zone.ts'
import type { Occurrence } from './rules.ts'

// Shard eruptions follow a pattern worked out by players and maintained in
// ThatSkyApplication (K15, MIT). It is a calculation, never an official timetable.
export const SHARD_SCHEDULE_START: SkyDay = '2022-10-01'
export const SHARD_SOURCE_URL = 'https://github.com/thatskyapplication/thatskyapplication/blob/bd29139e92f96090fdbf2ad2b18c76e214b0b11f/packages/utility/source/shard-eruption.ts'

type Realm = 'Daylight Prairie' | 'Hidden Forest' | 'Valley of Triumph' | 'Golden Wasteland' | 'Vault of Knowledge'
// Red shards pay ascended candles; black shards pay pieces of light.
const areas = {
  'Butterfly Fields': ['Daylight Prairie', 200], 'Bird Nest': ['Daylight Prairie', 2.5], 'Sanctuary Islands': ['Daylight Prairie', 3.5],
  'Prairie Cave': ['Daylight Prairie', 2], 'Temple of the Prairie': ['Daylight Prairie', 200],
  'The Treehouse': ['Hidden Forest', 3.5], 'Forest Brook': ['Hidden Forest', 200], 'Boneyard': ['Hidden Forest', 200],
  'Elevated Clearing': ['Hidden Forest', 3.5], 'Sacred Pond': ['Hidden Forest', 2.5],
  'Frozen Lake': ['Valley of Triumph', 200], 'Village of Dreams': ['Valley of Triumph', 2.5], 'Hermit Valley': ['Valley of Triumph', 3.5],
  'The Outer Bailey': ['Golden Wasteland', 200], 'The Graveyard': ['Golden Wasteland', 2], 'Forgotten Ark': ['Golden Wasteland', 3.5],
  'The Battlefield': ['Golden Wasteland', 200], 'Crab Fields': ['Golden Wasteland', 2.5],
  'Starlight Desert': ['Vault of Knowledge', 200], 'Jellyfish Cove': ['Vault of Knowledge', 3.5],
} as const satisfies Record<string, readonly [Realm, number]>
export type ShardArea = keyof typeof areas

interface Group {
  quietWeekdays: readonly number[]
  areas: readonly ShardArea[]
  /** Newest version last. Times are wall-clock minutes. */
  versions: readonly { from: SkyDay; times: readonly number[]; hours: number }[]
}
const at = (...times: string[]) => times.map(time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3)))
// Red shards gained a fourth, shorter eruption on 2026-11-25.
const FOUR_ERUPTIONS: SkyDay = '2026-11-25'
const groups: readonly Group[] = [
  { quietWeekdays: [6, 7], areas: ['Butterfly Fields', 'Forest Brook', 'Frozen Lake', 'The Outer Bailey', 'Starlight Desert'],
    versions: [{ from: SHARD_SCHEDULE_START, times: at('01:50', '09:50', '17:50'), hours: 4 }] },
  { quietWeekdays: [7, 1], areas: ['Temple of the Prairie', 'Boneyard', 'Frozen Lake', 'The Battlefield', 'Starlight Desert'],
    versions: [{ from: SHARD_SCHEDULE_START, times: at('02:10', '10:10', '18:10'), hours: 4 }] },
  { quietWeekdays: [1, 2], areas: ['Prairie Cave', 'Sacred Pond', 'Village of Dreams', 'The Graveyard', 'Jellyfish Cove'],
    versions: [{ from: SHARD_SCHEDULE_START, times: at('07:40', '13:40', '19:40'), hours: 4 }, { from: FOUR_ERUPTIONS, times: at('01:40', '07:40', '13:40', '19:40'), hours: 3 }] },
  { quietWeekdays: [2, 3], areas: ['Bird Nest', 'The Treehouse', 'Village of Dreams', 'Crab Fields', 'Jellyfish Cove'],
    versions: [{ from: SHARD_SCHEDULE_START, times: at('02:20', '08:20', '14:20'), hours: 4 }, { from: FOUR_ERUPTIONS, times: at('02:20', '08:20', '14:20', '19:20'), hours: 3 }] },
  { quietWeekdays: [3, 4], areas: ['Sanctuary Islands', 'Elevated Clearing', 'Hermit Valley', 'Forgotten Ark', 'Jellyfish Cove'],
    versions: [{ from: SHARD_SCHEDULE_START, times: at('03:30', '09:30', '15:30'), hours: 4 }, { from: FOUR_ERUPTIONS, times: at('03:30', '09:30', '15:30', '19:30'), hours: 3 }] },
]
// Observed exceptions, mostly eruptions displaced by an event in the same area.
const cancelled: ReadonlySet<SkyDay> = new Set(['2024-02-15', '2024-02-25', '2025-02-15', '2025-03-29', '2026-04-11'])
const relocated: Readonly<Record<SkyDay, ShardArea>> = {
  '2022-10-07': 'Village of Dreams', '2022-10-12': 'The Outer Bailey', '2025-12-13': 'Prairie Cave', '2026-02-13': 'The Graveyard',
  '2026-02-15': 'The Treehouse', '2026-03-26': 'Boneyard', '2026-03-29': 'Sanctuary Islands', '2026-08-17': 'Forgotten Ark',
}
/** From the listed time until the shard has landed and can be cleared. */
const LANDING_DELAY = 520_800

export interface ShardDay {
  day: SkyDay
  realm: Realm
  area: ShardArea
  strong: boolean
  reward: number
  eruptions: Occurrence[]
}

/** Null when no shard falls that day. Throws before the pattern existed. */
export function shardOn(day: SkyDay): ShardDay | null {
  if (day < SHARD_SCHEDULE_START) throw new RangeError('The shard pattern starts on 2022-10-01.')
  const date = dayOfMonth(day), strong = date % 2 === 1
  const group = groups[strong ? ((date - 1) / 2) % 3 + 2 : (date / 2) % 2]
  if (cancelled.has(day) || group.quietWeekdays.includes(weekday(day))) return null
  const area = relocated[day] ?? group.areas[(date - 1) % 5]
  const { times, hours } = group.versions.filter(version => day >= version.from).at(-1)!
  return { day, realm: areas[area][0], area, strong, reward: areas[area][1],
    // A listed time inside the spring-forward gap does not erupt.
    eruptions: times.flatMap(time => skyInstants(day, time).slice(0, 1)).map(listed => ({ start: listed + LANDING_DELAY, end: listed + hours * 60 * MINUTE })) }
}

export interface ShardStatus { shard: ShardDay; eruption: Occurrence; active: boolean }

/** The eruption running now, or the next one. Quiet days are skipped. */
export function nextShard(now: number): ShardStatus {
  const today = skyDayOf(now)
  // Late eruptions cross midnight, so yesterday can still be active.
  for (let offset = -1; offset <= 10; offset++) {
    const day = addDays(today, offset)
    const shard = day < SHARD_SCHEDULE_START ? null : shardOn(day)
    const eruption = shard?.eruptions.find(({ end }) => now < end!)
    if (shard && eruption) return { shard, eruption, active: now >= eruption.start }
  }
  throw new Error('The shard pattern left more than a week without an eruption.')
}
