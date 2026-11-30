type Props = {
  value: number
  max?: number
  label?: string
  valueLabel?: string
  className?: string
}

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  className = '',
}: Props) {
  const safeMax = max > 0 ? max : 1
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100))

  return (
    <div
      className={`pw-progress ${className}`.trim()}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(value)}
      aria-label={label}
    >
      {(label || valueLabel) && (
        <div className="pw-progress__label">
          <span>{label}</span>
          <span>{valueLabel ?? `${Math.round(pct)}%`}</span>
        </div>
      )}
      <div className="pw-progress__track">
        <div
          className="pw-progress__fill pw-progress-fill"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
