import {useState} from 'react'
import {useAppState} from '../../context/AppStateContext'
import {readKeyName,vaultUrl} from '../../lib/appleHealth/cloud'
import {encryptBackup,decryptBackup,readEncryptedBackup,writeEncryptedBackup} from '../../lib/pulzCloudBackup'
import {exportStateJson,importBackupJson,saveState} from '../../lib/storage'
import type {AppState} from '../../types'
export function PulzCloudBackup(){
 const {state,applyImportedState}=useAppState()
 const [readKey,setReadKey]=useState(()=>localStorage.getItem(readKeyName)??'')
 const [writeKey,setWriteKey]=useState('')
 const [phrase,setPhrase]=useState('')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [preview,setPreview]=useState<{state:AppState;version:string}|null>(null)
 async function run(action:'save'|'restore'){
  setBusy(true);setPreview(null);setMessage('')
  try{
   if(phrase.length<12)throw Error('Passphrase di almeno 12 caratteri.')
   const remote=await readEncryptedBackup(readKey)
   if(action==='save'){
    if(remote&&!window.confirm('Sostituire il backup cloud precedente? Il backup sul dispositivo non cambia.'))return
    const encrypted=await encryptBackup(exportStateJson(state),phrase)
    const version=await writeEncryptedBackup(writeKey,encrypted,remote?.version??null)
    setMessage('Backup cifrato salvato. Versione: '+version);setWriteKey('');setPhrase('')
   }else{
    if(!remote){setMessage('Nessun backup cloud disponibile.');return}
    const result=importBackupJson(await decryptBackup(remote.payload,phrase))
    if(!result.ok)throw Error(result.error)
    setPreview({state:result.state,version:remote.version});setPhrase('')
   }
  }catch(e){setMessage(e instanceof Error?e.message:'Operazione non riuscita.')}
  finally{setBusy(false)}
 }
 return <section className="panel"><h2>Backup cloud cifrato</h2><p className="muted">Facoltativo · un backup personale. Cifratura AES-GCM sul dispositivo con passphrase separata. Il server conserva solo il contenuto cifrato. Nessun caricamento automatico e nessuna immagine allegata.</p>
 <p className="muted tiny">Prendi pulz_read e pulz_write dal <a href={vaultUrl} target="_blank" rel="noreferrer">Vault privato</a>. La passphrase non viene salvata: senza di essa non potrai recuperare il backup. Non inviare chiavi o passphrase ad altre persone.</p>
 <label className="field">Chiave cloud lettura<input type="password" autoComplete="off" value={readKey} onChange={e=>setReadKey(e.target.value)}/></label>
 <label className="field">Chiave cloud scrittura (solo salvataggio)<input type="password" autoComplete="off" value={writeKey} onChange={e=>setWriteKey(e.target.value)}/></label>
 <label className="field">Passphrase backup cifrato<input type="password" autoComplete="off" value={phrase} onChange={e=>setPhrase(e.target.value)}/></label>
 <div className="btn-row"><button type="button" className="btn btn-primary" disabled={busy||!readKey.trim()||!writeKey.trim()||phrase.length<12} onClick={()=>void run('save')}>Salva backup cifrato</button><button type="button" className="btn btn-secondary" disabled={busy||!readKey.trim()||phrase.length<12} onClick={()=>void run('restore')}>Scarica anteprima backup</button></div>
 {preview&&<div><p>Backup del {preview.version}: {preview.state.weightEntries.length} pesate, {preview.state.gymLog?.length??0} serie, {preview.state.healthHistory?.length??0} giorni Apple Salute.</p><p>Ripristinando sostituirai i dati locali. Prima esporta il backup attuale.</p><div className="btn-row"><button type="button" className="btn btn-primary" onClick={()=>{if(!window.confirm('Sostituire i dati locali con il backup cloud?'))return;try{saveState(preview.state);applyImportedState(preview.state);setPreview(null);setMessage('Backup ripristinato.')}catch{setMessage('Salvataggio locale non riuscito.')}}}>Conferma ripristino cloud</button><button type="button" className="btn btn-ghost" onClick={()=>setPreview(null)}>Annulla</button></div></div>}
 {message&&<p role="status">{message}</p>}
 </section>
}
