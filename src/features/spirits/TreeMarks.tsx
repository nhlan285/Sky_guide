import type { NodeCost, NodeType, TreeCurrency } from '../../data/spiritTrees/model.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { CategoryGlyph } from '../items/CategoryGlyph'
import { currencyWord } from './copy'

const heart = 'M12 20.5C5.5 15.8 3 12.6 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 3.4-2.5 6.6-9 11.3Z'
const flame = 'M12 1.5c2.3 2.7 3 4.2 3 5.6a3 3 0 0 1-6 0c0-1.4.7-2.9 3-5.6Z'
// Original marks, drawn for this site. No artwork from the game.
const currencyMarks: Record<TreeCurrency, string> = {
  candles: `${flame}M9 11.5h6V21a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 21Z`,
  hearts: heart,
  ascendedCandles: `${flame}M9.5 11.5h5V21a1.5 1.5 0 0 1-1.5 1.5h-2A1.5 1.5 0 0 1 9.5 21ZM8 18.5C3.800 18.200.7 14.800.2 9.500c3.600.1 6.600 1.800 7.800 4.700ZM16 18.500c4.200-.3 7.300-3.700 7.800-9-3.600.1-6.600 1.800-7.800 4.700Z`,
  seasonalCandles: `${flame}M9 11.5h6V21a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 21ZM4 9l1.200 2.800L8 13l-2.800 1.200L4 17l-1.200-2.800L0 13l2.800-1.200ZM20 9l1.200 2.800L24 13l-2.800 1.200L20 17l-1.200-2.800L16 13l2.800-1.200Z`,
  seasonalHearts: `${heart}M20 13l1.200 2.800L24 17l-2.800 1.200L20 21l-1.200-2.800L16 17l2.800-1.200Z`,
}
export function CurrencyMark({ currency }: { currency: TreeCurrency }) {
  return <svg className={`currency-mark currency-mark--${currency}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={currencyMarks[currency]} /></svg>
}
/** Amounts with their marks. `named` prints the currency; otherwise it is only spoken and shown on hover. */
export function Costs({ costs, named = false }: { costs: readonly NodeCost[]; named?: boolean }) {
  const { locale } = useLocale()
  return <span className="tree-costs">{costs.map(cost => <span key={cost.currency} className="tree-cost" title={named ? undefined : `${cost.amount} ${currencyWord(cost, locale)}`}>
    <CurrencyMark currency={cost.currency} /><strong>{cost.amount.toLocaleString(locale)}</strong> <span className={named ? undefined : 'visually-hidden'}>{currencyWord(cost, locale)}</span>
  </span>)}</span>
}

const progressMarks: Partial<Record<NodeType, string>> = {
  heart: 'M32 49C19 39.500 14 33 14 26a9.500 9.500 0 0 1 18-4.300A9.500 9.500 0 0 1 50 26c0 7-5 13.500-18 23Z',
  'seasonal-heart': 'M32 44C23 37.500 19.500 33 19.500 28a6.600 6.600 0 0 1 12.500-3 6.600 6.600 0 0 1 12.500 3c0 5-3.500 9.500-12.500 16ZM32 10a22 22 0 1 1-.1 0Z',
  blessing: 'M32 13c5 6 7 9.500 7 13a7 7 0 0 1-14 0c0-3.500 2-7 7-13ZM14 36c4 9 10 13 18 13s14-4 18-13M14 36l7 3M50 36l-7 3',
  'wing-buff': 'M32 46c-2.500-6-3.500-10.500-3.500-15a3.500 3.500 0 0 1 7 0c0 4.500-1 9-3.500 15ZM26 27C21 20 14 17 6 18c1.500 9.500 9 15.500 20 16.500M38 27c5-7 12-10 20-9-1.500 9.500-9 15.500-20 16.500',
  quest: 'M20 14h24v36H20ZM26 23h12M26 31h12M26 39h7',
  trust: 'M25 21a11 11 0 1 0 .1 0ZM39 21a11 11 0 1 0 .1 0Z',
  dye: 'M32 13c9 11 13 17 13 23a13 13 0 0 1-26 0c0-6 4-12 13-23ZM25 37a7 7 0 0 0 6 6',
  spell: 'M27 13h10M29 13v11L19 43q-3 7 5 7h16q8 0 5-7L35 24V13M22 38h20',
}
/** Says what kind of thing an item is when there is no picture of it. */
export function NodeMark({ type }: { type: NodeType }) {
  const mark = progressMarks[type]
  if (!mark) return <CategoryGlyph category={type as Parameters<typeof CategoryGlyph>[0]['category']} />
  return <svg className="category-glyph" viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={mark} /></svg>
}
