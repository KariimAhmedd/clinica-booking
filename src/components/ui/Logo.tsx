interface LogoMarkProps {
  size?: number
}

/** Clinica's mark: an open C with a dot at its centre, like a clock face. Flat, one colour. */
export function LogoMark({ size = 20 }: LogoMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path
        d="M15.6 5.2A7.2 7.2 0 1 0 15.6 14.8"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="10" cy="10" r="2" fill="var(--accent)" />
    </svg>
  )
}
