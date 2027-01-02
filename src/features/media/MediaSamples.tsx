import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Sky } from '../../app/scenery/Sky'
import { useLocale } from '../../shared/i18n/useLocale'
import { StatusBadge } from '../../shared/ui/primitives'
import { MediaPreview } from './MediaPreview'
import { originalMediaSamples } from './originalAssets'

const mediaSkyStyle = {
  '--sky-top': '#0e163b',
  '--sky-middle': '#303f82',
  '--sky-low': '#7a7ac4',
  '--sky-glow': '#d7e2f2',
  '--sky-ground': '#464d80',
  '--cloud-light': 'color-mix(in srgb, #d7e2f2 72%, #fff)',
  '--cloud-shade': 'color-mix(in srgb, #303f82 74%, #7a7ac4)',
} as CSSProperties

export function MediaSamples() {
  const vi = useLocale().locale === 'vi', [selected, setSelected] = useState(originalMediaSamples[0].id as string)
  const sample = originalMediaSamples.find(value => value.id === selected) ?? null
  const choices = [
    { id: originalMediaSamples[0].id as string, label: vi ? 'Vẫy tay tự tạo' : 'Original wave' },
    { id: originalMediaSamples[1].id as string, label: vi ? 'Tiếng gọi tự tạo' : 'Original call' },
    { id: 'withheld', label: vi ? 'Mẫu Sky chưa có quyền sử dụng' : 'Sky sample without reuse permission' },
  ]

  return (
    <div className="media-page">
      <section className="scene scene--melts read-head media-head" style={mediaSkyStyle}>
        <Sky />
        <div className="intro">
          <Link className="text-link" to="/hub">← {vi ? 'Về Khám phá' : 'Back to Explore'}</Link>
          <h1 id="page-title" className="title" tabIndex={-1}>{vi ? 'Xem thử chuyển động và tiếng gọi' : 'Motion and call previews'}</h1>
          <p><StatusBadge>{vi ? 'Mẫu tự tạo' : 'Original samples'}</StatusBadge> {vi ? 'Thử một chuyển động hoặc tiếng gọi minh họa. Video và âm thanh Sky chưa được cung cấp khi thiếu dữ liệu hoặc quyền sử dụng.' : 'Try an illustrative motion or call. Sky footage and audio remain unavailable without verified data and reuse rights.'}</p>
          <div className="chips media-chips" role="group" aria-label={vi ? 'Mẫu xem thử' : 'Preview sample'}>
            {choices.map(choice => (
              <button key={choice.id} type="button" aria-pressed={selected === choice.id} onClick={() => setSelected(choice.id)}>
                {choice.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="ground reading reading--wide">
        <div className="input-field media-selector visually-hidden">
          <label htmlFor="media-sample">{vi ? 'Mẫu xem thử' : 'Preview sample'}</label>
          <select id="media-sample" value={selected} onChange={event => setSelected(event.target.value)}>
            {choices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </div>
        <MediaPreview key={selected} sample={sample} />
      </div>
    </div>
  )
}
