export function SearchIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.5 15.5 20.5 20.5" />
    </svg>
  )
}

export function CandleIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon icon--solid ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1.5c2.3 2.7 3 4.2 3 5.6a3 3 0 0 1-6 0c0-1.4.7-2.9 3-5.6ZM9 11.5h6V21a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 21Z" />
    </svg>
  )
}

export function CloseIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function SkyThemeIcon({ phase, className = '' }: { phase: 'daylight' | 'sunset' | 'night'; className?: string }) {
  if (phase === 'daylight') {
    return (
      <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" />
      </svg>
    )
  }
  if (phase === 'sunset') {
    return (
      <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 17h18M7 17a5 5 0 0 1 10 0M12 5v3M5.5 9.5 7.5 11.5M18.5 9.5 16.5 11.5" />
      </svg>
    )
  }
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M19.5 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9.5 10Z" />
    </svg>
  )
}

export function ExploreIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 5V8M4.5 8.5 6.5 10.5M19.5 8.5 17.5 10.5" />
    </svg>
  )
}

export function SeasonsIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3 17C5 9 8.5 6 12 6s7 3 9 11M12 2.8l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1ZM5 20.5h14" />
    </svg>
  )
}

export function ItemsIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M9 4.5 4 20h16L15 4.5M9 4.5q3 2.5 6 0M9.5 11q2.5 2 5 0" />
    </svg>
  )
}

export function WardrobeIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 8V6.8a1.9 1.9 0 1 1 1.9-1.9M12 8 3.5 15.5c-.8.8-.3 2 .8 2h15.4c1.1 0 1.6-1.2.8-2Z" />
    </svg>
  )
}

export function CalendarIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4.5 6.5h15v13h-15ZM4.5 10.5h15M8.5 4v4M15.5 4v4M13.8 13.2a2.5 2.5 0 1 0 1.8 3.4 2.2 2.2 0 0 1-1.8-3.4Z" />
    </svg>
  )
}

export function UndoIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 8H4v4M4.5 11.5A7.5 7.5 0 1 1 7 17.5" />
    </svg>
  )
}

export function SparkleIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7ZM19 3l.6 1.9L21.5 5.5l-1.9.6L19 8l-.6-1.9-1.9-.6 1.9-.6Z" />
    </svg>
  )
}

export function TrashIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />
    </svg>
  )
}

export function FlipIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" />
    </svg>
  )
}

export function DiceIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 5h14v14H5ZM9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" />
    </svg>
  )
}

export function BookmarkIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 4h10v16l-5-3.8L7 20Z" />
    </svg>
  )
}

export function ShareIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 15V3.5M8 7l4-3.5L16 7M5 12.5v8h14v-8" />
    </svg>
  )
}

export function DownloadIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 4v11.5M8 12l4 3.5 4-3.5M5 20h14" />
    </svg>
  )
}

export function SoundIcon({ on, className = '' }: { on: boolean; className?: string }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 10h3.5L13 6v12l-4.5-4H5Z" />
      {on
        ? <path d="M16.5 9.2a4.2 4.2 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4" />
        : <path d="M16.5 9.5l4 5M20.5 9.5l-4 5" />}
    </svg>
  )
}
