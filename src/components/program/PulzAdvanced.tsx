import {useState} from 'react'
import {Activity,CalendarDays,HeartPulse,Moon,Dumbbell,FlaskConical} from 'lucide-react'
import {useAppState} from '../../context/AppStateContext'
import {defaults,validPulzPreferences,validLabRecords,type LabRecord,type PulzPreferences} from '../../lib/pulzPersonal'
import {sleepBalance,recoveryReference,progressPercent,journalCorrelations,muscleActivity} from '../../lib/pulzMetrics'
import {todayIso,formatItalianDate} from '../../lib/dates'
import {saveState} from '../../lib/storage'
import type {HealthDay} from '../../lib/appleHealth/history'
import type {AppState} from '../../types'

const duration=(m:number|null|undefined)=>m==null?'—':Math.floor(m/60)+' h '+Math.round(m%60)+' min'
const percent=(n:number|null)=>n===null?'—':(n>0?'+':'')+n+'%'
const number=(n:number|undefined,dec=0)=>n===undefined?'—':n.toLocaleString('it-IT',{maximumFractionDigits:dec})
function Bar({label,value,detail}:{label:string;value:number|null;detail:string}){
 return <div className="pz-advanced-bar"><div><b>{label}</b><strong>{value===null?'—':value+'%'}</strong></div><progress max={100} value={value??0} aria-label={label}/><small>{detail}</small></div>
}
export function PulzAdvanced({state,days,date}:{state:AppState;days:HealthDay[];date:string}){
 const prefs=state.pulzPreferences??defaults
 const sleep=sleepBalance(days,date,prefs.sleepGoalMinutes)
 const r=recoveryReference(days,date)
 const h=days.find(d=>d.date===date)
 const muscles=muscleActivity(state,date)
 const correlations=journalCorrelations(state,days,date)
 return <>
 <section className="pz-card"><div className="pz-heading"><h2>Obiettivi e bilancio sonno</h2><Moon size={18}/></div>
 <Bar label="Obiettivo sonno" value={sleep.attainment} detail={duration(sleep.current)+' / '+duration(prefs.sleepGoalMinutes)}/>
 <div className="pz-two"><article className="pz-metric"><span className="pz-sub">Minuti sotto l’obiettivo · 7 notti</span><strong>{duration(sleep.shortfall)}</strong><small>{sleep.nights}/7 notti disponibili</small></article><article className="pz-metric"><span className="pz-sub">Riferimento personale</span><strong>{duration(prefs.sleepGoalMinutes)}</strong><small>Modificabile in Profilo</small></article></div>
 <p className="pz-sub">Somma dei minuti sotto l’obiettivo nelle sole notti registrate; non è una misura clinica del debito di sonno o della qualità.</p></section>
 <section className="pz-card"><div className="pz-heading"><h2>Recupero · confronto personale</h2><HeartPulse size={18}/></div><div className="pz-two">
 <article className="pz-metric"><span className="pz-sub">HRV rispetto alla media</span><strong>{percent(r.hrvChange)}</strong><small>{r.hrvCount} misure precedenti</small></article>
 <article className="pz-metric"><span className="pz-sub">Battito a riposo vs media</span><strong>{percent(r.pulseChange)}</strong><small>{r.pulseCount} misure precedenti</small></article></div>
 <p className="pz-sub">Confronto con i 28 giorni antecedenti (minimo 7 valori). Non è un indice di idoneità allo sforzo.</p></section>
 <section className="pz-card"><div className="pz-heading"><h2>Attività e fitness</h2><Activity size={18}/></div>
 <Bar label="Obiettivo passi" value={progressPercent(h?.steps,prefs.stepGoal)} detail={number(h?.steps)+' / '+prefs.stepGoal+' · stima fonte Apple Salute'}/>
 <Bar label="Obiettivo esercizio" value={progressPercent(h?.exerciseMinutes,prefs.exerciseGoalMinutes)} detail={number(h?.exerciseMinutes)+' / '+prefs.exerciseGoalMinutes+' min'}/>
 <div className="pz-two">{[['VO₂ max',number(h?.vo2Max,1),'ml/kg/min'],['Temperatura polso',number(h?.wristTemperatureC,2),'°C'],['Energia attiva',number(h?.activeKcal),'kcal · stima fonte'],['Allenamenti',number(h?.workoutMinutes),'min']].map(([label,v,u])=><article className="pz-metric" key={label}><span className="pz-sub">{label}</span><strong>{v}</strong><small>{u}</small></article>)}</div>
 <p className="pz-sub">Valori importati. Passi ed energia da XML stimati sulla fonte con il totale maggiore, non sommati tra dispositivi.</p></section>
 <section className="pz-card"><div className="pz-heading"><h2>Gruppi muscolari · ultimi 7 giorni</h2><Dumbbell size={18}/></div>
 {muscles.map(m=><div className="pz-baseline" key={m.label}><span>{m.label}</span><strong>{m.sets} serie</strong><small>{m.last?'Ultima registrazione: '+formatItalianDate(m.last):'Nessuna serie riconosciuta'}</small></div>)}
 <p className="pz-sub">Classificazione indicativa degli esercizi registrati; non misura il recupero del muscolo.</p></section>
 <section className="pz-card"><div className="pz-heading"><h2>Relazioni fra abitudini e salute</h2><Activity size={18}/></div>
 {correlations.map(c=><div className="pz-baseline" key={c.label}><span>{c.label}</span><strong>{c.value===null?'—':c.value.toFixed(2)}</strong><small>{c.count} giorni abbinati · minimo 14</small></div>)}
 <p className="pz-sub">Correlazione descrittiva di Pearson su massimo 90 giorni; da −1 a +1. Non dimostra causalità.</p></section>
 </>
}

function downloadCalendar(time:string,label:string){
 const day=new Date()
 const [h,m]=time.split(':').map(Number)
 day.setHours(h,m,0,0)
 if(day.getTime()<=Date.now())day.setDate(day.getDate()+1)
 const stamp=(d:Date)=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')
 const local=(d:Date)=>String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00'
 const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PULZ//Reminder//IT','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@pulz','DTSTAMP:'+stamp(new Date()),'DTSTART:'+local(day),'RRULE:FREQ=DAILY','SUMMARY:'+label,'BEGIN:VALARM','TRIGGER:-PT0M','ACTION:DISPLAY','DESCRIPTION:'+label,'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const url=URL.createObjectURL(new Blob([text],{type:'text/calendar'}))
 const a=document.createElement('a');a.href=url;a.download='pulz-promemoria.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function PulzPersonalSettings(){
 const {state,applyImportedState}=useAppState()
 const [prefs,setPrefs]=useState<PulzPreferences>(state.pulzPreferences??defaults)
 const [message,setMessage]=useState('')
 const [time,setTime]=useState('21:00')
 const [reminder,setReminder]=useState('PULZ - Diario')
 function persist(patch:Partial<AppState>){
  try{const next={...state,...patch};saveState(next);applyImportedState(next);setMessage('Salvato su questo dispositivo.');return true}catch{setMessage('Salvataggio non riuscito.');return false}
 }
 return <section className="panel"><h2>Personalizzazione PULZ</h2><form onSubmit={e=>{e.preventDefault();if(validPulzPreferences(prefs))persist({pulzPreferences:prefs});else setMessage('Controlla gli obiettivi.')}}>
 <label className="field">Tema grafico<select value={prefs.theme} onChange={e=>setPrefs({...prefs,theme:e.target.value as PulzPreferences['theme']})}><option value="sport">Sport · dashboard scura</option><option value="light">Chiaro</option><option value="dark">Scuro</option></select></label>
 <label className="field">Obiettivo sonno (minuti)<input type="number" min="240" max="720" required value={prefs.sleepGoalMinutes} onChange={e=>setPrefs({...prefs,sleepGoalMinutes:Number(e.target.value)})}/></label>
 <label className="field">Obiettivo passi<input type="number" min="100" max="100000" required value={prefs.stepGoal} onChange={e=>setPrefs({...prefs,stepGoal:Number(e.target.value)})}/></label>
 <label className="field">Obiettivo esercizio (minuti)<input type="number" min="5" max="240" required value={prefs.exerciseGoalMinutes} onChange={e=>setPrefs({...prefs,exerciseGoalMinutes:Number(e.target.value)})}/></label>
 <button className="btn btn-primary" type="submit">Salva impostazioni PULZ</button></form>
 <h3 style={{marginTop:16}}>Promemoria gratuiti</h3><p className="muted tiny">Esporta un evento giornaliero ricorrente e aggiungilo al Calendario di iPhone; gli avvisi dipendono dal calendario e dalle autorizzazioni.</p>
 <label className="field">Promemoria<select value={reminder} onChange={e=>setReminder(e.target.value)}>{['PULZ - Diario','PULZ - Pasti','PULZ - Allenamento','PULZ - Routine sonno'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label className="field">Ora promemoria<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
 <button type="button" className="btn btn-secondary" disabled={!/^\d\d:\d\d$/.test(time)} onClick={()=>downloadCalendar(time,reminder)}><CalendarDays size={16}/> Esporta promemoria calendario</button>
 {message&&<p role="status">{message}</p>}</section>
}
export function PulzLabs(){
 const {state,applyImportedState}=useAppState()
 const blank=()=>({date:todayIso(),name:'',value:'',unit:'',reference:'',note:''})
 const [entry,setEntry]=useState(blank)
 const [message,setMessage]=useState('')
 const records=state.pulzLabRecords??[]
 function persist(rows:LabRecord[]){
  if(!validLabRecords(rows)){setMessage('Controlla data, nome e valore.');return false}
  try{const next={...state,pulzLabRecords:rows};saveState(next);applyImportedState(next);setMessage('Archivio salvato.');return true}catch{setMessage('Salvataggio non riuscito.');return false}
 }
 return <section className="panel"><h2><FlaskConical size={18}/> Archivio esami</h2>
 <p className="muted tiny">Inserisci i dati esattamente come riportati dal laboratorio. Non sono interpretati automaticamente. Restano nel dispositivo e nei backup esportati, non cifrati: conservali in un luogo sicuro.</p>
 <details><summary>Aggiungi risultato</summary><form onSubmit={e=>{e.preventDefault();if(entry.date>todayIso())return;if(persist([...records,{...entry,id:crypto.randomUUID()}]))setEntry(blank())}}>
 <label className="field">Data esame<input type="date" required max={todayIso()} value={entry.date} onChange={e=>setEntry({...entry,date:e.target.value})}/></label>
 {([['name','Nome esame'],['value','Risultato'],['unit','Unità di misura'],['reference','Intervallo del laboratorio'],['note','Note']] as const).map(([k,label])=><label className="field" key={k}>{label}<input required={k==='name'||k==='value'} maxLength={k==='name'||k==='value'?200:1000} value={entry[k]} onChange={e=>setEntry({...entry,[k]:e.target.value})}/></label>)}
 <button className="btn btn-primary" type="submit">Salva risultato esame</button></form></details>
 {records.length===0?<p className="muted">Nessun risultato registrato.</p>:<ul>{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(r=><li key={r.id}><b>{r.name} · {r.value} {r.unit}</b><p>{formatItalianDate(r.date)} · {r.reference||'Intervallo non inserito'}</p>{r.note&&<p>{r.note}</p>}<button type="button" className="btn btn-ghost" onClick={()=>{if(window.confirm('Rimuovere questo risultato?'))persist(records.filter(x=>x.id!==r.id))}}>Rimuovi esame</button></li>)}</ul>}
 {message&&<p role="status">{message}</p>}</section>
}
