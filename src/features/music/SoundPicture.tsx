import { useState } from 'react'
import { assetUrl } from './catalog.ts'

/** The first picture that loads, or a plain mark of our own. */
export function SoundPicture({ hashes, size, className }: { hashes: readonly (string | null)[]; size: 'thumbnails' | 'cards'; className: string }) {
  const [failed, setFailed] = useState<readonly string[]>([])
  const hash = hashes.find((value): value is string => value !== null && !failed.includes(value))
  return <span className={className}>
    {hash ? <img src={assetUrl(hash, size)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed([...failed, hash])} />
      : <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2"><path d="M32 8 56 32 32 56 8 32Z" /><circle cx="32" cy="32" r="12" /></svg>}
  </span>
}
