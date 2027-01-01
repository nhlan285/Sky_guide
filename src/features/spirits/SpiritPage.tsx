import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { seasonById } from '../../data/archive/archive'
import { inCatalogue } from '../../data/itemIcons/icons'
import { paymentOf } from '../../data/spiritTrees/model'
import type { TreeNode, TreeSpirit } from '../../data/spiritTrees/model'
import { priceCorrections, treeSourceUrl, treeSpiritById, treesManifest } from '../../data/spiritTrees/trees'
import { spiritRecords, travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { useLocale } from '../../shared/i18n/useLocale'
import { SectionCard } from '../../shared/ui/primitives'
import { AuthorityBadge } from '../almanac/TimelineList'
import { choose, kindCopy, text } from '../almanac/copy'
import { Countdown, skyDates, useNow } from '../almanac/time'
import { stageLink } from '../stage/stageLink'
import { costText, kindWords, nodeName, originName, paymentWords } from './copy'
import { SpiritTree } from './SpiritTree'
import { Costs } from './TreeMarks'

function ItemTable({ spirit }: { spirit: TreeSpirit }) {
  const { locale } = useLocale(), trees = [...spirit.trees].reverse()
  const rows = new Map<string, TreeNode>()
  for (const tree of trees) for (const entry of tree.nodes) if (!rows.has(entry.itemId)) rows.set(entry.itemId, entry)
  const heading = { return: text(locale, 'Khi quay lại', 'When it returns'), seasonal: text(locale, 'Trong mùa', 'In its season'), standard: text(locale, 'Giá', 'Price') }
  return <table className="spirit-items"><thead><tr><th scope="col">{text(locale, 'Món', 'Item')}</th>{trees.map(({ variant }) => <th scope="col" key={variant}>{heading[variant]}</th>)}</tr></thead>
    <tbody>{[...rows.values()].map(row => <tr key={row.itemId}><th scope="row">{inCatalogue(row.itemId) ? <Link to={`/items/${row.itemId}`}>{nodeName(row, locale)}</Link> : nodeName(row, locale)}</th>
      {trees.map(tree => { const entry = tree.nodes.find(value => value.itemId === row.itemId), payment = entry && paymentOf(entry, tree, spirit.kind)
        return <td key={tree.variant}>{!entry ? '—' : payment === 'price' ? <><Costs costs={entry.costs} />{entry.seasonPass ? ` ${text(locale, 'vé mùa', 'pass')}` : ''}</> : choose(locale, paymentWords[payment as keyof typeof paymentWords])}</td> })}</tr>)}</tbody></table>
}

export function SpiritPage() {
  const { locale } = useLocale(), { id = '' } = useParams(), [params] = useSearchParams(), now = useNow(60_000)
  const spirit = treeSpiritById.get(id), name = spirit?.name ?? text(locale, 'Không tìm thấy spirit', 'Spirit not found')
  useEffect(() => { document.title = `${name} | Sky Guide` }, [name])

  if (!spirit) {
    return (
      <div className="spirit-page">
        <section className="scene scene--melts read-head">
          <Sky />
          <div className="intro">
            <h1 id="page-title" className="title" tabIndex={-1}>{name}</h1>
          </div>
        </section>
        <div className="ground ground--spirit">
          <Link className="button button--glow" to="/spirits">{text(locale, 'Xem mọi spirit', 'See every spirit')}</Link>
        </div>
      </div>
    )
  }

  const visits = spiritRecords(now).find(record => record.spirit.id === id)?.visits ?? []
  const last = visits.at(-1), { current, next } = travelingSpiritAt(now)
  const here = current?.spiritIds.includes(id) ? current : null, coming = next?.spiritIds.includes(id) ? next : null
  const wanted = params.get('item'), preselected = wanted && spirit.trees.some(tree => tree.nodes.some(({ itemId }) => itemId === wanted)) ? wanted : undefined
  const corrections = priceCorrections.filter(({ itemId }) => spirit.trees.some(tree => tree.nodes.some(entry => entry.itemId === itemId)))
  const year = spirit.seasonId ? seasonById.get(spirit.seasonId)?.startsAt.slice(0, 4) : undefined

  const header = (
    <>
      <Link className="tree__back" to="/spirits">← {text(locale, 'Mọi spirit', 'Every spirit')}</Link>
      <h1 id="page-title" className="title" tabIndex={-1}>{name}</h1>
      <p className="tree__origin">
        {spirit.seasonId ? <Link to={`/spirits?from=${spirit.seasonId}`}>{originName(spirit)}</Link> : <Link to={`/spirits?from=${spirit.realm}`}>{originName(spirit)}</Link>}
        {year ? `, ${year}` : ''} · {choose(locale, kindWords[spirit.kind])}
      </p>
      <p className="tree__status">
        {here ? <strong><Countdown key={here.end} to={here.end!} prefix={text(locale, 'Đang ghé, còn', 'Here now, leaves in')} /></strong>
          : coming ? <strong><Countdown key={coming.start} to={coming.start} prefix={text(locale, 'Tới sau', 'Arrives in')} /></strong>
            : last ? text(locale, `Đã quay lại ${visits.length} lần, gần nhất ${skyDates(last.start, last.end, locale)}.`, `Returned ${visits.length} ${visits.length === 1 ? 'time' : 'times'}, most recently ${skyDates(last.start, last.end, locale)}.`)
              : spirit.kind === 'seasonal' ? text(locale, 'Chưa quay lại lần nào.', 'Has not returned yet.') : null}
      </p>
    </>
  )

  const below = (
    <div className="spirit-sections">
      <div className="spirit-sections__bar">
        <Link className="button button--quiet" to={stageLink({ who: name, from: originName(spirit) })}>
          {text(locale, 'Xem trên sân khấu mùa', 'See on the season stage')}
        </Link>
      </div>

      {spirit.trees.length ? <SectionCard id="spirit-items" title={text(locale, 'Các món và giá', 'Items and prices')}><ItemTable spirit={spirit} /></SectionCard> : null}

      {spirit.seasonId ? (
        <SectionCard id="spirit-visits" title={text(locale, 'Các lần quay lại', 'Visits')}>
          {visits.length ? (
            <ul className="visit-list">
              {[...visits].reverse().map(visit => (
                <li key={visit.id}>
                  <span>{skyDates(visit.start, visit.end, locale)}</span>{' '}
                  <span>{choose(locale, kindCopy[visit.kind])}</span>{' '}
                  <a href={visit.sourceUrl} target="_blank" rel="noopener noreferrer">
                    <AuthorityBadge entry={visit} />
                    <span className="visually-hidden">{text(locale, 'Mở nguồn của', 'Open the source for')} {name}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>{text(locale, 'Chưa có lần quay lại nào được ghi nhận.', 'No visit is on record.')}</p>
          )}
          <p><Link to="/traveling-spirits">{text(locale, 'Lịch Traveling Spirit', 'Traveling Spirit schedule')}</Link></p>
        </SectionCard>
      ) : null}

      <SectionCard id="spirit-source" title={text(locale, 'Nguồn giá', 'Where the prices come from')}>
        <p>{text(locale, 'Cây và giá do cộng đồng ghi lại, không phải dữ liệu chính thức. Giá khi quay lại là của lần gần nhất được ghi nhận; game có thể đổi ở lần sau.', 'Trees and prices are recorded by the community and are not official data. Returning prices are from the latest recorded visit; the game may change them next time.')}</p>
        {corrections.map(({ itemId, variant, costs, sourceUrl }) => (
          <p key={itemId}>
            {nodeName(spirit.trees.find(tree => tree.variant === variant)!.nodes.find(entry => entry.itemId === itemId)!, locale)}:{' '}
            {text(locale, `nguồn chính ghi khác, ở đây dùng ${costText(costs, locale)} theo`, `the main source lists another amount; this page uses ${costText(costs, locale)}, from the`)}{' '}
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer">Sky Wiki</a>.
          </p>
        ))}
        <p>
          <a className="text-link" href={treeSourceUrl(spirit.path)} target="_blank" rel="noopener noreferrer">
            ThatSkyApplication, {treesManifest.source.revision.slice(0, 7)} ↗
          </a>{' '}
          <a className="text-link" href="/licenses/sky-spirit-trees.txt">{text(locale, 'Giấy phép MIT', 'MIT license')}</a>
        </p>
      </SectionCard>
    </div>
  )

  if (!spirit.trees.length) {
    return (
      <div className="spirit-page">
        <section className="scene scene--melts read-head">
          <Sky />
          <div className="intro">{header}</div>
        </section>
        <div className="ground ground--spirit">
          <p>{text(locale, 'Nguồn chưa có cây của spirit này.', 'The source has no tree for this spirit.')}</p>
          {below}
        </div>
      </div>
    )
  }

  return (
    <div className="spirit-page">
      <SpiritTree key={`${id}${preselected ?? ''}`} spirit={spirit} now={now} preselected={preselected} stage header={header} below={below} />
    </div>
  )
}
