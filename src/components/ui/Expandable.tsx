import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

type Props = {
  title: string
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}

export function Expandable({
  title,
  children,
  defaultOpen = false,
  className = '',
}: Props) {
  const [open, setOpen] = useState(defaultOpen)
  const triggerId = useId()
  const panelId = useId()

  return (
    <div className={`pw-expandable ${open ? 'is-open' : ''} ${className}`.trim()}>
      <button
        type="button"
        id={triggerId}
        className="pw-expandable__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{title}</span>
        <ChevronDown
          className="pw-expandable__chevron"
          size={18}
          aria-hidden="true"
        />
      </button>
      <div
        className={`pw-expand ${open ? 'is-open' : ''}`}
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        hidden={!open}
      >
        <div className="pw-expand-inner">
          {open ? <div className="pw-expandable__panel">{children}</div> : null}
        </div>
      </div>
    </div>
  )
}
