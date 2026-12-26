import { useEffect, useRef, useState } from 'react'
import { seasonById } from '../../data/archive/archive'
import { layoutTree, paymentOf, toBuy, totalOf } from '../../data/spiritTrees/model'
import type { TreeSpirit, TreeVariant } from '../../data/spiritTrees/model'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { nodeName, paymentWords } from './copy'
import { toggleOwned, toggleWanted, useSpiritMarks } from './marks'
import { Costs, NodeMark } from './TreeMarks'
import { useNodeImages } from './useNodeImages'

const variantWords: Record<TreeVariant, Pair> = { return: ['Khi quay lại', 'When it returns'], seasonal: ['Trong mùa', 'In its season'], standard: ['Luôn mở', 'Always open'] }

/** One spirit's tree as it stands in the game: tap what you want and the path below it is counted too. */
export function SpiritTree({ spirit, now, preselected }: { spirit: TreeSpirit; now: number; preselected?: string }) {
  const { locale } = useLocale(), images = useNodeImages(), scene = useRef<HTMLFieldSetElement>(null)
  const { marks, saved, update } = useSpiritMarks(preselected)
  const seasonRuns = spirit.seasonId !== null && Date.parse(seasonById.get(spirit.seasonId)!.endsAt) > now
  const [variant, setVariant] = useState<TreeVariant>(seasonRuns || !spirit.trees.some(value => value.variant === 'return') ? spirit.trees[0].variant : 'return')
  const [mode, setMode] = useState<'want' | 'own'>('want')
  useEffect(() => { if (preselected) scene.current?.querySelector(`[data-item="${preselected}"]`)?.scrollIntoView({ block: 'center' }) }, [preselected])

  const tree = spirit.trees.find(value => value.variant === variant)!, { rows, nodes, links } = layoutTree(tree)
  const owned = new Set(marks.owned), wanted = new Set(marks.wanted), buying = toBuy(tree, wanted, owned)
  const lit = new Set(buying.map(({ itemId }) => itemId)), chosen = buying.filter(({ itemId }) => wanted.has(itemId)).length
  const inTree = new Set(tree.nodes.map(({ itemId }) => itemId)), left = tree.nodes.filter(({ itemId }) => !owned.has(itemId))
  const paymentsOf = (entries: typeof buying) => entries.map(entry => paymentOf(entry, tree, spirit.kind))
  const uncounted = paymentsOf(buying).filter(payment => payment === 'unlisted' || payment === 'money').length
  const drop = (count: number) => text(locale, `${count} món`, `${count} ${count === 1 ? 'item' : 'items'}`)
  const y = (row: number) => rows - 1 - row, x = (column: number) => column * 2 + 1

  return <div className="tree-board">
    <div className="tree-controls">
      {spirit.trees.length > 1 ? <div className="tree-switch" role="group" aria-label={text(locale, 'Giá', 'Prices')}>{[...spirit.trees].reverse().map(({ variant: value }) =>
        <button key={value} type="button" aria-pressed={value === variant} onClick={() => setVariant(value)}>{choose(locale, variantWords[value])}</button>)}</div> : null}
      <div className="tree-switch" role="group" aria-label={text(locale, 'Chạm vào cây để', 'Tap the tree to')}>
        <button type="button" aria-pressed={mode === 'want'} onClick={() => setMode('want')}>{text(locale, 'Chọn món muốn mua', 'Pick what to buy')}</button>
        <button type="button" aria-pressed={mode === 'own'} onClick={() => setMode('own')}>{text(locale, 'Đánh dấu món đã có', 'Mark what you own')}</button>
      </div>
    </div>

    <fieldset className={`tree-scene tree-scene--${tree.layout}`} ref={scene} style={{ '--tree-rows': rows } as React.CSSProperties}>
      <legend className="visually-hidden">{mode === 'want' ? text(locale, `Món muốn mua từ ${spirit.name}, từ gốc lên ngọn`, `Items to buy from ${spirit.name}, from the root up`) : text(locale, `Món đã có của ${spirit.name}, từ gốc lên ngọn`, `Items you own from ${spirit.name}, from the root up`)}</legend>
      <svg className="tree-scene__ground" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="panorama__hill panorama__hill--far" d="M0 44C14 22 27 30 41 38S66 14 80 24 94 32 100 26V100H0Z" /><path className="panorama__hill" d="M0 70C18 56 32 58 50 64S84 50 100 60V100H0Z" />
      </svg>
      {rows > 1 ? <svg className="tree-scene__lines" viewBox={`0 0 6 ${rows - 1}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {tree.layout === 'tiers' ? Array.from({ length: rows - 1 }, (_, row) => <path key={row} className="tree-line tree-line--row" d={`M0 ${row + .5}H6`} />)
          : links.map(({ from, to }) => <path key={to.entry.id} className={`tree-line${lit.has(to.entry.itemId) || owned.has(to.entry.itemId) ? ' is-lit' : ''}`} d={`M${x(from.column)} ${y(from.row)}L${x(to.column)} ${y(to.row)}`} />)}
      </svg> : null}
      {nodes.map(({ entry, column, row }) => {
        const has = owned.has(entry.itemId), on = lit.has(entry.itemId), payment = paymentOf(entry, tree, spirit.kind), image = images.url(entry.itemId)
        return <label key={entry.id} data-item={entry.itemId} className={`tree-node${on ? ' is-lit' : ''}${has ? ' is-owned' : ''}`} style={{ left: `${x(column) / 6 * 100}%`, '--tree-y': y(row) } as React.CSSProperties}>
          <input type="checkbox" className="visually-hidden" checked={mode === 'want' ? on : has} disabled={mode === 'want' && has}
            onChange={() => update(mode === 'want' ? toggleWanted(marks, tree, entry.itemId, on) : toggleOwned(marks, tree, entry.itemId))} />
          <span className="tree-node__light">{image ? <img src={image} alt="" width="96" height="96" loading="lazy" decoding="async" /> : <NodeMark type={entry.type} />}
            {on || has ? <svg className="tree-node__tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 12.500l4 4 8-9" /></svg> : null}</span>
          <span className="tree-node__label"><span className="tree-node__name">{nodeName(entry, locale)}</span>{' '}
            <span className="tree-node__price">{has ? text(locale, 'Đã có', 'Owned') : payment === 'price' ? <><Costs costs={entry.costs} />{entry.seasonPass ? <> {text(locale, 'vé mùa', 'pass')}</> : null}</> : choose(locale, paymentWords[payment])}</span></span>
        </label>
      })}
    </fieldset>

    <div className="tree-sum" role="status" aria-live="polite">
      {buying.length ? <>
        <p>{chosen === buying.length ? text(locale, `Cần cho ${drop(chosen)} bạn chọn`, `Needed for the ${drop(chosen)} you picked`)
          : text(locale, `Cần cho ${drop(chosen)} bạn chọn và ${drop(buying.length - chosen)} phải mua trước`, `Needed for the ${drop(chosen)} you picked and ${drop(buying.length - chosen)} that must come first`)}</p>
        {totalOf(buying).length ? <Costs costs={totalOf(buying)} named /> : <strong>{text(locale, 'Không tốn nến', 'No candles needed')}</strong>}
        {uncounted ? <p className="section-note">{text(locale, `Chưa gồm ${drop(uncounted)} mà nguồn không ghi giá bằng nến.`, `Leaves out ${drop(uncounted)} with no candle price in the source.`)}</p> : null}
      </> : left.length ? <>
        <p>{left.length === tree.nodes.length ? text(locale, 'Cả cây', 'The whole tree') : text(locale, `Phần còn lại, ${drop(left.length)}`, `What is left, ${drop(left.length)}`)}</p>
        {totalOf(left).length ? <Costs costs={totalOf(left)} named /> : <strong>{text(locale, 'Không tốn nến', 'No candles needed')}</strong>}
      </> : <p>{text(locale, 'Bạn đã có mọi món trên cây này.', 'You own everything on this tree.')}</p>}
    </div>

    <div className="tree-list">
      {buying.length ? <ol className="tree-buying">{buying.map(entry => { const payment = paymentOf(entry, tree, spirit.kind)
        return <li key={entry.id} className={wanted.has(entry.itemId) ? 'is-picked' : undefined}><span>{nodeName(entry, locale)}</span>{payment === 'price' ? <Costs costs={entry.costs} /> : <span className="section-note">{choose(locale, paymentWords[payment])}</span>}</li> })}</ol>
        : <p>{tree.layout === 'branches' ? text(locale, 'Chạm vào món bạn muốn. Các món phải mua trước sẽ sáng theo và được cộng vào.', 'Tap an item you want. Whatever must be bought first lights up and is added.')
          : text(locale, 'Chạm vào từng món bạn muốn để cộng giá.', 'Tap the items you want to add up their prices.')}</p>}
      <div className="tree-actions">
        <Button className="button--quiet" disabled={!left.length || buying.length === left.length} onClick={() => update({ ...marks, wanted: [...new Set([...marks.wanted, ...left.map(({ itemId }) => itemId)])] })}>{text(locale, 'Chọn cả cây', 'Pick the whole tree')}</Button>
        <Button className="button--quiet" disabled={!buying.length} onClick={() => update({ ...marks, wanted: marks.wanted.filter(value => !inTree.has(value)) })}>{text(locale, 'Bỏ chọn', 'Clear picks')}</Button>
      </div>
      {tree.layout === 'tiers' ? <p className="section-note">{text(locale, 'Cây kiểu mới mở dần theo tình bạn: mua hết món ở hàng dưới, hoặc rủ spirit đi cùng để hàng trên mở mà không cần mua hết. Tổng ở đây chỉ cộng món bạn chọn.', 'This newer kind of tree opens through friendship: buy everything in the rows below, or take the spirit along to open higher rows without buying it all. The sum counts only what you pick.')}</p> : null}
      {variant === 'seasonal' && !seasonRuns ? <p className="section-note">{spirit.trees.length > 1 ? text(locale, 'Mùa đã kết thúc. Giá này chỉ để tham khảo.', 'The season is over. These prices are for reference.') : text(locale, 'Mùa đã kết thúc và spirit chưa quay lại, nên chưa có giá bằng nến thường.', 'The season is over and the spirit has not returned, so no regular candle prices exist yet.')}</p> : null}
      {!saved ? <p className="section-note">{text(locale, 'Trình duyệt không cho lưu, dấu của bạn sẽ mất khi tải lại trang.', 'This browser does not allow saving, so your marks are lost on reload.')}</p> : null}
    </div>
  </div>
}
