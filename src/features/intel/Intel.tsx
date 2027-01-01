import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { publishedIntel } from '../../data/intel/intel'
import type { IntelStatus } from '../../data/intel/model'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard } from '../../shared/ui/primitives'
import { text } from '../almanac/copy'
import { IntelCard } from './IntelCard'

const channels = [
  ['Discord', 'https://discord.com/invite/thatskygame'], ['thatskygame.com', 'https://www.thatskygame.com/news/'],
  ['Patch notes', 'https://thatgamecompany.helpshift.com/hc/en/17-sky-children-of-the-light/section/110-patch-notes/'], ['Instagram', 'https://www.instagram.com/thatskygame/'],
] as const

export function Intel() {
  const { locale } = useLocale(), [status, setStatus] = useState<IntelStatus | 'all'>('all')
  const records = publishedIntel.filter(record => status === 'all' || record.status === status)
  const filters: [IntelStatus | 'all', string][] = [
    ['all', text(locale, 'Tất cả', 'All')],
    ['confirmed', text(locale, 'Đã xác nhận', 'Confirmed')],
    ['unconfirmed', text(locale, 'Rò rỉ', 'Leaks')],
    ['debunked', text(locale, 'Đã bác bỏ', 'Debunked')],
  ]

  return (
    <div className="almanac-page">
      <section className="scene scene--melts read-head read-head--warn">
        <Sky />
        <div className="intro">
          <Link className="text-link" to="/events">← {text(locale, 'Lịch Sky', 'Sky calendar')}</Link>
          <h1 id="page-title" className="title" tabIndex={-1}>{text(locale, 'Tin nhanh và tin rò rỉ', 'Quick news and leaks')}</h1>
          <p>{text(locale, 'Tin từ Discord và Instagram, có người đọc và duyệt trước khi đăng. Tin rò rỉ luôn mang nhãn chưa xác nhận và được che lại cho đến khi bạn mở.', 'News from Discord and Instagram, read and approved by a person before it appears. Leaks always say unconfirmed and stay covered until you open them.')}</p>
        </div>
      </section>

      <div className="ground reading">
        <div className="reading__main">
          {publishedIntel.length ? (
            <div className="filter-row" role="group" aria-label={text(locale, 'Lọc theo trạng thái', 'Filter by status')}>
              {filters.map(([value, label]) => (
                <Button key={value} className="button--quiet" aria-pressed={status === value} onClick={() => setStatus(value)}>{label}</Button>
              ))}
            </div>
          ) : null}

          {publishedIntel.length ? (
            <SectionCard id="intel-list" title={text(locale, 'Đã duyệt', 'Approved')}>
              {records.length ? records.map(record => <IntelCard key={record.id} record={record} />) : <p>{text(locale, 'Không có tin nào ở trạng thái này.', 'No news has this status.')}</p>}
            </SectionCard>
          ) : null}

          <SectionCard id="intel-channels" title={text(locale, 'Kênh để theo dõi', 'Channels to follow')}>
            {publishedIntel.length ? null : <p>{text(locale, 'Chưa có tin nào được duyệt. Trong lúc chờ, đây là những nơi có tin sớm nhất.', 'Nothing has been approved yet. Until then, these are the earliest sources.')}</p>}
            <ul className="channel-list">{channels.map(([name, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{name}</a></li>)}</ul>
            <p>{text(locale, 'Theo Sky Wiki, gợi ý về Traveling Spirit thường xuất hiện ở kênh #news trên Discord đầu tháng, và tên spirit được công bố khoảng 36 giờ trước khi tới.', 'According to the Sky Wiki, Traveling Spirit hints usually appear in the Discord #news channel early in the month, and the spirit is named about 36 hours before it arrives.')}</p>
          </SectionCard>
        </div>

        <aside id="intel-rules" aria-label={text(locale, 'Cách duyệt tin', 'How news is approved')}>
          <h2>{text(locale, 'Cách duyệt tin', 'How news is approved')}</h2>
          <ul>
            <li>{text(locale, 'Không tự đăng: mỗi tin cần một người duyệt và viết lại bằng lời của mình.', 'Nothing is posted automatically: a person approves each item and writes it in their own words.')}</li>
            <li>{text(locale, 'Tin cộng đồng chỉ chuyển thành đã xác nhận khi có liên kết chính thức.', 'Community news becomes confirmed only with an official link.')}</li>
            <li>{text(locale, 'Không đăng lại ảnh hoặc video rò rỉ.', 'Leaked images and videos are not reposted.')}</li>
            <li>{text(locale, 'Tin sai được sửa, bác bỏ hoặc gỡ, và lần thay đổi được ghi lại.', 'Wrong news is corrected, debunked or removed, and the change is recorded.')}</li>
          </ul>
        </aside>
      </div>
    </div>
  )
}
