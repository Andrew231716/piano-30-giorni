import { useEffect, useState } from 'react'
import { isPulzIPhone, nativeHealth } from '../../lib/appleHealth/native'
import type { HealthDay } from '../../lib/appleHealth/history'

export function useNativeHealth() {
  const [status, setStatus] = useState({ enabled: false, updated: '', issue: '', days: [] as HealthDay[] })
  useEffect(() => {
    if (!isPulzIPhone) return
    let active = true
    let serial = 0
    async function read() {
      const current = ++serial
      try {
        const { xml, ...snapshot } = await nativeHealth.snapshot()
        const { healthXmlReader } = await import('../../lib/appleHealth/reader')
        const parser = healthXmlReader(true)
        parser.write(xml)
        const days = parser.finish()
        if (active && current === serial) setStatus({ ...snapshot, days })
      } catch {
        if (active && current === serial) setStatus(last => ({ ...last, issue: 'Lettura di Apple Salute non riuscita.' }))
      }
    }
    const listener = nativeHealth.addListener('updated', read)
    void listener.then(read).catch(read)
    return () => { active = false; void listener.then(handle => handle.remove()).catch(() => {}) }
  }, [])
  return status
}

export function NativeHealthControl() {
  const status = useNativeHealth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: 'connect' | 'disconnect' | 'refresh') {
    setBusy(true)
    setError('')
    try { await nativeHealth[action]() }
    catch { setError('Operazione non riuscita. Controlla i permessi di PULZ in Salute.') }
    finally { setBusy(false) }
  }
  return <section className="panel"><h2>Sincronizzazione Apple Salute</h2>
    <p className="lede">Leggi sul dispositivo sonno, battito a riposo, variabilità cardiaca e allenamenti degli ultimi 90 giorni.</p>
    <div className="btn-row">
      <button className="btn btn-primary" disabled={busy} onClick={() => run(status.enabled ? 'refresh' : 'connect')}>{status.enabled ? 'Aggiorna ora' : 'Collega Apple Salute'}</button>
      {status.enabled && <button className="btn btn-secondary" disabled={busy} onClick={() => run('disconnect')}>Scollega</button>}
    </div>
    <p role="status">{error || status.issue || (status.enabled ? (status.updated ? 'Ultima lettura: ' + new Date(status.updated).toLocaleString('it-IT') + (status.days.length ? '' : '. Nessun dato accessibile nel periodo.') : 'Lettura in corso…') : 'Collegamento disattivato.')}</p>
  </section>
}

export function useHealthDays(imported: HealthDay[] = []) {
  const { days, enabled } = useNativeHealth()
  if (!enabled) return imported
  const byDate = new Map(imported.map(row => [row.date, row]))
  for (const row of days) byDate.set(row.date, row)
  return [...byDate.values()].sort((a,b) => b.date.localeCompare(a.date))
}
