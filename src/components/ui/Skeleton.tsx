type Props = {
  lines?: number
  block?: boolean
  className?: string
  label?: string
}

export function Skeleton({
  lines = 3,
  block = false,
  className = '',
  label = 'Caricamento…',
}: Props) {
  return (
    <div
      className={`pw-skeleton ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {block ? <div className="pw-skeleton__block" /> : null}
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className="pw-skeleton__line"
          style={{ width: `${92 - i * 12}%` }}
        />
      ))}
    </div>
  )
}
