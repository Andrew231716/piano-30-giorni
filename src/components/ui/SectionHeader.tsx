import type { ReactNode } from 'react'

type Props = {
  title: string
  eyebrow?: string
  meta?: ReactNode
  as?: 'h1' | 'h2' | 'h3'
  className?: string
}

export function SectionHeader({
  title,
  eyebrow,
  meta,
  as: Tag = 'h2',
  className = '',
}: Props) {
  return (
    <div className={`pw-section-header ${className}`.trim()}>
      <div style={{ minWidth: 0, maxWidth: '100%' }}>
        {eyebrow ? <span className="pw-section-header__eyebrow">{eyebrow}</span> : null}
        <Tag className="pw-section-header__title">{title}</Tag>
      </div>
      {meta != null ? <div className="pw-section-header__meta">{meta}</div> : null}
    </div>
  )
}
