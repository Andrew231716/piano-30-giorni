type Props = {
  value: number
  max?: number
  size?: number
  label?: string
  className?: string
}

export function CircularIndicator({
  value,
  max = 100,
  size = 72,
  label,
  className = '',
}: Props) {
  const safeMax = max > 0 ? max : 1
  const pct = Math.max(0, Math.min(1, value / safeMax))
  const r = 18
  const c = 2 * Math.PI * r
  const offset = c * (1 - pct)
  const text = label ?? `${Math.round(value)}`

  return (
    <div
      className={`pw-circular ${className}`.trim()}
      style={{ ['--pw-size' as string]: `${size}px` }}
      role="img"
      aria-label={label ?? `${Math.round(value)} di ${safeMax}`}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className="pw-circular__track" cx="24" cy="24" r={r} />
        <circle
          className="pw-circular__value"
          cx="24"
          cy="24"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="pw-circular__label">{text}</span>
    </div>
  )
}
