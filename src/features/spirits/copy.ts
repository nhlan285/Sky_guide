import type { NodeCost, Payment, SpiritKind, TreeCurrency, TreeNode, TreeSpirit } from '../../data/spiritTrees/model.ts'
import { seasonById } from '../../data/archive/archive.ts'
import type { Locale } from '../../shared/i18n/translations'
import { choose, text } from '../almanac/copy.ts'
import type { Pair } from '../almanac/copy.ts'

const words: Record<string, Pair> = {
  Hair: ['Tóc', 'Hair'], Mask: ['Mặt nạ', 'Mask'], FaceAccessory: ['Phụ kiện mặt', 'Face accessory'], Cape: ['Áo choàng', 'Cape'], MantaCape: ['Áo choàng manta', 'Manta cape'],
  Outfit: ['Trang phục', 'Outfit'], Shoes: ['Giày', 'Shoes'], HeadAccessory: ['Phụ kiện đầu', 'Head accessory'], HairAccessory: ['Phụ kiện tóc', 'Hair accessory'],
  NeckAccessory: ['Phụ kiện cổ', 'Neck accessory'], Pendant: ['Mặt dây chuyền', 'Pendant'], Prop: ['Đạo cụ', 'Prop'], Umbrella: ['Ô', 'Umbrella'], BouncePad: ['Bệ nhún', 'Bounce pad'],
  Hug: ['Ôm', 'Hug'], HighFive: ['Đập tay', 'High-five'], DoubleFive: ['Đập hai tay', 'Double-five'], Expression: ['Biểu cảm', 'Expression'], Stance: ['Dáng đứng', 'Stance'], Call: ['Tiếng gọi', 'Call'],
  Heart: ['Tim', 'Heart'], SeasonalHeart: ['Tim mùa', 'Seasonal heart'], Blessing: ['Phước lành', 'Blessing'], WingBuff: ['Ánh sáng cánh', 'Wing buff'], Quest: ['Nhiệm vụ', 'Quest'],
  Trust: ['Khoảnh khắc tình bạn', 'Spirit moment'], TrailSpell: ['Phép vệt sáng', 'Trail spell'], SharedMemorySpell: ['Phép Shared Memory', 'Shared memory spell'], SharedSpaceSpell: ['Phép Shared Space', 'Shared space spell'],
  Dye: ['Thuốc nhuộm', 'Dye'], BlackDye: ['Thuốc nhuộm đen', 'Black dye'], BlueDye: ['Thuốc nhuộm xanh dương', 'Blue dye'], CyanDye: ['Thuốc nhuộm xanh lơ', 'Cyan dye'], GreenDye: ['Thuốc nhuộm xanh lá', 'Green dye'],
  PurpleDye: ['Thuốc nhuộm tím', 'Purple dye'], RedDye: ['Thuốc nhuộm đỏ', 'Red dye'], WhiteDye: ['Thuốc nhuộm trắng', 'White dye'], YellowDye: ['Thuốc nhuộm vàng', 'Yellow dye'],
}
/** Names the source wrote stay in English; everything else is named by its kind. A number never wraps alone. */
export function nodeName(entry: TreeNode, locale: Locale): string {
  const { word, name, number, grade } = entry
  if (entry.type === 'music-sheet') return `${text(locale, 'Bản nhạc', 'Music sheet')} ${name}`
  if (name) return `${word === 'Stance' || word === 'Call' ? `${choose(locale, words[word])} ` : ''}${name}${grade ? ` ${text(locale, 'cấp', 'level')}\u00a0${grade}` : ''}`
  const ultimate = word!.startsWith('Ultimate'), pair = words[word!.replace(/^Ultimate/, '')]
  return `${pair ? choose(locale, pair) : word}${ultimate ? ' Ultimate' : ''}${number ? `\u00a0${number}` : ''}`
}

export const currencyWords: Record<TreeCurrency, { vi: string; one: string; many: string }> = {
  candles: { vi: 'nến', one: 'candle', many: 'candles' }, hearts: { vi: 'tim', one: 'heart', many: 'hearts' }, ascendedCandles: { vi: 'nến thăng hoa', one: 'ascended candle', many: 'ascended candles' },
  seasonalCandles: { vi: 'nến mùa', one: 'seasonal candle', many: 'seasonal candles' }, seasonalHearts: { vi: 'tim mùa', one: 'seasonal heart', many: 'seasonal hearts' },
}
export const currencyWord = ({ currency, amount }: NodeCost, locale: Locale) => locale === 'vi' ? currencyWords[currency].vi : currencyWords[currency][amount === 1 ? 'one' : 'many']
export const costText = (costs: readonly NodeCost[], locale: Locale) => costs.map(cost => `${cost.amount} ${currencyWord(cost, locale)}`).join(', ')

export const paymentWords: Record<Exclude<Payment, 'price'>, Pair> = {
  memory: ['Có khi xem ký ức', 'From its memory'], task: ['Làm trong game', 'Done in the game'], pass: ['Vé mùa', 'Season pass'], money: ['Mua bằng tiền', 'Real money'], unlisted: ['Không ghi giá', 'No price listed'],
}
const realms: Record<string, string> = {
  'isle-of-dawn': 'Isle of Dawn', 'daylight-prairie': 'Daylight Prairie', 'hidden-forest': 'Hidden Forest', 'valley-of-triumph': 'Valley of Triumph', 'golden-wasteland': 'Golden Wasteland', 'vault-of-knowledge': 'Vault of Knowledge',
}
export const originName = ({ seasonId, realm }: Pick<TreeSpirit, 'seasonId' | 'realm'>) => seasonId ? seasonById.get(seasonId)!.name : realms[realm!] ?? realm!
export const kindWords: Record<SpiritKind, Pair> = { regular: ['Tinh linh thường', 'Regular spirit'], elder: ['Elder', 'Elder'], seasonal: ['Tinh linh mùa', 'Seasonal spirit'], guide: ['Người dẫn mùa', 'Season guide'] }
