import type { Locale } from '../../shared/i18n/translations.ts'
import type { DrumName } from './recipes.ts'

export type PickerGroup = 'strings' | 'keys' | 'winds' | 'bowed' | 'drums'
interface MusicCopy {
  back: string; title: string; badge: string; intro: (instruments: number, calls: number) => string
  choose: string; change: string; close: string; groups: Record<PickerGroup, string>
  from: string; viewItem: string; unknownLink: string
  keysLabel: string; padsLabel: string; holdHint: string; tapHint: string; keyboardHint: (letters: string) => string
  enable: string; retry: string; mute: string; unmute: string; stop: string; volume: string
  idle: string; ready: string; muted: string; error: string
  callsTitle: string; callsHint: string; alwaysBig: string; drums: Record<DrumName, string>
}
export const musicCopy: Record<Locale, MusicCopy> = {
  vi: {
    back: 'Về Khám phá', title: 'Chơi nhạc', badge: 'Âm thanh mô phỏng',
    intro: (instruments, calls) => `Chơi thử ${instruments} nhạc cụ và ${calls} tiếng gọi trong Sky. Mọi âm thanh ở đây do Sky Guide tự tạo để mô phỏng, không phải bản thu từ game, nên sẽ khác bản gốc.`,
    choose: 'Chọn nhạc cụ', change: 'Đổi nhạc cụ', close: 'Đóng danh sách',
    groups: { strings: 'Dây gảy', keys: 'Phím, chuông và handpan', winds: 'Sáo và kèn', bowed: 'Đàn kéo và giọng hát', drums: 'Trống' },
    from: 'Nhận từ', viewItem: 'Xem món đồ', unknownLink: 'Liên kết không trỏ tới nhạc cụ nào trong danh sách, nên trang mở nhạc cụ đầu tiên.',
    keysLabel: '15 phím, hai quãng tám', padsLabel: '8 mặt trống', holdHint: 'Giữ phím để ngân dài, thả ra để dừng. Có thể bấm nhiều phím cùng lúc.', tapHint: 'Chạm để chơi, âm tự ngân rồi tắt. Có thể bấm nhiều phím cùng lúc.',
    keyboardHint: letters => `Bàn phím máy tính: ${letters}.`,
    enable: 'Bật âm thanh', retry: 'Thử bật lại âm thanh', mute: 'Tắt tiếng', unmute: 'Bật tiếng', stop: 'Dừng mọi âm', volume: 'Âm lượng',
    idle: 'Âm thanh chỉ bắt đầu khi bạn chạm vào phím.', ready: 'Âm thanh đã bật. Rời trang hoặc chuyển cửa sổ thì âm sẽ dừng.', muted: 'Đang tắt tiếng.', error: 'Chưa bật được âm thanh. Kiểm tra quyền âm thanh của trình duyệt rồi thử lại.',
    callsTitle: 'Tiếng gọi', callsHint: 'Chạm nhanh để gọi nhỏ, giữ một chút để gọi lớn.', alwaysBig: 'Chạm nhanh cũng gọi lớn',
    drums: { deep: 'Trống cái', low: 'Trống trầm', mid: 'Trống trung', high: 'Trống cao', slap: 'Vỗ mặt', rim: 'Gõ vành', shaker: 'Lắc', clap: 'Vỗ tay', clapper: 'Phách gỗ', cymbal: 'Chũm chọe', gong: 'Cồng' },
  },
  en: {
    back: 'Back to Explore', title: 'Music playground', badge: 'Simulated sounds',
    intro: (instruments, calls) => `Try the ${instruments} instruments and ${calls} calls of Sky. Every sound here is a simulation made by Sky Guide, not a recording from the game, so it will differ from the original.`,
    choose: 'Choose an instrument', change: 'Change instrument', close: 'Close the list',
    groups: { strings: 'Plucked strings', keys: 'Keys, bells and handpans', winds: 'Flutes and horns', bowed: 'Bowed strings and voice', drums: 'Drums' },
    from: 'From', viewItem: 'View the item', unknownLink: 'The link does not match any instrument in the list, so the first one is open.',
    keysLabel: '15 keys, two octaves', padsLabel: '8 drum pads', holdHint: 'Hold a key to sustain it and let go to stop. You can press several keys at once.', tapHint: 'Tap to play; the sound rings out by itself. You can press several keys at once.',
    keyboardHint: letters => `Computer keyboard: ${letters}.`,
    enable: 'Enable audio', retry: 'Retry audio', mute: 'Mute', unmute: 'Unmute', stop: 'Stop all sound', volume: 'Volume',
    idle: 'Audio starts only when you touch a key.', ready: 'Audio is on. It stops when you leave the page or switch windows.', muted: 'Muted.', error: 'Audio could not start. Check the browser’s sound settings and try again.',
    callsTitle: 'Calls', callsHint: 'Tap for a small call, hold a moment for a big one.', alwaysBig: 'Make every tap a big call',
    drums: { deep: 'Bass', low: 'Low', mid: 'Middle', high: 'High', slap: 'Slap', rim: 'Rim', shaker: 'Shaker', clap: 'Clap', clapper: 'Clapper', cymbal: 'Cymbal', gong: 'Gong' },
  },
}
