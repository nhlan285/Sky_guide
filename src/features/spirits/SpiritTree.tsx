import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { seasonById } from '../../data/archive/archive'
import { fileUrl, itemIcon } from '../../data/itemIcons/icons'
import { itemByLegacy, pictureUrl } from '../../data/live/catalog'
import { layoutTree, paymentOf, toBuy, totalOf } from '../../data/spiritTrees/model'
import type { NodeType, TreeSpirit, TreeVariant } from '../../data/spiritTrees/model'
import { useLocale } from '../../shared/i18n/useLocale'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { Button } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { isWholeSpiritPicture, ItemPicture } from '../stage/ItemCard'
import { skyVars } from '../stage/skies'
import { nodeName, paymentWords } from './copy'
import { liveOriginOfSpirit, liveSpiritFor, wearableIdsForSpirit } from './liveLookup'
import { toggleOwned, toggleWanted, useSpiritMarks } from './marks'
import { Costs, NodeMark } from './TreeMarks'

const variantWords: Record<TreeVariant, Pair> = {
  return: ['Khi quay lại', 'When it returns'],
  seasonal: ['Trong mùa', 'In its season'],
  standard: ['Luôn mở', 'Always open'],
}

const plainNodeTypes = new Set<NodeType>(['blessing', 'heart', 'seasonal-heart', 'wing-buff', 'quest', 'trust', 'dye', 'spell'])

/** One spirit's tree as a constellation in the sky: tap what you want and the path below it lights up. */
export function SpiritTree({
  spirit,
  now,
  preselected,
  stage = false,
  header,
  below,
}: {
  spirit: TreeSpirit
  now: number
  preselected?: string
  stage?: boolean
  header?: ReactNode
  below?: ReactNode
}) {
  const { locale } = useLocale(), scene = useRef<HTMLFieldSetElement>(null)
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

  const liveSpirit = liveSpiritFor(spirit)
  const liveOrigin = liveOriginOfSpirit(spirit)
  const wholeSpirit = Boolean(liveSpirit && isWholeSpiritPicture(liveSpirit))
  const wearableIds = wearableIdsForSpirit(spirit)
  const wardrobeTo = wearableIds.length ? `/wardrobe?look=${wearableIds.join(',')}` : '/wardrobe'

  // Constellation coordinates in 0..100 percentage space for stage mode; 0..6 / rows-1 for embedded mode.
  const colPct = (column: number) => column === 0 ? 19 : column === 2 ? 81 : 50
  const rowPct = (row: number) => rows <= 1 ? 50 : 90 - (row / (rows - 1)) * 78
  const y = (row: number) => rows - 1 - row, x = (column: number) => column * 2 + 1

  const controls = (
    <div className="tree-controls">
      {spirit.trees.length > 1 ? (
        <div className="tree-switch" role="group" aria-label={text(locale, 'Giá', 'Prices')}>
          {[...spirit.trees].reverse().map(({ variant: value }) => (
            <button key={value} type="button" aria-pressed={value === variant} onClick={() => setVariant(value)}>
              {choose(locale, variantWords[value])}
            </button>
          ))}
        </div>
      ) : null}
      <div className="tree-switch" role="group" aria-label={text(locale, 'Chạm vào cây để', 'Tap the tree to')}>
        <button type="button" aria-pressed={mode === 'want'} onClick={() => setMode('want')}>
          {text(locale, 'Chọn món muốn mua', 'Pick what to buy')}
        </button>
        <button type="button" aria-pressed={mode === 'own'} onClick={() => setMode('own')}>
          {text(locale, 'Đánh dấu món đã có', 'Mark what you own')}
        </button>
      </div>
    </div>
  )

  const sumContent = (
    <div className="tree-sum" role="status" aria-live="polite">
      <div className="tree-sum__copy">
        {buying.length ? (
          <>
            {totalOf(buying).length ? <Costs costs={totalOf(buying)} named /> : <strong>{text(locale, 'Không tốn nến', 'No candles needed')}</strong>}
            <p>
              {chosen === buying.length
                ? text(locale, `Cần cho ${drop(chosen)} bạn chọn`, `Needed for the ${drop(chosen)} you picked`)
                : text(locale, `Cần cho ${drop(chosen)} bạn chọn và ${drop(buying.length - chosen)} phải mua trước`, `Needed for the ${drop(chosen)} you picked and ${drop(buying.length - chosen)} that must come first`)}
            </p>
            {uncounted ? <p className="section-note">{text(locale, `Chưa gồm ${drop(uncounted)} mà nguồn không ghi giá bằng nến.`, `Leaves out ${drop(uncounted)} with no candle price in the source.`)}</p> : null}
          </>
        ) : left.length ? (
          <>
            {totalOf(left).length ? <Costs costs={totalOf(left)} named /> : <strong>{text(locale, 'Không tốn nến', 'No candles needed')}</strong>}
            <p>{left.length === tree.nodes.length ? text(locale, 'Cả cây — chạm vào món bạn muốn để tính đường lên', 'The whole tree — tap any item to count its path') : text(locale, `Phần còn lại, ${drop(left.length)}`, `What is left, ${drop(left.length)}`)}</p>
          </>
        ) : (
          <p>{text(locale, 'Bạn đã có mọi món trên cây này.', 'You own everything on this tree.')}</p>
        )}
      </div>
      {stage ? (
        <div className="tree-sum__do">
          <button
            type="button"
            className="button button--quiet"
            disabled={!left.length || buying.length === left.length}
            onClick={() => update({ ...marks, wanted: [...new Set([...marks.wanted, ...left.map(({ itemId }) => itemId)])] })}
          >
            {text(locale, 'Chọn cả cây', 'Pick the whole tree')}
          </button>
          <Link className="button button--glow" to={wardrobeTo}>
            {text(locale, 'Mặc thử bộ này', 'Try this outfit')}
          </Link>
        </div>
      ) : null}
    </div>
  )

  const listContent = (
    <div className="tree-list">
      {buying.length ? (
        <ol className="tree-buying">
          {buying.map(entry => {
            const payment = paymentOf(entry, tree, spirit.kind)
            return (
              <li key={entry.id} className={wanted.has(entry.itemId) ? 'is-picked' : undefined}>
                <span>{nodeName(entry, locale)}</span>
                {payment === 'price' ? <Costs costs={entry.costs} /> : <span className="section-note">{choose(locale, paymentWords[payment])}</span>}
              </li>
            )
          })}
        </ol>
      ) : (
        <p>
          {tree.layout === 'branches'
            ? text(locale, 'Chạm vào món bạn muốn. Các món phải mua trước sẽ sáng theo và được cộng vào.', 'Tap an item you want. Whatever must be bought first lights up and is added.')
            : text(locale, 'Chạm vào từng món bạn muốn để cộng giá.', 'Tap the items you want to add up their prices.')}
        </p>
      )}
      <div className="tree-actions">
        <Button className="button--quiet" disabled={!left.length || buying.length === left.length} onClick={() => update({ ...marks, wanted: [...new Set([...marks.wanted, ...left.map(({ itemId }) => itemId)])] })}>
          {text(locale, 'Chọn cả cây', 'Pick the whole tree')}
        </Button>
        <Button className="button--quiet" disabled={!buying.length} onClick={() => update({ ...marks, wanted: marks.wanted.filter(value => !inTree.has(value)) })}>
          {text(locale, 'Bỏ chọn', 'Clear picks')}
        </Button>
      </div>
      {tree.layout === 'tiers' ? <p className="section-note">{text(locale, 'Cây kiểu mới mở dần theo tình bạn: mua hết món ở hàng dưới, hoặc rủ spirit đi cùng để hàng trên mở mà không cần mua hết. Tổng ở đây chỉ cộng món bạn chọn.', 'This newer kind of tree opens through friendship: buy everything in the rows below, or take the spirit along to open higher rows without buying it all. The sum counts only what you pick.')}</p> : null}
      {variant === 'seasonal' && !seasonRuns ? <p className="section-note">{spirit.trees.length > 1 ? text(locale, 'Mùa đã kết thúc. Giá này chỉ để tham khảo.', 'The season is over. These prices are for reference.') : text(locale, 'Mùa đã kết thúc và spirit chưa quay lại, nên chưa có giá bằng nến thường.', 'The season is over and the spirit has not returned, so no regular candle prices exist yet.')}</p> : null}
      {!saved ? <p className="section-note">{text(locale, 'Trình duyệt không cho lưu, dấu của bạn sẽ mất khi tải lại trang.', 'This browser does not allow saving, so your marks are lost on reload.')}</p> : null}
    </div>
  )

  if (stage) {
    const skyStyle = liveOrigin ? (skyVars(liveOrigin) as CSSProperties) : undefined
    const treeHeight = Math.max(50, Math.min(76, 18 + rows * 6.5))
    return (
      <div className="spirit-stage-wrap">
        <section className="scene tree" style={{ ...skyStyle, '--tree-height': `${treeHeight}rem` } as CSSProperties}>
          <Sky />
          <div className="tree__who">
            {header}
            {controls}
          </div>

          {liveSpirit?.picture ? (
            <div className={`tree__spirit${wholeSpirit ? ' tree__spirit--whole' : ''}`} aria-hidden="true">
              <FittedPicture src={pictureUrl(liveSpirit.picture, 'detail')} box={wholeSpirit ? undefined : liveSpirit.box} alt="" />
            </div>
          ) : null}

          <fieldset className={`sky-tree tree-scene--${tree.layout}`} ref={scene}>
            <legend className="visually-hidden">
              {mode === 'want'
                ? text(locale, `Món muốn mua từ ${spirit.name}, từ gốc lên ngọn`, `Items to buy from ${spirit.name}, from the root up`)
                : text(locale, `Món đã có của ${spirit.name}, từ gốc lên ngọn`, `Items you own from ${spirit.name}, from the root up`)}
            </legend>
            {rows > 1 ? (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                {tree.layout === 'tiers'
                  ? Array.from({ length: rows - 1 }, (_, row) => (
                      <path key={row} className="tree-line--row" d={`M8 ${rowPct(row + 0.5).toFixed(1)}H92`} />
                    ))
                  : links.map(({ from, to }) => {
                      const x1 = colPct(from.column)
                      const y1 = rowPct(from.row)
                      const x2 = colPct(to.column)
                      const y2 = rowPct(to.row)
                      const isLit = lit.has(to.entry.itemId) || owned.has(to.entry.itemId)
                      return (
                        <path
                          key={to.entry.id}
                          className={isLit ? 'lit' : undefined}
                          d={`M${x1} ${y1.toFixed(1)}Q${x1} ${y2.toFixed(1)} ${x2} ${y2.toFixed(1)}`}
                        />
                      )
                    })}
              </svg>
            ) : null}

            {nodes.map(({ entry, column, row }) => {
              const has = owned.has(entry.itemId)
              const on = lit.has(entry.itemId)
              const payment = paymentOf(entry, tree, spirit.kind)
              const liveItem = itemByLegacy.get(entry.itemId)
              const icon = !liveItem?.picture ? itemIcon(entry.itemId) : null
              const isSide = column !== 1
              const isLeft = column === 0
              const isPlain = !liveItem?.picture && !icon && plainNodeTypes.has(entry.type)

              return (
                <label
                  key={entry.id}
                  data-item={entry.itemId}
                  className={`tree-node node${on ? ' is-lit' : ''}${has ? ' is-owned' : ''}${isSide ? ' node--side' : ''}${isLeft ? ' node--left' : ''}${isPlain ? ' node--plain' : ''}`}
                  style={{ '--x': `${colPct(column)}%`, '--y': `${rowPct(row).toFixed(1)}%` } as CSSProperties}
                >
                  <input
                    type="checkbox"
                    className="visually-hidden"
                    checked={mode === 'want' ? on : has}
                    disabled={mode === 'want' && has}
                    onChange={() => update(mode === 'want' ? toggleWanted(marks, tree, entry.itemId, on) : toggleOwned(marks, tree, entry.itemId))}
                  />
                  <span className="node__orb">
                    {liveItem?.picture ? (
                      <ItemPicture item={liveItem} size="cards" />
                    ) : icon ? (
                      <img src={fileUrl(icon)} alt="" width="80" height="80" loading="lazy" decoding="async" />
                    ) : (
                      <NodeMark type={entry.type} />
                    )}
                    {on || has ? (
                      <svg className="tree-node__tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M6 12.500l4 4 8-9" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="node__meta">
                    <strong>{nodeName(entry, locale)}</strong>
                    <small>
                      {has
                        ? text(locale, 'Đã có', 'Owned')
                        : payment === 'price'
                          ? <><Costs costs={entry.costs} />{entry.seasonPass ? <> {text(locale, 'vé mùa', 'pass')}</> : null}</>
                          : choose(locale, paymentWords[payment])}
                    </small>
                  </span>
                </label>
              )
            })}
          </fieldset>

          {sumContent}
        </section>

        <div className="ground ground--spirit">
          {listContent}
          {below}
        </div>
      </div>
    )
  }

  return (
    <div className="tree-board">
      {controls}

      <fieldset className={`tree-scene tree-scene--${tree.layout}`} ref={scene} style={{ '--tree-rows': rows } as CSSProperties}>
        <legend className="visually-hidden">{mode === 'want' ? text(locale, `Món muốn mua từ ${spirit.name}, từ gốc lên ngọn`, `Items to buy from ${spirit.name}, from the root up`) : text(locale, `Món đã có của ${spirit.name}, từ gốc lên ngọn`, `Items you own from ${spirit.name}, from the root up`)}</legend>
        <svg className="tree-scene__ground" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path className="panorama__hill panorama__hill--far" d="M0 44C14 22 27 30 41 38S66 14 80 24 94 32 100 26V100H0Z" /><path className="panorama__hill" d="M0 70C18 56 32 58 50 64S84 50 100 60V100H0Z" />
        </svg>
        {rows > 1 ? <svg className="tree-scene__lines" viewBox={`0 0 6 ${rows - 1}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {tree.layout === 'tiers' ? Array.from({ length: rows - 1 }, (_, row) => <path key={row} className="tree-line tree-line--row" d={`M0 ${row + .5}H6`} />)
            : links.map(({ from, to }) => <path key={to.entry.id} className={`tree-line${lit.has(to.entry.itemId) || owned.has(to.entry.itemId) ? ' is-lit' : ''}`} d={`M${x(from.column)} ${y(from.row)}L${x(to.column)} ${y(to.row)}`} />)}
        </svg> : null}
        {nodes.map(({ entry, column, row }) => {
          const has = owned.has(entry.itemId), on = lit.has(entry.itemId), payment = paymentOf(entry, tree, spirit.kind), icon = itemIcon(entry.itemId)
          return <label key={entry.id} data-item={entry.itemId} className={`tree-node${on ? ' is-lit' : ''}${has ? ' is-owned' : ''}`} style={{ left: `${x(column) / 6 * 100}%`, '--tree-y': y(row) } as CSSProperties}>
            <input type="checkbox" className="visually-hidden" checked={mode === 'want' ? on : has} disabled={mode === 'want' && has}
              onChange={() => update(mode === 'want' ? toggleWanted(marks, tree, entry.itemId, on) : toggleOwned(marks, tree, entry.itemId))} />
            <span className="tree-node__light">{icon ? <img src={fileUrl(icon)} alt="" width="96" height="96" loading="lazy" decoding="async" /> : <NodeMark type={entry.type} />}
              {on || has ? <svg className="tree-node__tick" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 12.500l4 4 8-9" /></svg> : null}</span>
            <span className="tree-node__label"><span className="tree-node__name">{nodeName(entry, locale)}</span>{' '}
              <span className="tree-node__price">{has ? text(locale, 'Đã có', 'Owned') : payment === 'price' ? <><Costs costs={entry.costs} />{entry.seasonPass ? <> {text(locale, 'vé mùa', 'pass')}</> : null}</> : choose(locale, paymentWords[payment])}</span></span>
          </label>
        })}
      </fieldset>

      {sumContent}
      {listContent}
    </div>
  )
}
