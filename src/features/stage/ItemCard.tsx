import { useState } from 'react'
import { pictureUrl, spiritById } from '../../data/live/catalog'
import type { LiveBox, LiveItem, LiveSpirit } from '../../data/live/catalog'
import { useLocale } from '../../shared/i18n/useLocale'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { CandleIcon } from '../../shared/ui/Icons'
import { CategoryGlyph } from '../items/CategoryGlyph'
import { cardPrice, groupOf, shortName, typeName } from './words'
import type { ItemGroup } from './words'

const glyphs: Record<ItemGroup, Parameters<typeof CategoryGlyph>[0]['category']> = {
  cape: 'cape', outfit: 'outfit', shoes: 'shoes', mask: 'mask', hair: 'hair', accessory: 'head-accessory', held: 'prop', furniture: 'prop', music: 'music-sheet', emote: 'expression', other: 'unknown',
}
/** What is worn shows as it looks when worn; signs such as emotes and sheets show their drawing. */
const drawn: readonly ItemGroup[] = ['emote', 'music']

/** Tries each picture in turn, then draws the kind of item. */
export function ItemPicture({ item, size = 'cards', alt = '', icon = false }: { item: LiveItem; size?: 'thumbnails' | 'cards' | 'detail'; alt?: string; icon?: boolean }) {
  const group = groupOf(item.type), sources = (icon || drawn.includes(group) ? [item.icon, item.picture] : [item.picture, item.icon]).filter(hash => hash !== undefined)
  const [failed, setFailed] = useState(0), source = sources[failed]
  return source ? <FittedPicture className={`item-picture${source === item.icon ? ' item-picture--drawn' : ''}`} src={pictureUrl(source, size)} alt={alt} box={source === item.picture ? item.box : undefined} onFail={() => setFailed(failed + 1)} />
    : <span className="item-picture item-picture--glyph" role={alt ? 'img' : undefined} aria-label={alt || undefined}><CategoryGlyph category={glyphs[group]} /></span>
}

/** True when a spirit picture is wide/non-humanoid (e.g. Shattering ancient light/darkness) and must not be head-cropped. */
export function isWholeSpiritPicture(spirit: Pick<LiveSpirit, 'origin' | 'box'>): boolean {
  return spirit.origin === 'season-shattering' || (spirit.box !== undefined && spirit.box[4] >= 90)
}

/** The head of a spirit, as a small round picture. Non-humanoid pictures show whole without cropping. */
export function SpiritFace({ spirit }: { spirit: LiveSpirit }) {
  const letter = <span>{spirit.name.slice(0, 1)}</span>
  const whole = isWholeSpiritPicture(spirit)
  // The head is the top of a humanoid figure; non-humanoid sprites show whole inside the circle.
  return <span className={`spirit-face${whole ? ' spirit-face--whole' : ''}`} aria-hidden="true">{spirit.picture ? <FittedPicture src={pictureUrl(spirit.picture, 'thumbnails')} box={whole ? undefined : spirit.box && headOf(spirit.box)} fallback={letter} /> : letter}</span>
}
function headOf([left, top, width, height, ratio]: LiveBox): LiveBox {
  // A square across the middle, a third of the figure high, in the picture's own proportions.
  const high = height * .3, wide = Math.min(width, high / height * width / (ratio / 100))
  return [left + (width - wide) / 2, top, wide, high, 100]
}

export function ItemCard({ item, showSpirit = false, chosen, blocked = false, onOpen }: { item: LiveItem; showSpirit?: boolean; chosen?: boolean; blocked?: boolean; onOpen: (item: LiveItem) => void }) {
  const { locale } = useLocale(), spirit = item.spirit ? spiritById.get(item.spirit) : undefined
  const name = shortName(item, spirit?.name, locale), price = cardPrice(item, locale), kind = typeName(item, locale)
  const isDrawn = drawn.includes(groupOf(item.type)) || (!item.picture && Boolean(item.icon))
  const hasCandle = Boolean(price && /\b(nến|candles?)\b/i.test(price))
  return <button type="button" className={`stage-card${isDrawn ? ' stage-card--drawn' : ''}${chosen ? ' stage-card--chosen' : ''}${blocked ? ' stage-card--blocked' : ''}`} aria-pressed={chosen} onClick={() => onOpen(item)}>
    {showSpirit && spirit ? <SpiritFace spirit={spirit} /> : null}
    <ItemPicture item={item} size="cards" />
    <span className="stage-card__name">{name}</span>
    <span className="visually-hidden">{name === item.name ? kind : item.name}</span>
    {price ? <span className="stage-card__price">{hasCandle ? <CandleIcon /> : null}{price}</span> : null}
  </button>
}
