import { Skeleton } from './ui/Skeleton'

export function PageLoading({ label = 'Caricamento…' }: { label?: string }) {
  return (
    <div className="panel pw-fade-in" role="status" aria-live="polite">
      <p className="muted" style={{ marginBottom: 12 }}>
        {label}
      </p>
      <Skeleton lines={3} block label={label} />
    </div>
  )
}
