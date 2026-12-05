import {useState} from 'react'
import {HeartPulse,Activity,Moon,Dumbbell} from 'lucide-react'
import type {AppState} from '../../types'
import type {HealthDay} from '../../lib/appleHealth/history'
import {defaults} from '../../lib/pulzPersonal'
import {sleepRoutine,cardiacDeviation,zoneLoad,habitAssociations,metricRange} from '../../lib/pulzAnalytics'
import {addDays,formatItalianDate,parseLocalDate,todayIso} from '../../lib/dates'
import {wellbeingHistory} from '../../lib/wellbeing'
import {muscleActivity} from '../../lib/pulzMetrics'
import {type HealthMetric} from '../../lib/pulzInsights'
const fmt=(n:number|null|undefined,d=1)=>n==null?'—':n.toLocaleString('it-IT',{maximumFractionDigits:d})
export function HealthDetail({days,date,metric,label,unit}:{days:HealthDay[];date:string;metric:HealthMetric;label:string;unit:string}){
 const [length,setLength]=useState(7)
 const stats=metricRange(days,date,metric,length)
 const scale=Math.max(1,stats.max??0)
 return <section className="pz-detail"><h3>{label} · storico</h3><div className="btn-row">{[7,30,90].map(n=><button type="button" className="btn btn-ghost" key={n} aria-pressed={length===n} onClick={()=>setLength(n)}>{n} gg</button>)}</div><div className="pz-two"><article className="pz-metric"><span>Media</span><strong>{fmt(stats.average)} <small>{unit}</small></strong></article><article className="pz-metric"><span>Min / max</span><strong>{fmt(stats.min)} / {fmt(stats.max)}</strong></article></div><p className="pz-sub">{stats.count}/{length} misure disponibili</p><div className="pz-chart" aria-hidden="true">{stats.points.map(p=><div key={p.date} className={p.value===undefined?'pz-missing':''}><span style={{height:p.value===undefined?'0%':p.value/scale*100+'%'}}/></div>)}</div><div className="pz-axis"><span>{formatItalianDate(stats.points[0].date)}</span><span>{formatItalianDate(date)}</span></div><details><summary>Valori giornalieri</summary>{stats.points.filter(p=>p.value!==undefined).reverse().map(p=><p key={p.date}>{formatItalianDate(p.date)} · {fmt(p.value)} {unit}</p>)}</details></section>
}
export function SleepRoutineCard({state,days,date}:{state:AppState;days:HealthDay[];date:string}){
 const r=sleepRoutine(state,days,date,(state.pulzPreferences??defaults).sleepGoalMinutes)
 return <section className="pz-card"><div className="pz-heading"><h2>Regolarità del sonno</h2><Moon size={18}/></div><div className="pz-two"><article className="pz-metric"><span>Indice di routine</span><strong>{fmt(r.score,0)} <small>/100</small></strong><small>Durata e regolarità</small></article><article className="pz-metric"><span>Orari coerenti</span><strong>{fmt(r.regularity,0)} <small>/100</small></strong><small>{r.count}/7 notti con orari</small></article></div><div className="pz-baselines"><div className="pz-baseline"><span>Variazione orario a letto</span><strong>{fmt(r.bedVariation,0)} min</strong></div><div className="pz-baseline"><span>Variazione risveglio</span><strong>{fmt(r.wakeVariation,0)} min</strong></div></div><details><summary>Come viene calcolato</summary><p className="pz-sub">Differenza media tra coppie di orari negli ultimi sette giorni (gestisce la mezzanotte). La regolarità vale 100 meno la variazione media di letto e risveglio divisa per 120 min, in percentuale e limitata a 0–100. L’indice di routine è la media con il raggiungimento dell’obiettivo di durata Apple Salute. Servono almeno 3 notti con orari e la durata odierna. Non misura qualità fisiologica, apnee o diagnosi; non è lo Sleep Score di Bevel.</p></details></section>
}
export function CardiacAndEnergy({state,days,date}:{state:AppState;days:HealthDay[];date:string}){
 const deviation=cardiacDeviation(days,date,(state.pulzPreferences??defaults).sleepGoalMinutes)
 const journal=wellbeingHistory(state),points=Array.from({length:7},(_,i)=>{const day=addDays(date,i-6);return {day,value:journal[day]?.energy,stress:journal[day]?.stress}})
 const known=points.flatMap(p=>p.value===undefined?[]:[p.value])
 const zone=zoneLoad(state.gymFoodDiary?.find(d=>d.date===date)?.heartZoneMinutes)
 return <section className="pz-card"><div className="pz-heading"><h2>Energia, stress e carico</h2><HeartPulse size={18}/></div><div className="pz-two"><article className="pz-metric"><span>Energia percepita</span><strong>{fmt(journal[date]?.energy,0)} <small>/5</small></strong><small>Media 7 gg: {known.length?fmt(known.reduce((s,n)=>s+n,0)/known.length):'—'} · {known.length} giorni</small></article><article className="pz-metric"><span>Scostamento cardiaco</span><strong>{fmt(deviation,0)} <small>/100</small></strong><small>Confronto storico, non stress misurato</small></article></div><div className="pz-week-chart">{points.map(p=><div key={p.day} title={p.value===undefined?'Nessun dato':p.value+'/5'}><span style={{height:(p.value??0)*20+'%'}}/><small>{p.day.slice(-2)}</small></div>)}</div><div className="pz-baseline"><span>Stress percepito</span><strong>{fmt(journal[date]?.stress,0)}/5</strong></div><div className="pz-baseline"><span>Minuti nelle zone cardiache</span><strong>{fmt(zone?.minutes,0)}</strong></div><div className="pz-baseline"><span>Carico zone · unità arbitrarie</span><strong>{fmt(zone?.weighted,0)}</strong></div><details><summary>Fonti e formule</summary><p className="pz-sub">Scostamento = 100 meno la media dei ranghi HRV e battito a riposo inverso (almeno 14 misure precedenti per ciascuno). Non rileva stress in tempo reale. Carico zone = somma dei minuti nelle zone manuali moltiplicati per 1–5. Non è TRIMP, Strain Bevel o una prescrizione. Energia è un’autovalutazione, non Energy Bank fisiologica.</p></details></section>
}
const groups=['Gambe e glutei','Petto','Dorso','Spalle','Polpacci','Addome'] as const
export function MuscleMap({state,date}:{state:AppState;date:string}){
 const data=muscleActivity(state,date)
 const [selected,setSelected]=useState<string>('Gambe e glutei')
 const value=data.find(d=>d.label===selected)
 const color=(key:string)=>selected===key?'#dcefa9':data.find(d=>d.label===key)?.sets?'#64c9ad':'#385f55'
 const region=(key:string,d:string)=> <path d={d} fill={color(key)} stroke="#0a3029" strokeWidth="1.5"/>
 return <section className="pz-card"><div className="pz-heading"><h2>Atlante muscolare</h2><Dumbbell size={18}/></div><p className="pz-sub">Serie registrate negli ultimi 7 giorni. Seleziona un gruppo per esplorare il carico.</p><div className="pz-anatomy"><svg viewBox="0 0 240 235" role="img" aria-label="Schema stilizzato dei gruppi muscolari anteriori e posteriori"><g fill="#739b8d" stroke="#0a3029" strokeWidth="1.5"><circle cx="60" cy="19" r="13"/><circle cx="180" cy="19" r="13"/><path d="M53 32h14l4 9 18 7 11 33 12 42-9 5-18-39-5-12-4 38 7 31-4 70H65l-5-64-5 64H41l-4-70 7-31-4-38-5 12-18 39-9-5 12-42 11-33 18-7z"/><path d="M173 32h14l4 9 18 7 11 33 12 42-9 5-18-39-5-12-4 38 7 31-4 70h-14l-5-64-5 64h-14l-4-70 7-31-4-38-5 12-18 39-9-5 12-42 11-33 18-7z"/></g>{region('Petto','M39 48l19 2v25l-19-5z M81 48l-19 2v25l19-5z')}{region('Spalle','M31 48l10-4-2 28-13 12z M89 48l-10-4 2 28 13 12z M151 48l10-4-2 28-13 12z M209 48l-10-4 2 28 13 12z')}{region('Addome','M47 77h26l2 36-15 10-15-10z')}{region('Dorso','M162 48l18 11 18-11-3 58-15 14-15-14z')}{region('Gambe e glutei','M41 122l16 5-3 45H40z M79 122l-16 5 3 45h14z M161 118l17 4v47h-18z M199 118l-17 4v47h18z')}{region('Polpacci','M41 177h13l-2 33H43z M79 177H66l2 33h9z M161 177h13l-2 33h-9z M199 177h-13l2 33h9z')}<g fill="currentColor" fontSize="10" textAnchor="middle"><text x="60" y="231">FRONTE</text><text x="180" y="231">RETRO</text></g></svg><div className="pz-muscle-controls">{groups.map(g=><button type="button" key={g} className="pz-action" aria-pressed={g===selected} onClick={()=>setSelected(g)}>{g} · {data.find(d=>d.label===g)?.sets??0}</button>)}</div></div><p><strong>{selected}</strong> · {value?.sets??0} serie riconosciute</p><p className="pz-sub">{value?.last?'Ultima registrazione nel periodo: '+formatItalianDate(value.last):'Nessuna registrazione riconosciuta nel periodo.'} La mappa rappresenta l’attività annotata, non la percentuale di recupero muscolare.</p></section>
}
export function HabitInsights({state,days,date}:{state:AppState;days:HealthDay[];date:string}){
 const rows=habitAssociations(state,days,date)
 if(!rows.length)return null
 const labels={nightMinutes:'Sonno (min)',energy:'Energia (/5)',hrvMs:'HRV (ms)'}
 return <section className="pz-card"><div className="pz-heading"><h2>Abitudini e salute</h2><Activity size={18}/></div><p className="pz-sub">Confronto descrittivo sì/no negli ultimi 90 giorni; almeno 7 giorni con misure in ciascun gruppo. Nessuna causalità dimostrata.</p>{rows.map((r,i)=><div className="pz-baseline" key={i}><span>{r.habit} · {labels[r.metric]}</span><strong>{r.difference===null?'—':(r.difference>0?'+':'')+fmt(r.difference)}</strong><small>Sì {r.yes} · No {r.no}{r.difference!==null?' · medie '+fmt(r.withValue)+' / '+fmt(r.withoutValue):' · dati insufficienti'}</small></div>)}</section>
}
export function ActivityCalendar({state,date,onSelect}:{state:AppState;date:string;onSelect:(date:string)=>void}){
 const first=date.slice(0,7)+'-01'
 const d=parseLocalDate(first)
 const offset=(d.getDay()+6)%7
 const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()
 const days=Array.from({length:Math.ceil((offset+last)/7)*7},(_,i)=>addDays(first,i-offset))
 const journal=wellbeingHistory(state)
 const previous=addDays(first,-1)
 const next=addDays(first,last)
 return <section className="panel"><div className="pz-heading"><h2>Calendario attività</h2><div className="btn-row"><button type="button" className="btn btn-ghost" aria-label="Mese precedente" onClick={()=>onSelect(previous)}>‹</button><button type="button" className="btn btn-ghost" aria-label="Mese successivo" disabled={next>todayIso()} onClick={()=>onSelect(next)}>›</button></div></div><p className="muted">{d.toLocaleDateString('it-IT',{month:'long',year:'numeric'})}</p><div className="pz-calendar">{['L','M','M','G','V','S','D'].map((x,i)=><span key={i}>{x}</span>)}{days.map(day=>{const active=state.gymFoodDiary?.find(x=>x.date===day);const trained=state.gymLog?.some(x=>x.date===day)||active?.workoutDone||state.program.workoutSessions.some(x=>x.date===day&&x.status==='completed');const hasJournal=!!journal[day];const meals=active?.meals.some(m=>m.checked);return <button type="button" key={day} disabled={day>todayIso()} aria-label={formatItalianDate(day)+(trained?' · allenamento':'')+(hasJournal?' · diario':'')+(meals?' · pasti':'')} aria-pressed={day===date} className={day.slice(0,7)!==date.slice(0,7)?'outside':''} onClick={()=>onSelect(day)}>{Number(day.slice(-2))}<span>{trained?'●':''}{hasJournal?'◆':''}{meals?'·':''}</span></button>})}</div><p className="muted tiny">● Allenamento · ◆ Diario · · Pasti</p></section>
}
