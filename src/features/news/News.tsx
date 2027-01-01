import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { filterReviewedNews, reviewedNews } from '../../data/news/reviewedNews'
import type { NewsKind } from '../../data/news/reviewedNews'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, StatusBadge, TextInput } from '../../shared/ui/primitives'

export function News() {
  const { locale } = useLocale(), vi = locale === 'vi', id = useId()
  const [query, setQuery] = useState(''), [kind, setKind] = useState<NewsKind | 'all'>('all')
  const entries = filterReviewedNews(query, kind)
  return (
    <div className="news-page">
      <section className="scene scene--melts read-head">
        <Sky />
        <div className="intro">
          <Link className="text-link" to="/hub">← {vi ? 'Về Khám phá' : 'Back to Explore'}</Link>
          <h1 id="page-title" className="title" tabIndex={-1}>{vi ? 'Tin chính thức' : 'Official news'}</h1>
          <p>{vi ? 'Mỗi bài đều dẫn về trang gốc và ghi ngày đối chiếu.' : 'Every post links to the original page and notes when it was reviewed.'}</p>
        </div>
      </section>

      <div className="ground reading">
        <div className="reading__main">
          <div className="news-filters">
            <TextInput id={`${id}-query`} type="search" label={vi ? 'Tìm tiêu đề, phiên bản hoặc nền tảng' : 'Search title, version or platform'} value={query} onChange={event => setQuery(event.target.value)} />
            <div className="input-field">
              <label htmlFor={`${id}-kind`}>{vi ? 'Loại tin' : 'News type'}</label>
              <select id={`${id}-kind`} value={kind} onChange={event => setKind(event.target.value as NewsKind | 'all')}>
                <option value="all">{vi ? 'Tất cả' : 'All'}</option>
                <option value="announcement">{vi ? 'Thông báo' : 'Announcements'}</option>
                <option value="patch-note">{vi ? 'Ghi chú cập nhật' : 'Patch notes'}</option>
              </select>
            </div>
          </div>

          {!entries.length ? (
            <div className="empty" role="status">
              <p>{vi ? 'Không có tin phù hợp.' : 'No matching news.'}</p>
              <Button className="button--quiet" onClick={() => { setQuery(''); setKind('all') }}>{vi ? 'Xóa bộ lọc' : 'Clear filters'}</Button>
            </div>
          ) : (
            <div>
              {entries.map(entry => (
                <article key={entry.id} id={`reviewed-news-${entry.id}`} className="story">
                  <time dateTime={entry.date.value}>{entry.date.value}</time>{' '}
                  <StatusBadge tone="info">{vi ? 'Chính thức · mẫu đã lưu' : 'Official · saved sample'}</StatusBadge>
                  <h2>
                    <a href={entry.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{entry.title} ↗</a>
                  </h2>
                  <p>{entry.source.attribution} · {entry.dateMeaning === 'release' ? (vi ? 'Ngày phát hành trong tiêu đề' : 'Heading release date') : (vi ? 'Ngày bài' : 'Article date')}{entry.version ? ` · ${vi ? 'Phiên bản' : 'Version'} ${entry.version} (${entry.platforms.join(', ')})` : ''}</p>
                  {entry.summaryOwnWords ? (
                    <>
                      <p lang="en">{entry.summaryOwnWords}</p>
                      <p className="section-note">{vi ? 'Tóm tắt tự viết bằng tiếng Anh theo bản đã đối chiếu; không xác nhận tình trạng hiện tại.' : 'Original English summary of the reviewed snapshot; current availability is not verified.'}</p>
                    </>
                  ) : null}
                  <div className="story__links">
                    <a className="text-link" href={entry.source.sourceUrl!} target="_blank" rel="noopener noreferrer">{vi ? 'Đọc nguồn gốc' : 'Read original source'} ↗</a>
                    {entry.kind === 'announcement' ? <Link className="text-link" to="/events">{vi ? 'Xem các mốc đã đối chiếu' : 'View reviewed schedule entries'}</Link> : null}
                  </div>
                  <p className="section-note">{vi ? 'Đối chiếu lần cuối' : 'Last reviewed'}: {new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.source.retrievedAt))} · UTC. {vi ? 'Revision nguồn chưa rõ.' : 'Source revision unknown.'}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside aria-label={vi ? 'Nguồn tin' : 'Source note'}>
          <h2>{vi ? 'Nguồn' : 'Sources'}</h2>
          <p>{vi ? `thatskygame.com · ${reviewedNews.length} bài đã đối chiếu thủ công. Tin được chọn bằng tay nên có thể thiếu bài mới nhất.` : `thatskygame.com · ${reviewedNews.length} manually reviewed posts. Posts are selected by hand, so the newest one may be missing.`}</p>
          <p>{vi ? 'Bài gốc có thể đã được sửa sau lần đối chiếu cuối.' : 'The original post may have changed since it was last reviewed.'}</p>
        </aside>
      </div>
    </div>
  )
}
