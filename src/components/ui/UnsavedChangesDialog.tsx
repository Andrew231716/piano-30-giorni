import { Modal } from '../Modal'
import { Button } from './Button'

type Props = {
  open: boolean
  title?: string
  message?: string
  onDiscard: () => void
  onContinue: () => void
}

/**
 * Conferma chiusura editor con modifiche non salvate (Premium Wellness).
 */
export function UnsavedChangesDialog({
  open,
  title = 'Modifiche non salvate',
  message = 'Hai modifiche non salvate. Se esci ora andranno perse.',
  onDiscard,
  onContinue,
}: Props) {
  return (
    <Modal open={open} title={title} onClose={onContinue}>
      <div className="stack">
        <p className="lede">{message}</p>
        <div className="btn-row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <Button variant="danger" onClick={onDiscard}>
            Scarta modifiche
          </Button>
          <Button variant="primary" onClick={onContinue}>
            Continua a modificare
          </Button>
        </div>
      </div>
    </Modal>
  )
}
