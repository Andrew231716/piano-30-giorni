import type { ReactNode } from 'react'

type Props = {
  title: string
  text?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ title, text, action, className = '' }: Props) {
  return (
    <div className={`pw-empty ${className}`.trim()} role="status">
      <h3 className="pw-empty__title">{title}</h3>
      {text ? <p className="pw-empty__text">{text}</p> : null}
      {action}
    </div>
  )
}
