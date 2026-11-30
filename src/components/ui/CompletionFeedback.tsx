import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  message?: string
  children?: ReactNode
  className?: string
}

/** Feedback breve al completamento (pasto, sessione, habit). */
export function CompletionFeedback({
  message = 'Completato',
  children,
  className = '',
}: Props) {
  return (
    <div
      className={`pw-complete pw-complete-burst ${className}`.trim()}
      role="status"
      aria-live="polite"
    >
      <Check size={18} aria-hidden="true" />
      <span>{children ?? message}</span>
    </div>
  )
}
