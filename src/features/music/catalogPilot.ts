import { instrumentById, instruments } from './catalog.ts'

// The item page asks here whether an item can be played. Sounds are our own, never the game's.
const toInstrument = ({ id, legacy, name }: (typeof instruments)[number]) => ({ itemId: legacy ?? String(id), name, representation: 'original-synthesis' as const })
export const musicInstruments = instruments.map(toInstrument)
export function musicInstrumentForItem(itemId: string | null) {
  const item = instrumentById(itemId)
  return item && toInstrument(item)
}
