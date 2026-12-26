import type { Locale } from '../../shared/i18n/translations'
import type { OfficialKind } from '../../data/events/officialEditions'
import type { TimelineEntry } from '../../data/schedule/timeline'
import type { ShardDay } from '../../data/schedule/shards'
import { spiritById } from '../../data/archive/archive'

export const text = (locale: Locale, vi: string, en: string) => locale === 'vi' ? vi : en
export type Pair = readonly [vi: string, en: string]
export const choose = (locale: Locale, pair: Pair) => pair[locale === 'vi' ? 0 : 1]

export const activityCopy: Record<string, { name: Pair; note: Pair }> = {
  'daily-reset': { name: ['Đổi ngày trong Sky', 'Daily reset'], note: ['Nhiệm vụ và nến trong ngày được làm mới', 'Quests and daily candles refresh'] },
  'eden-reset': { name: ['Làm mới Eye of Eden', 'Eye of Eden reset'], note: ['Mỗi Chủ nhật', 'Every Sunday'] },
  'polluted-geyser': { name: ['Polluted Geyser', 'Polluted Geyser'], note: ['Mạch phun nhả sáp, 10 phút mỗi 2 giờ', 'Erupts with wax for 10 minutes every 2 hours'] },
  grandma: { name: ['Grandma', 'Grandma'], note: ['Bà chia sáp, 10 phút mỗi 2 giờ', 'Shares wax for 10 minutes every 2 hours'] },
  turtle: { name: ['Rùa', 'Turtle'], note: ['Rùa cần thanh tẩy, 10 phút mỗi 2 giờ', 'Needs cleansing for 10 minutes every 2 hours'] },
  'dreams-skater': { name: ['Dreams Skater', 'Dreams Skater'], note: ['Thứ Sáu đến Chủ nhật, 15 phút mỗi 2 giờ', 'Friday to Sunday, 15 minutes every 2 hours'] },
  'aurora-concert': { name: ['Hòa nhạc AURORA', 'AURORA concert'], note: ['48 phút mỗi 2 giờ', '48 minutes every 2 hours'] },
  'nine-coloured-deer': { name: ['Nine-Colored Deer', 'Nine-Colored Deer'], note: ['20 phút mỗi nửa giờ', '20 minutes every half hour'] },
  'projector-of-memories': { name: ['Projector of Memories', 'Projector of Memories'], note: ['Suất chiếu mỗi 80 phút', 'A showing every 80 minutes'] },
  'vault-elder-blessing': { name: ["Vault Elder's Blessing", "Vault Elder's Blessing"], note: ['1 phút mỗi 20 phút', '1 minute every 20 minutes'] },
  'passage-quests': { name: ['Nhiệm vụ Season of Passage', 'Season of Passage quests'], note: ['Lượt mới mỗi 15 phút', 'A new round every 15 minutes'] },
  'aviary-fireworks': { name: ["Pháo hoa Aviary", "Aviary's Firework Festival"], note: ['Ngày 1 hằng tháng, 10 phút mỗi 4 giờ', 'First of each month, 10 minutes every 4 hours'] },
  'space-station': { name: ['Trạm vũ trụ ISS', 'International Space Station'], note: ['Mở các ngày 6, 14, 22 và 30', 'Open on the 6th, 14th, 22nd and 30th'] },
  'nesting-workshop': { name: ['Nesting Workshop đổi hàng', 'Nesting Workshop restock'], note: ['Mỗi thứ Sáu', 'Every Friday'] },
}
export const kindCopy: Record<OfficialKind, Pair> = {
  season: ['Mùa', 'Season'], event: ['Sự kiện', 'Event'], bonus: ['Nhân thưởng', 'Bonus'], 'traveling-spirit': ['Traveling Spirit', 'Traveling Spirit'],
  'returning-spirits': ['Nhóm spirit trở lại', 'Returning spirits'], community: ['Cộng đồng', 'Community'], update: ['Bản cập nhật', 'Update'],
}
const bonusCopy: Record<string, Pair> = {
  radiance: ['Radiance Event', 'Radiance Event'], 'double-hearts': ['Nhân đôi tim', 'Double hearts'], 'double-season-light': ['Nhân đôi nến mùa', 'Double season candles'],
}

export const shardColour = ({ strong }: ShardDay, locale: Locale) => strong ? text(locale, 'Mảnh đỏ', 'Red shard') : text(locale, 'Mảnh đen', 'Black shard')
export const shardReward = ({ strong, reward }: ShardDay, locale: Locale) => `${reward.toLocaleString(locale)} ${strong ? text(locale, 'nến thăng hoa', 'ascended candles') : text(locale, 'mảnh ánh sáng', 'pieces of light')}`

export const spiritNames = (ids: readonly string[]) => ids.map(id => spiritById.get(id)?.name ?? id).join(', ')
export function entryName(entry: TimelineEntry, locale: Locale): string {
  if (entry.kind === 'bonus' && entry.name && bonusCopy[entry.name]) return `${choose(locale, bonusCopy[entry.name])}${entry.detail ? ` (${entry.detail})` : ''}`
  if (entry.spiritIds.length) return spiritNames(entry.spiritIds)
  return entry.name ?? text(locale, 'Spirit chưa được công bố', 'Spirit not announced yet')
}
