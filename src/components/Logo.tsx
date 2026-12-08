interface LogoProps {
  size?: number
  showWordmark?: boolean
  showTagline?: boolean
}

export function Logo({ size = 36, showWordmark = true, showTagline = false }: LogoProps) {
  return (
    <span className="logo">
      <span className="logo-mark" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" role="img" aria-label="PaisaLeaf logo">
          <path
            d="M32 12c11.5 5.3 18 13.8 18 24.1C50 46.3 42.9 53 32 53S14 46.3 14 36.1C14 25.8 20.5 17.3 32 12Z"
            fill="currentColor"
          />
          <path
            d="M32 20.5v25M32 32c5.2-.9 9.1-3.7 11.3-8.2M32 40.5c-5.2-.9-8.6-3.7-10.8-8.2"
            fill="none"
            stroke="var(--logo-mark-bg)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {showWordmark && (
        <span className="logo-text">
          <span className="logo-word">PaisaLeaf</span>
          {showTagline && <span className="logo-tagline">know where it goes</span>}
        </span>
      )}
    </span>
  )
}
