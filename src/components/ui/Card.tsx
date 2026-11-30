import type { HTMLAttributes, ReactNode } from 'react'

type Props = HTMLAttributes<HTMLElement> & {
  children: ReactNode
  as?: 'section' | 'article' | 'div'
  variant?: 'default' | 'quiet'
  lift?: boolean
}

export function Card({
  children,
  as: Tag = 'section',
  variant = 'default',
  lift = false,
  className = '',
  ...rest
}: Props) {
  const classes = [
    'pw-card',
    variant === 'quiet' ? 'pw-card--quiet' : '',
    lift ? 'pw-card--lift' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Tag className={classes} {...rest}>
      {children}
    </Tag>
  )
}
