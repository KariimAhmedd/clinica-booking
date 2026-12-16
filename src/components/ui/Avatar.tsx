import { useState } from 'react'
import styles from './Avatar.module.css'

interface AvatarProps {
  name: string
  src: string | null
  size?: 'sm' | 'md' | 'lg'
}

function initialsOf(name: string): string {
  const words = name
    .replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

/** Doctor photo with an initials fallback when there is none or it fails to load. Decorative: the name is always next to it. */
export function Avatar({ name, src, size = 'md' }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const className = `${styles.avatar} ${styles[size]}`

  if (!src || failed) {
    return (
      <span className={`${className} ${styles.fallback}`} aria-hidden="true">
        {initialsOf(name)}
      </span>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}
