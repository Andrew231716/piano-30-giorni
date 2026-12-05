import { validHealthHistory, type HealthDay } from './history'

export const apiBase = 'https://lcgupylqesepjzerqbla.supabase.co/rest/v1/rpc'
export const publicKey = 'sb_publishable_WGBx-XEXw9JboUbP6TPW2g_wlfcGIMB'
export const vaultUrl = 'https://supabase.com/dashboard/project/lcgupylqesepjzerqbla/integrations/vault/secrets'
export const readKeyName = 'pulz.health.read'
export const syncEvent = 'pulz-health-sync'
export const statusEvent = 'pulz-health-status'

export async function readCloudDays(key: string, signal?: AbortSignal): Promise<HealthDay[]> {
  const response = await fetch(apiBase + '/pulz_read', {
    method: 'POST', headers: { apikey: publicKey, 'x-pulz-key': key, 'Content-Type': 'application/json' },
    body: '{}', cache: 'no-store', signal,
  })
  if (!response.ok) throw Error(response.status === 401 || response.status === 403
    ? 'Accesso negato. Verifica la chiave pulz_read.' : 'Servizio non disponibile. Riprova.')
  const days: unknown = await response.json()
  if (!validHealthHistory(days)) throw Error('Riepilogo ricevuto non valido.')
  return days
}

export function mergeCloudDays(history: HealthDay[] = [], days: HealthDay[]) {
  const byDate = new Map(history.map(day => [day.date, day]))
  for (const day of days) {
    const previous = byDate.get(day.date)
    const merged:HealthDay = { ...previous, ...Object.fromEntries(Object.entries(day).filter(([,v])=>v!==undefined)), date:day.date, sources: [...new Set([...(previous?.sources ?? []), ...day.sources])] }
    const stages=['remMinutes','coreMinutes','deepMinutes'] as const
    // A changed total or a new phase snapshot must not be mixed with stale phases.
    const replaceStages=day.sleepStagesConflict===true || stages.some(k=>day[k]!==undefined) || (day.nightMinutes!==undefined&&day.nightMinutes!==previous?.nightMinutes)
    if(replaceStages){
      for(const k of stages){delete merged[k];if(day.sleepStagesConflict!==true&&day[k]!==undefined)merged[k]=day[k]}
      if(day.sleepStagesConflict!==true)delete merged.sleepStagesConflict
    }
    byDate.set(day.date,merged)
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date))
}

export function watchCloudDays(apply: (days: HealthDay[]) => void) {
  let controller: AbortController | undefined
  async function refresh() {
    controller?.abort()
    const key = localStorage.getItem(readKeyName)
    if (!key || document.hidden) return
    const request = new AbortController()
    controller = request
    let message: string
    try {
      const days = await readCloudDays(key, request.signal)
      if (request.signal.aborted || localStorage.getItem(readKeyName) !== key) return
      apply(days)
      message = days.length ? 'Storico aggiornato alle ' + new Date().toLocaleTimeString('it-IT') : 'Collegato. In attesa del primo invio da iPhone.'
    } catch (error) {
      if (request.signal.aborted) return
      message = error instanceof TypeError ? 'Connessione assente. Riprovo alla riapertura.' : String(error instanceof Error ? error.message : error)
    }
    window.dispatchEvent(new CustomEvent(statusEvent, { detail: message }))
  }
  void refresh()
  const timer = window.setInterval(refresh, 60 * 60 * 1000)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)
  window.addEventListener(syncEvent, refresh)
  return () => {
    controller?.abort()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('online', refresh)
    window.removeEventListener(syncEvent, refresh)
  }
}
