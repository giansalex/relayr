interface OrbitLogoProps {
  size?: number
  opacity?: number
}

export function OrbitLogo({ size = 26, opacity = 1 }: OrbitLogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ opacity }}>
      <circle cx="16" cy="16" r="2.6" fill="#B98CFF" />
      <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#7B2FE3" strokeWidth="1.4" />
      <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#7B2FE3" strokeWidth="1.4" transform="rotate(60 16 16)" />
      <ellipse cx="16" cy="16" rx="13" ry="5" fill="none" stroke="#7B2FE3" strokeWidth="1.4" transform="rotate(120 16 16)" />
    </svg>
  )
}
