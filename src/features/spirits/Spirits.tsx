import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { archive, seasonById } from '../../data/archive/archive'
import { fileUrl, itemIcon } from '../../data/itemIcons/icons'
import { totalOf } from '../../data/spiritTrees/model'
import type { TreeSpirit } from '../../data/spiritTrees/model'
import { treeSpirits } from '../../data/spiritTrees/trees'
import { spiritRecords, travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, TextInput } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { skyDates, useNow } from '../almanac/time'
import { nodeName, originName } from './copy'
import { stageLink } from '../stage/stageLink'
import { SpiritLinks, spiritUrl } from './SpiritLinks'
import { Costs } from './TreeMarks'

const PAGE = 36
const groups = ['returned', 'waiting', 'realm', 'guide'] as const
type Group = typeof groups[number]
const groupWords: Record<Group, Pair> = { returned: ['Từng quay lại', 'Has returned'], waiting: ['Chưa quay lại', 'Not returned yet'], realm: ['Tinh linh thường và Elder', 'Regular spirits and Elders'], guide: ['Người dẫn mùa', 'Season guides'] }
const plain = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()
/** Newest season first, then the realms in the order the game visits them. */
const origins = [...[...archive.seasons].reverse().map(({ id }) => id), 'isle-of-dawn', 'daylight-prairie', 'hidden-forest', 'valley-of-triumph', 'golden-wasteland', 'vault-of-knowledge']
const originOf = ({ seasonId, realm }: TreeSpirit) => seasonId ?? realm!
const ordered = [...treeSpirits].sort((a, b) => origins.indexOf(originOf(a)) - origins.indexOf(originOf(b)))
/** Items worth a picture: what a player would come for. */
const showpieces = new Set(['mask', 'hair', 'cape', 'outfit', 'prop', 'head-accessory', 'face-accessory', 'neck-accessory', 'shoes', 'other'])

export function Spirits() {
  const { locale } = useLocale(), id = useId(), now = useNow(60_000), [params, setParams] = useSearchParams(), [shown, setShown] = useState(PAGE)
  const query = params.get('q') ?? '', from = params.get('from') ?? '', group = params.get('group') ?? ''
  const change = (key: string, value: string) => { setShown(PAGE); setParams(current => { const next = new URLSearchParams(current); if (value) next.set(key, value); else next.delete(key); return next }, { replace: true }) }
  const visits = new Map(spiritRecords(now).map(record => [record.spirit.id, record.visits])), { current, next } = travelingSpiritAt(now)
  const groupOf = (spirit: TreeSpirit): Group => spirit.realm ? 'realm' : spirit.kind === 'guide' ? 'guide' : visits.get(spirit.id)?.length ? 'returned' : 'waiting'
  const words = plain(query).split(/\s+/).filter(Boolean)
  const matches = ordered.filter(spirit => {
    if ((from && originOf(spirit) !== from) || (group && groupOf(spirit) !== group)) return false
    if (!words.length) return true
    const haystack = plain([spirit.name, originName(spirit), ...spirit.trees.flatMap(tree => tree.nodes.flatMap(entry => [nodeName(entry, 'vi'), nodeName(entry, 'en')]))].join(' '))
    return words.every(word => haystack.includes(word))
  })
  const named = [current, next].filter(entry => entry?.spiritIds.length)
  return <div className="information-page spirits-page">
    <div className="page-intro"><h1 id="page-title" tabIndex={-1}>{text(locale, 'Cây spirit', 'Spirit trees')}</h1>
      <p>{text(locale, `Cây và giá của ${treeSpirits.length} spirit. Mở một cây, chạm món bạn muốn để biết cần bao nhiêu nến.`, `The trees and prices of ${treeSpirits.length} spirits. Open one and tap what you want to see how many candles it takes.`)}</p>
      {named.map(entry => <p key={entry!.id}>{entry === current ? text(locale, 'Đang ghé:', 'Here now:') : text(locale, 'Sắp tới:', 'Coming:')} <strong><SpiritLinks ids={entry!.spiritIds} /></strong>, {skyDates(entry!.start, entry!.end, locale)}.</p>)}
      <p><Link className="button" to={stageLink({ from: matches.length && from ? originName(matches[0]) : undefined })}>{text(locale, 'Tìm spirit bằng hình trên sân khấu mùa', 'Find a spirit by its picture on the season stage')}</Link></p>
    </div>
    <div className="almanac-filters spirit-filters">
      <TextInput id={`${id}-query`} type="search" label={text(locale, 'Tên spirit hoặc món đồ', 'Spirit or item name')} value={query} onChange={event => change('q', event.target.value)} />
      <div className="input-field"><label htmlFor={`${id}-from`}>{text(locale, 'Mùa hoặc vùng đất', 'Season or realm')}</label><select id={`${id}-from`} value={from} onChange={event => change('from', event.target.value)}>
        <option value="">{text(locale, 'Tất cả', 'All')}</option>{origins.map(value => <option key={value} value={value}>{originName(seasonById.has(value) ? { seasonId: value, realm: null } : { seasonId: null, realm: value })}</option>)}</select></div>
    </div>
    <div className="tree-switch spirit-groups" role="group" aria-label={text(locale, 'Nhóm spirit', 'Spirit group')}>
      <button type="button" aria-pressed={!group} onClick={() => change('group', '')}>{text(locale, 'Tất cả', 'All')}</button>
      {groups.map(value => <button key={value} type="button" aria-pressed={group === value} onClick={() => change('group', group === value ? '' : value)}>{choose(locale, groupWords[value])}</button>)}
    </div>
    <p role="status">{text(locale, `${matches.length} spirit`, `${matches.length} ${matches.length === 1 ? 'spirit' : 'spirits'}`)}</p>
    {!matches.length ? <Button className="button--quiet" onClick={() => setParams({}, { replace: true })}>{text(locale, 'Xóa bộ lọc', 'Clear filters')}</Button> : null}
    {origins.map(origin => {
      const members = matches.slice(0, shown).filter(spirit => originOf(spirit) === origin)
      return members.length ? <section key={origin} className="spirit-origin" aria-labelledby={`${id}-${origin}`}><h2 id={`${id}-${origin}`}>{originName(members[0])}</h2>
        <ul className="spirit-directory">{members.map(spirit => {
          const tree = spirit.trees.at(-1), returns = visits.get(spirit.id)?.length ?? 0
          const pictures = tree?.nodes.filter(({ type }) => showpieces.has(type)).map(({ itemId }) => itemIcon(itemId)).filter(icon => icon !== null).slice(-4) ?? []
          return <li key={spirit.id}><Link to={spiritUrl(spirit.id)}><strong>{spirit.name}</strong>
            <span className="spirit-directory__pictures" aria-hidden="true">{pictures.map(icon => <img key={icon.mediaId} src={fileUrl(icon)} alt="" width="56" height="56" loading="lazy" decoding="async" />)}</span>
            {tree && totalOf(tree.nodes).length ? <span className="spirit-directory__total">{text(locale, 'Cả cây', 'Whole tree')} <Costs costs={totalOf(tree.nodes)} /></span> : null}
            {spirit.kind === 'seasonal' ? <span className="spirit-directory__visits">{returns ? text(locale, `Đã quay lại ${returns} lần`, `Returned ${returns} ${returns === 1 ? 'time' : 'times'}`) : Date.parse(seasonById.get(spirit.seasonId!)!.endsAt) > now ? text(locale, 'Mùa đang mở', 'Season is open') : text(locale, 'Chưa quay lại', 'Not returned yet')}</span> : null}
          </Link></li> })}</ul></section> : null })}
    {shown < matches.length ? <Button className="button--quiet spirit-more" onClick={() => setShown(shown + PAGE)}>{text(locale, `Xem thêm ${Math.min(PAGE, matches.length - shown)}`, `Show ${Math.min(PAGE, matches.length - shown)} more`)}</Button> : null}
  </div>
}
