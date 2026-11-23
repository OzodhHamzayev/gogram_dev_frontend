import { useState } from 'react'
import type { CSSProperties } from 'react'

interface AvatarProps {
  person: { displayName: string; avatarUrl?: string | null }
  size?: number
  className?: string
}

export function Avatar({ person, size = 44, className = '' }: AvatarProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const initials = person.displayName.trim().split(/\s+/).slice(0, 2).map((name) => name[0]?.toUpperCase()).join('')
  const tone = (person.displayName.codePointAt(0) ?? 0) % 4
  return (
    <span className={`avatar avatar--${tone} ${className}`} style={{ '--avatar-size': `${size}px` } as CSSProperties} aria-hidden="true">
      {person.avatarUrl && person.avatarUrl !== brokenUrl
        ? <img src={person.avatarUrl} alt="" onError={() => setBrokenUrl(person.avatarUrl ?? null)} />
        : initials}
    </span>
  )
}
