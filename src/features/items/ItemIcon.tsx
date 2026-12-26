import { useState } from 'react'
import { fileUrl, itemIcon } from '../../data/itemIcons/icons.ts'
import type { Category } from '../../data/itemLookup/model.ts'
import { CategoryGlyph } from './CategoryGlyph.tsx'

/** The in-game icon; a plain category mark stands in when no source ties an icon to the item. */
export function ItemIcon({ itemId, category, eager = false }: { itemId: string; category: Category; eager?: boolean }) {
  const [failed, setFailed] = useState(false), icon = itemIcon(itemId)
  return <span className="item-icon">
    {icon && !failed ? <img src={fileUrl(icon)} alt="" width="300" height="300" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} /> : <CategoryGlyph category={category} />}
  </span>
}
