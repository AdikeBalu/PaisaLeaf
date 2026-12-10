interface LogoProps {
  size?: number
  showWordmark?: boolean
  showTagline?: boolean
}

export function Logo({ size = 36, showWordmark = true, showTagline = false }: LogoProps) {
  return (
    <span className="logo">
      <span className="logo-mark" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" fill="none" role="img" aria-label="PaisaLeaf logo">
          <path
            d="M18 22h21c6 0 10-4.5 10-10-6 0-10.5 3.5-11 10M18 30.5h19M23.5 22c5.5 0 9 3 9 7.6 0 4.5-3.5 7.5-9.2 7.5H19l14 14.9"
            stroke="currentColor"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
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
