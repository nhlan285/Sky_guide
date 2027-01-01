import { useId, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { archive, seasonById } from '../../data/archive/archive'
import { fileUrl, itemIcon } from '../../data/itemIcons/icons'
import { pictureUrl } from '../../data/live/catalog'
import { totalOf } from '../../data/spiritTrees/model'
import type { TreeSpirit } from '../../data/spiritTrees/model'
import { treeSpirits } from '../../data/spiritTrees/trees'
import { spiritRecords, travelingSpiritAt } from '../../data/schedule/travelingSpirits'
import { useLocale } from '../../shared/i18n/useLocale'
import { FittedPicture } from '../../shared/ui/FittedPicture'
import { SearchIcon } from '../../shared/ui/Icons'
import { Button } from '../../shared/ui/primitives'
import { choose, text } from '../almanac/copy'
import type { Pair } from '../almanac/copy'
import { skyDates, useNow } from '../almanac/time'
import { isWholeSpiritPicture } from '../stage/ItemCard'
import { Emblem } from '../stage/OriginPicker'
import { skyVars } from '../stage/skies'
import { stageLink } from '../stage/stageLink'
import { originLabel } from '../stage/words'
import { nodeName, originName } from './copy'
import { liveOriginFor, liveSpiritFor } from './liveLookup'
import { SpiritLinks, spiritUrl } from './SpiritLinks'
import { Costs } from './TreeMarks'

const PAGE = 36
const groups = ['returned', 'waiting', 'realm', 'guide'] as const
type Group = typeof groups[number]
const groupWords: Record<Group, Pair> = {
  returned: ['Từng quay lại', 'Has returned'],
  waiting: ['Chưa quay lại', 'Not returned yet'],
  realm: ['Tinh linh thường và Elder', 'Regular spirits and Elders'],
  guide: ['Người dẫn mùa', 'Season guides'],
}
const plain = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()
/** Newest season first, then the realms in the order the game visits them. */
const origins = [...[...archive.seasons].reverse().map(({ id }) => id), 'isle-of-dawn', 'daylight-prairie', 'hidden-forest', 'valley-of-triumph', 'golden-wasteland', 'vault-of-knowledge']
const originOf = ({ seasonId, realm }: TreeSpirit) => seasonId ?? realm!
const ordered = [...treeSpirits].sort((a, b) => origins.indexOf(originOf(a)) - origins.indexOf(originOf(b)))
/** Items worth a picture when a spirit has no full-body sprite in the live catalogue. */
const showpieces = new Set(['mask', 'hair', 'cape', 'outfit', 'prop', 'head-accessory', 'face-accessory', 'neck-accessory', 'shoes', 'other'])

export function Spirits() {
  const { locale } = useLocale(), id = useId(), now = useNow(60_000), [params, setParams] = useSearchParams(), [shown, setShown] = useState(PAGE)
  const query = params.get('q') ?? '', from = params.get('from') ?? '', group = params.get('group') ?? ''
  const change = (key: string, value: string) => {
    setShown(PAGE)
    setParams(current => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }
  const visits = new Map(spiritRecords(now).map(record => [record.spirit.id, record.visits]))
  const { current, next } = travelingSpiritAt(now)
  const visitingIds = new Set(current?.spiritIds ?? [])
  const groupOf = (spirit: TreeSpirit): Group => spirit.realm ? 'realm' : spirit.kind === 'guide' ? 'guide' : visits.get(spirit.id)?.length ? 'returned' : 'waiting'
  const words = plain(query).split(/\s+/).filter(Boolean)
  const matches = ordered.filter(spirit => {
    if (from && originOf(spirit) !== from) return false
    if (group === 'visiting') { if (!visitingIds.has(spirit.id)) return false }
    else if (group && groupOf(spirit) !== group) return false
    if (!words.length) return true
    const haystack = plain([spirit.name, originName(spirit), ...spirit.trees.flatMap(tree => tree.nodes.flatMap(entry => [nodeName(entry, 'vi'), nodeName(entry, 'en')]))].join(' '))
    return words.every(word => haystack.includes(word))
  })
  const named = [current, next].filter(entry => entry?.spiritIds.length)
  const visible = matches.slice(0, shown)

  return (
    <div className="spirits-page">
      <section className="scene scene--melts search-head">
        <Sky />
        <div className="intro search-head__intro">
          <div className="search-head__title">
            <div>
              <h1 id="page-title" className="title" tabIndex={-1}>{text(locale, 'Cây spirit', 'Spirit trees')}</h1>
              <p>{text(locale, 'Nhận ra spirit bằng hình, rồi mở cây để biết cần bao nhiêu nến.', 'Recognize a spirit by sight, then open its tree to count the candles.')}</p>
            </div>
            <div className="search-head__side">
              <select
                id={`${id}-from`}
                className="search-head__select"
                value={from}
                onChange={event => change('from', event.target.value)}
                aria-label={text(locale, 'Mùa hoặc vùng đất', 'Season or realm')}
              >
                <option value="">{text(locale, 'Mọi mùa và nơi', 'All seasons & realms')}</option>
                {origins.map(value => (
                  <option key={value} value={value}>
                    {originName(seasonById.has(value) ? { seasonId: value, realm: null } : { seasonId: null, realm: value })}
                  </option>
                ))}
              </select>
              <Link className="button button--sky" to={stageLink({ from: matches.length && from ? originName(matches[0]) : undefined })}>
                {text(locale, 'Mở sân khấu mùa', 'Open season stage')}
              </Link>
            </div>
          </div>

          {named.length ? (
            <div className="search-head__visiting">
              {named.map(entry => (
                <p key={entry!.id}>
                  {entry === current ? text(locale, 'Đang ghé:', 'Here now:') : text(locale, 'Sắp tới:', 'Coming:')}{' '}
                  <strong><SpiritLinks ids={entry!.spiritIds} /></strong>, {skyDates(entry!.start, entry!.end, locale)}.
                </p>
              ))}
            </div>
          ) : null}

          <div className="search-head__bar">
            <div className="chips spirit-groups" role="group" aria-label={text(locale, 'Nhóm spirit', 'Spirit group')}>
              <button type="button" aria-pressed={!group} onClick={() => change('group', '')}>{text(locale, 'Tất cả', 'All')}</button>
              {visitingIds.size ? (
                <button type="button" aria-pressed={group === 'visiting'} onClick={() => change('group', group === 'visiting' ? '' : 'visiting')}>
                  {text(locale, 'Đang ghé', 'Visiting')}
                </button>
              ) : null}
              {groups.map(value => (
                <button key={value} type="button" aria-pressed={group === value} onClick={() => change('group', group === value ? '' : value)}>
                  {choose(locale, groupWords[value])}
                </button>
              ))}
            </div>

            <label className="big-find search-head__find" htmlFor={`${id}-query`}>
              <SearchIcon />
              <input
                id={`${id}-query`}
                type="search"
                value={query}
                onChange={event => change('q', event.target.value)}
                placeholder={text(locale, 'Tên spirit hoặc món đồ', 'Spirit or item name')}
                aria-label={text(locale, 'Tên spirit hoặc món đồ', 'Spirit or item name')}
              />
            </label>
          </div>
        </div>
      </section>

      <div className="ground ground--spirits">
        <div className="spirits-status">
          <p role="status">{text(locale, `${matches.length} spirit`, `${matches.length} ${matches.length === 1 ? 'spirit' : 'spirits'}`)}</p>
          {query || from || group ? (
            <Button className="button--quiet" onClick={() => setParams({}, { replace: true })}>
              {text(locale, 'Xóa bộ lọc', 'Clear filters')}
            </Button>
          ) : null}
        </div>

        {!matches.length ? (
          <div className="empty">
            <h2 className="panel-title">{text(locale, 'Chưa thấy spirit nào khớp', 'No spirits match')}</h2>
            <p>{text(locale, 'Thử từ khóa ngắn hơn hoặc bỏ bớt bộ lọc phía trên.', 'Try a shorter keyword or clear the filters above.')}</p>
            <Button className="button--quiet" onClick={() => setParams({}, { replace: true })}>
              {text(locale, 'Xóa bộ lọc', 'Clear filters')}
            </Button>
          </div>
        ) : (
          <div className="shelves">
            {origins.map(originKey => {
              const members = visible.filter(spirit => originOf(spirit) === originKey)
              if (!members.length) return null
              const fullOriginName = originName(members[0])
              const liveOrigin = liveOriginFor(fullOriginName)
              const seasonMeta = seasonById.get(originKey)
              const year = seasonMeta?.startsAt.slice(0, 4)
              const totalInOrigin = ordered.filter(spirit => originOf(spirit) === originKey).length
              const shelfStyle = liveOrigin ? (skyVars(liveOrigin) as CSSProperties) : undefined

              return (
                <section key={originKey} className="scene shelf spirit-origin" style={shelfStyle} aria-labelledby={`${id}-${originKey}`}>
                  <Sky drift={false} towers={false} mist={false} />
                  <div className="shelf__name">
                    {liveOrigin ? <Emblem origin={liveOrigin} /> : null}
                    <h2 id={`${id}-${originKey}`} className="section">
                      {liveOrigin ? originLabel(liveOrigin) : fullOriginName}
                    </h2>
                    <p>
                      {year ? text(locale, `Năm ${year}, `, `${year}, `) : ''}
                      {text(locale, `${totalInOrigin} spirit`, `${totalInOrigin} ${totalInOrigin === 1 ? 'spirit' : 'spirits'}`)}
                    </p>
                  </div>

                  <ul className="shelf__cast spirit-directory">
                    {members.map(spirit => {
                      const tree = spirit.trees.at(-1)
                      const returns = visits.get(spirit.id)?.length ?? 0
                      const live = liveSpiritFor(spirit)
                      const whole = Boolean(live && isWholeSpiritPicture(live))
                      const pictures = !live?.picture
                        ? (tree?.nodes.filter(({ type }) => showpieces.has(type)).map(({ itemId }) => itemIcon(itemId)).filter(icon => icon !== null).slice(-3) ?? [])
                        : []
                      const costs = tree ? totalOf(tree.nodes) : []
                      const visitNote = spirit.kind === 'seasonal'
                        ? returns
                          ? text(locale, `Ghé ${returns} lần`, `Returned ${returns}×`)
                          : seasonMeta && Date.parse(seasonMeta.endsAt) > now
                            ? text(locale, 'Mùa đang mở', 'Season is open')
                            : text(locale, 'Chưa quay lại', 'Not returned yet')
                        : null

                      return (
                        <li key={spirit.id}>
                          <Link to={spiritUrl(spirit.id)}><strong>{spirit.name}</strong>
                            <span className={`shelf__sprite${whole ? ' shelf__sprite--whole' : ''}`} aria-hidden="true">
                              {live?.picture ? (
                                <FittedPicture src={pictureUrl(live.picture, 'cards')} box={whole ? undefined : live.box} alt="" />
                              ) : pictures.length ? (
                                <span className="spirit-directory__pictures">
                                  {pictures.map(icon => <img key={icon.mediaId} src={fileUrl(icon)} alt="" width="56" height="56" loading="lazy" decoding="async" />)}
                                </span>
                              ) : null}
                            </span>
                            {costs.length ? (
                              <small className="shelf__total">
                                <span>{text(locale, 'cả cây', 'tree')}</span> <Costs costs={costs} />
                              </small>
                            ) : null}
                            {visitNote ? <small className="shelf__visit">{visitNote}</small> : null}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        )}

        {shown < matches.length ? (
          <div className="spirits-more-wrap">
            <Button className="button--quiet spirit-more" onClick={() => setShown(shown + PAGE)}>
              {text(locale, `Xem thêm ${Math.min(PAGE, matches.length - shown)} spirit`, `Show ${Math.min(PAGE, matches.length - shown)} more`)}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
