import { instruments } from './catalog.ts'
import type { MusicItem } from './catalog.ts'
import type { musicCopy, PickerGroup } from './copy.ts'
import { recipeFor } from './recipes.ts'
import type { Family } from './recipes.ts'
import { SoundPicture } from './SoundPicture.tsx'

const groupOf: Record<Family, PickerGroup> = { plucked: 'strings', struck: 'keys', bell: 'keys', handpan: 'keys', blown: 'winds', bowed: 'bowed', voice: 'bowed', drum: 'drums' }
const groups = (['strings', 'keys', 'winds', 'bowed', 'drums'] as const).map(id => ({ id, items: instruments.filter(item => groupOf[recipeFor(item.name).family] === id) })).filter(group => group.items.length)

export function InstrumentPicker({ id, copy, selected, open, onPick, onDone }: {
  id: string
  copy: (typeof musicCopy)['vi']
  selected: MusicItem
  open: boolean
  onPick: (item: MusicItem) => void
  /** A pointer chose something; arrow keys only move through the list. */
  onDone: () => void
}) {
  return <div id={id} role="radiogroup" aria-labelledby={`${id}-title`} className={`music-picker${open ? ' is-open' : ''}`}>
    <h2 id={`${id}-title`}>{copy.choose}</h2>
    {groups.map(group => <div key={group.id} role="group" aria-labelledby={`music-group-${group.id}`}>
      <h3 id={`music-group-${group.id}`}>{copy.groups[group.id]}</h3>
      <div className="music-picker__items">{group.items.map(item => <label key={item.id} onClick={event => { if (event.detail > 0) onDone() }}>
        <input type="radio" name="instrument" value={item.id} checked={item === selected} onChange={() => onPick(item)} />
        <SoundPicture hashes={[item.icon, item.picture]} size="thumbnails" className="item-icon" />
        <span lang="en">{item.name}</span>
      </label>)}</div>
    </div>)}
  </div>
}
