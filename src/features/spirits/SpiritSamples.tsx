import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CurrencyAmount } from '../../data/core/index.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { Button, SectionCard, StatusBadge, TextInput } from '../../shared/ui/primitives'
import { estimateSourcePath, sampleAttribution, sampleLicenseNote, sourceNodeKey, sourceTree, treeSample, treeSourceUrl } from './sourceSamples'

const vi = {
  tree: 'Cây spirit', visits: 'Traveling Spirit', back: 'Về Khám phá', scope: 'Mẫu đã đối chiếu nguồn · 05/10/2026',
  treeNote: 'Cây của một spirit, gồm 10 món đã đối chiếu với Wiki. Đây là bản mẫu: các spirit khác chưa có, và giá trong game có thể đã đổi.',
  query: 'Tìm trong mẫu spirit', empty: 'Không có mẫu phù hợp. Xóa nội dung tìm kiếm để xem lại.',
  select: 'Chọn món muốn mở', needs: 'Cần mở trước', root: 'Không cần mở món khác trước', unknown: 'Chưa rõ giá', free: 'Miễn phí theo nguồn',
  total: 'Ước tính đường mở khóa', choose: 'Chọn ít nhất một món để xem phải mở những gì và tốn bao nhiêu.',
  subtotal: 'Phần chi phí đã biết', partial: 'Chưa phải tổng giá. Còn món chưa rõ giá:', included: 'Các món phải mở, mỗi món tính một lần', clear: 'Bỏ chọn tất cả',
  conditions: 'Việc cần làm trước', foreign: 'Các món này chưa nối với trang tra cứu item.',
  source: 'Nguồn và phạm vi', sourceLink: 'Xem bản nguồn đã ghim',
  failure: 'Không thể tính từ mẫu này. Lựa chọn được giữ nguyên.',
}
const en: typeof vi = {
  tree: 'Spirit tree', visits: 'Traveling Spirit', back: 'Back to Explore', scope: 'Source-reviewed sample · 2026-10-05',
  treeNote: 'The tree of one spirit, with 10 items checked against the Wiki. This is a sample: other spirits are not here yet, and prices in the game may have changed.',
  query: 'Search spirit samples', empty: 'No matching sample. Clear your search to return.',
  select: 'Choose items to unlock', needs: 'Requires', root: 'No other item needed first', unknown: 'Price unknown', free: 'Free according to source',
  total: 'Unlock path estimate', choose: 'Choose at least one item to see what it requires and costs.',
  subtotal: 'Known cost subtotal', partial: 'This is not the full price. Items with an unknown price:', included: 'Items to unlock, each counted once', clear: 'Clear selection',
  conditions: 'Before you start', foreign: 'These items are not linked to the item lookup yet.',
  source: 'Source and scope', sourceLink: 'Open pinned source',
  failure: 'This sample could not be calculated. Your selection is kept.',
}

// Plain names for the source's shorthand: [Vietnamese, English].
const nodeWords: Record<string, [string, string]> = {
  emote: ['Biểu cảm', 'Emote'], hair: ['Tóc', 'Hair'], spell: ['Phép', 'Spell'], heart: ['Tim', 'Heart'], wing: ['Ánh sáng cánh', 'Winged light'], outfit: ['Trang phục', 'Outfit'],
}
const currencyWords: Record<string, [string, string]> = { C: ['nến', 'candles'], H: ['tim', 'hearts'], AC: ['nến thăng hoa', 'ascended candles'] }
const conditionWords: Record<string, string> = { 'Relive spirit memory': 'Xem lại ký ức của spirit', 'Return spirit at realm temple': 'Đưa spirit về đền của vùng đất' }

export function SpiritSamples() {
  const isVi = useLocale().locale === 'vi'
  const copy = isVi ? vi : en
  const word = (words: Record<string, [string, string]>, key: string) => words[key]?.[isVi ? 0 : 1] ?? key
  const nodeName = (nodeId: string) => {
    const label = sourceTree.nodes.find(node => node.id === nodeId)?.label ?? ''
    const [, kind = label, level = ''] = /^([a-z]+)(\d*)/i.exec(label) ?? []
    const name = word(nodeWords, kind.toLowerCase())
    return `${name}${kind.toLowerCase() === 'emote' && level ? ` ${isVi ? 'cấp' : 'level'} ${level}` : ''} (${sourceNodeKey(nodeId)})`
  }
  const price = (costs: readonly CurrencyAmount[]) => costs.map(cost => `${cost.amount} ${word(currencyWords, cost.sourceCurrencyLabel ?? '')}`).join(' + ')
  const id = useId()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const name = treeSample.spiritName
  const visible = name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  const estimate = selected.length ? estimateSourcePath(selected) : null
  const required = new Set(estimate?.valid ? estimate.value.includedNodeIds : [])

  return <div className="information-page spirit-samples">
    <Link className="text-link" to="/hub">← {copy.back}</Link>
    <div className="page-intro"><h1 id="page-title" tabIndex={-1}>{copy.tree}</h1>
      <StatusBadge tone="info">{copy.scope}</StatusBadge><p>{copy.treeNote}</p>
    </div>
    <nav className="spirit-sample-nav" aria-label={copy.tree}><Link className="button button--quiet" to="/spirits">{copy.tree}</Link><Link className="button button--quiet" to="/traveling-spirits">{copy.visits}</Link></nav>
    <TextInput id={`${id}-query`} label={copy.query} type="search" value={query} onChange={event => setQuery(event.target.value)} />
    {!visible ? <p role="status">{copy.empty}</p> : <>
      <SectionCard id="spirit-tree-sample" title={name}>
        <fieldset className="spirit-node-list"><legend>{copy.select}</legend>
          {sourceTree.nodes.map(node => <label className={`spirit-node${required.has(node.id) ? ' is-required' : ''}`} key={node.id}>
            <input type="checkbox" checked={selected.includes(node.id)} onChange={event => { const checked = event.target.checked; setSelected(current => checked ? [...current, node.id] : current.filter(value => value !== node.id)) }} />
            <span><strong>{nodeName(node.id)}</strong><span className="spirit-node-detail">{node.parentNodeIds.length ? `${copy.needs}: ${node.parentNodeIds.map(nodeName).join(', ')}` : copy.root}</span>
              <span className="spirit-node-detail">{node.costStatus === 'unknown' ? copy.unknown : node.costStatus === 'free' ? copy.free : price(node.costs)}</span></span>
          </label>)}
        </fieldset>
        <Button className="button--quiet" disabled={!selected.length} onClick={() => setSelected([])}>{copy.clear}</Button>
        <p className="section-note">{copy.foreign}</p>
      </SectionCard>
      <SectionCard id="spirit-path-estimate" title={copy.total}>
        <div role="status" aria-live="polite">{!estimate ? <p>{copy.choose}</p> : !estimate.valid ? <p>{copy.failure}</p> : <>
          <h3>{copy.subtotal}</h3><p className="spirit-subtotal">{price(estimate.value.knownSubtotal) || '—'}</p>
          {!estimate.value.complete ? <p>{copy.partial} {estimate.value.missingCostNodeIds.map(nodeName).join(', ')}</p> : null}
          <p>{copy.included}: {estimate.value.includedNodeIds.map(nodeName).join(', ')}</p>
        </>}</div>
        <h3>{copy.conditions}</h3><ul>{treeSample.externalUnlockConditions.map(condition => <li key={condition}>{isVi ? conditionWords[condition] ?? condition : condition}</li>)}</ul>
      </SectionCard>
    </>}
    <SectionCard id="spirit-sample-source" title={copy.source}>
      <p>{sampleAttribution}</p><a className="text-link" href={treeSourceUrl} target="_blank" rel="noopener noreferrer">{copy.sourceLink} ↗</a>
      <p className="section-note">{sampleLicenseNote}</p>
    </SectionCard>
  </div>
}
