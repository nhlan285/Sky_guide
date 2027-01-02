import type { Locale } from '../../shared/i18n/translations'
import type { Part } from './look'

const names: Record<Part, readonly [vi: string, en: string]> = {
  outfit: ['Trang phục', 'Outfit'], shoes: ['Giày', 'Shoes'], cape: ['Áo choàng', 'Cape'], hair: ['Tóc', 'Hair'], mask: ['Mặt nạ', 'Mask'], face: ['Phụ kiện mặt', 'Face'],
  neck: ['Vòng cổ', 'Neck'], hairpin: ['Phụ kiện tóc', 'Hair piece'], head: ['Phụ kiện đầu', 'Head piece'], held: ['Cầm tay', 'Held'],
}

const shortNames: Record<Part, readonly [vi: string, en: string]> = {
  outfit: ['Trang phục', 'Outfit'], shoes: ['Giày', 'Shoes'], cape: ['Áo choàng', 'Cape'], hair: ['Tóc', 'Hair'], mask: ['Mặt nạ', 'Mask'], face: ['Mặt', 'Face'],
  neck: ['Cổ', 'Neck'], hairpin: ['Cài tóc', 'Pin'], head: ['Đầu', 'Head'], held: ['Cầm tay', 'Held'],
}

export const partName = (part: Part, locale: Locale) => names[part][locale === 'vi' ? 0 : 1]
export const partShortName = (part: Part, locale: Locale) => shortNames[part][locale === 'vi' ? 0 : 1]
