import { Link } from 'react-router-dom'
import { paymentOf, pathTo, totalOf } from '../../data/spiritTrees/model'
import type { TreeVariant } from '../../data/spiritTrees/model'
import { ownerByItem, priceCorrections } from '../../data/spiritTrees/trees'
import { useLocale } from '../../shared/i18n/useLocale'
import { SectionCard } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { costText, originName, paymentWords } from './copy'
import { spiritUrl } from './SpiritLinks'
import { Costs } from './TreeMarks'

const when: Record<TreeVariant, Pair> = { return: ['Khi spirit quay lại', 'When the spirit returns'], seasonal: ['Trong mùa', 'In its season'], standard: ['Trên cây của spirit', 'On the spirit’s tree'] }
/** The spirit that sells an item, its price there, and the price of the whole way up to it. */
export function ItemOwner({ itemId }: { itemId: string }) {
  const { locale } = useLocale(), spirit = ownerByItem.get(itemId), correction = priceCorrections.find(value => value.itemId === itemId)
  if (!spirit) return null
  return <SectionCard id="item-owner" title={text(locale, `${spirit.name} có món này`, `${spirit.name} has this item`)}>
    <dl className="item-owner">{[...spirit.trees].reverse().map(tree => {
      const path = pathTo(tree, itemId), entry = path.at(-1)
      if (!entry) return null
      const payment = paymentOf(entry, tree, spirit.kind), way = totalOf(path)
      return <div key={tree.variant}><dt>{choose(locale, when[tree.variant])}</dt><dd>{payment === 'price' ? <Costs costs={entry.costs} named /> : choose(locale, paymentWords[payment])}
        {path.length > 1 && way.length ? <span className="item-owner__way">{text(locale, `Tính cả ${path.length - 1} món phải mua trước:`, `Including the ${path.length - 1} ${path.length === 2 ? 'item' : 'items'} that must come first:`)} <Costs costs={way} named /></span> : null}</dd></div>
    })}</dl>
    <p><Link className="button" to={`${spiritUrl(spirit.id)}?item=${itemId}`}>{text(locale, 'Mở cây và tính nến', 'Open the tree and count candles')}</Link></p>
    <p className="section-note">{originName(spirit)}. {text(locale, 'Giá do cộng đồng ghi lại, game có thể đổi.', 'Prices are recorded by the community; the game may change them.')}
      {correction ? <> {text(locale, `Danh mục item lấy giá khác từ nguồn chính. Mức ${costText(correction.costs, locale)} ở đây theo`, `The item catalogue takes another price from the main source. The ${costText(correction.costs, locale)} here are from the`)} <a href={correction.sourceUrl} target="_blank" rel="noopener noreferrer">Sky Wiki</a>.</> : null}</p>
  </SectionCard>
}
