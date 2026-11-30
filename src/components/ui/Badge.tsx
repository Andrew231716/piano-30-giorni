import type { ReactNode } from 'react'

type Tone = 'default' | 'ok' | 'partial' | 'danger' | 'neutral'

type Props = {
  children: ReactNode
  tone?: Tone
  className?: string
}

const TONE_CLASS: Record<Tone, string> = {
  default: '',
  ok: 'pw-badge--ok',
  partial: 'pw-badge--partial',
  danger: 'pw-badge--danger',
  neutral: 'pw-badge--neutral',
}

export function Badge({ children, tone = 'default', className = '' }: Props) {
  return (
    <span className={`pw-badge ${TONE_CLASS[tone]} ${className}`.trim()}>
      {children}
    </span>
  )
}
