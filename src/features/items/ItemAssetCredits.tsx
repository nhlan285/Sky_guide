import type { ItemAsset } from '../../data/itemLookup/assets.ts'
import { filePageUrl } from '../../data/itemIcons/icons.ts'
import type { WikiFile } from '../../data/itemIcons/model.ts'
import { useLocale } from '../../shared/i18n/useLocale'
import { itemCopy } from './copy.ts'

const plain = (value: string) => value.replace(/<[^>]*>/g, '').slice(0, 1200)
export function ItemAssetCredits({ assets, files = [] }: { assets: ItemAsset[]; files?: WikiFile[] }) {
  const { locale } = useLocale()
  const copy = itemCopy[locale]
  if (!assets.length && !files.length) return null
  return <details className="item-media-sources"><summary>{copy.imageCredit} · Sky Wiki ({assets.length + files.length})</summary>
    <p>{copy.mediaPermission}</p>
    <ul>{files.map(file => <li key={file.mediaId}><a href={filePageUrl(file)}>{file.file} ↗</a><p>{file.uploader ?? copy.unknown} · unknown</p></li>)}{assets.map(image => <li key={image.mediaId}><a href={image.filePageUrl}>{image.sourceFilename} ↗</a>
      <p>{image.credit ?? copy.unknown} · {image.rightsStatus}</p>
      {Object.entries({ ...image.licenseMetadata, ...image.creditMetadata }).map(([key, entry]) => typeof entry.value === 'string' ? <p key={key}>{key}: {plain(entry.value)}</p> : null)}
      <a href={image.sourcePageUrl}>{copy.sources} ↗</a>
    </li>)}</ul>
  </details>
}
