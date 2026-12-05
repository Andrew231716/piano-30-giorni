import { useEffect, useState } from 'react'
import { apiBase, publicKey, readCloudDays, readKeyName, statusEvent, syncEvent, vaultUrl } from '../../lib/appleHealth/cloud'

export function ShortcutHealth() {
  const [connected, setConnected] = useState(() => !!localStorage.getItem(readKeyName))
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const update = (event: Event) => setMessage((event as CustomEvent<string>).detail)
    window.addEventListener(statusEvent, update)
    return () => window.removeEventListener(statusEvent, update)
  }, [])

  async function connect() {
    setBusy(true)
    try {
      await readCloudDays(key.trim())
      localStorage.setItem(readKeyName, key.trim())
      setKey('')
      setConnected(true)
      window.dispatchEvent(new Event(syncEvent))
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Collegamento non riuscito.') }
    finally { setBusy(false) }
  }
  function disconnect() {
    localStorage.removeItem(readKeyName)
    setConnected(false)
    setMessage('Lettura scollegata su questo dispositivo. Per fermare gli invii, disattiva le automazioni in Comandi Rapidi.')
    window.dispatchEvent(new Event(syncEvent))
  }
  return <section className="panel"><h2>Sincronizza con Comandi Rapidi</h2>
    <p>Il comando su iPhone invia solo i riepiloghi scelti al tuo progetto Supabase. PULZ li legge all’apertura e ogni ora mentre è visibile.</p>
    {!connected ? <><p>Apri il <a href={vaultUrl} target="_blank" rel="noreferrer">Vault privato di PULZ</a> e copia il valore di pulz_read.</p>
      <div className="field"><label htmlFor="pulz-read-key">Chiave di lettura</label><input id="pulz-read-key" type="password" autoComplete="off" value={key} onChange={event => setKey(event.target.value)} /></div>
      <button className="btn btn-primary" disabled={busy || !key.trim()} onClick={connect}>Collega lo storico</button></> :
      <div className="btn-row"><button className="btn btn-primary" onClick={() => window.dispatchEvent(new Event(syncEvent))}>Aggiorna storico</button>
        <button className="btn btn-secondary" onClick={disconnect}>Scollega lettura</button></div>}
    <p role="status">{message}</p>
    <details><summary>Configura il comando su iPhone</summary>
      <ol>
        <li>In Comandi Rapidi crea «Aggiorna PULZ». Aggiungi «Trova campioni di Salute», scegli «Frequenza cardiaca a riposo», filtra per oggi, ordina dal più recente e limita a 1. Consenti la lettura. Se manca un campione, termina il comando.</li>
        <li>Dal campione estrai il valore numerico in battiti/minuto e la data di inizio. Formatta la data con il formato personalizzato <code>yyyy-MM-dd</code>.</li>
        <li>Aggiungi «Ottieni contenuti dell’URL». Inserisci l’indirizzo qui sotto, scegli POST e aggiungi le due intestazioni indicate. Trovi il valore privato di pulz_write nello stesso Vault.</li>
        <li>Come corpo scegli JSON. Crea un campo di testo <code>p_day</code> con la data formattata e un campo Dizionario <code>p_metrics</code>. Nel dizionario crea il campo Numero <code>restingBpm</code> e inserisci il valore del campione.</li>
        <li>Esegui una volta a iPhone sbloccato, autorizza la connessione e tocca «Aggiorna storico» in PULZ. In Comandi Rapidi → Automazione scegli «Ora del giorno», «Ogni giorno» ed «Esegui immediatamente». Seleziona «Aggiorna PULZ». Ripeti per ogni orario desiderato.</li>
      </ol>
      <p>URL di invio</p><code style={{overflowWrap:'anywhere'}}>{apiBase}/pulz_write</code>
      <p>Intestazione <code>apikey</code></p><code style={{overflowWrap:'anywhere'}}>{publicKey}</code>
      <p>Intestazione <code>x-pulz-key</code>: valore privato di <code>pulz_write</code>.</p>
      <p>Per altre misure puoi inviare anche <code>hrvMs</code> (ultima variabilità in millisecondi), <code>workouts</code> (numero di allenamenti nel giorno), <code>sleepMinutes</code> (minuti totali dormiti nel giorno) o <code>nightMinutes</code> (minuti dormiti nella notte conclusa in quella data). Puoi anche inviare remMinutes, coreMinutes, deepMinutes, respiratoryRate (respiri/min), oxygenPercent (0–100), vo2Max (ml/kg/min), wristTemperatureC (°C assoluti), exerciseMinutes, workoutMinutes, steps e activeKcal. Per passi, minuti ed energia invia il totale giornaliero aggiornato, non l’incremento dell’ultima ora. Invia solo le misure disponibili. Per il sonno conta una sola volta gli intervalli sovrapposti.</p>
    </details>
  </section>
}
