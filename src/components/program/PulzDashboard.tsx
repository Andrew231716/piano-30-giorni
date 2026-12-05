import {sleepRoutine,cardiacDeviation,zoneLoad,habitAssociations,nutritionCoverage} from '../../lib/pulzAnalytics'
import {HealthDetail,SleepRoutineCard,CardiacAndEnergy} from './PulzDeepDive'
import {Fragment} from 'react'
import {DashboardEditor} from './PulzTracking'
import {emptyTracking,normalizedOrder,type DashboardCard} from '../../lib/pulzTracking'
import {PulzPeriodReview} from './PulzReview'
import { PulzAdvanced } from './PulzAdvanced'
import { dailyIndices,progressPercent } from '../../lib/pulzMetrics'
import { defaults } from '../../lib/pulzPersonal'
import { useState } from 'react'
import { Activity, ArrowLeft, ArrowRight, BatteryCharging, CalendarDays, Dumbbell, HeartPulse, Moon, Utensils, Waves } from 'lucide-react'
import { useAppState } from '../../context/AppStateContext'
import { addDays, formatItalianDate, formatItalianDateLong, todayIso } from '../../lib/dates'
import { dailySnapshot, mean, metricWindow, personalBaseline, strengthSummary, type HealthMetric } from '../../lib/pulzInsights'
import { useHealthDays } from './NativeHealth'
import { Modal } from '../Modal'
import { WellbeingPanel } from './WellbeingPanel'
import type { HealthDay } from '../../lib/appleHealth/history'
import type { AppState } from '../../types'

const format=(n:number|undefined,digits=0)=>n===undefined?'—':n.toLocaleString('it-IT',{maximumFractionDigits:digits})
const duration=(n:number|undefined)=>n===undefined?'—':Math.floor(n/60)+'h '+Math.round(n%60)+'m'
function Ring({label,value,max,display,color,source,onClick}:{label:string;value?:number;max:number;display:string;color:string;source:string;onClick:()=>void}) {
 const progress=value===undefined?0:Math.min(1,Math.max(0,value/max))
 return <button type="button" className="pz-ring" onClick={onClick} aria-label={label+' '+display}>
   <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" className="pz-ring-track"/>
   {progress>0&&<circle cx="50" cy="50" r="42" className="pz-ring-arc" stroke={color} pathLength="100" strokeDasharray={progress*100+' 100'} transform="rotate(-90 50 50)"/>}</svg>
   <span className="pz-ring-center"><strong>{display}</strong><small>{label}</small></span><span className="pz-ring-source">{source}</span>
 </button>
}
function MetricTile({label,value,unit,detail,icon:Icon,onClick}:{label:string;value:string;unit?:string;detail:string;icon:typeof Activity;onClick?:()=>void}) {
 const content=<><span className="pz-metric-label"><Icon size={16} aria-hidden="true"/>{label}</span><strong>{value} <small>{unit}</small></strong><span className="pz-sub">{detail}</span></>
 return onClick?<button type="button" className="pz-metric pz-metric-button" onClick={onClick} aria-label={'Dettaglio '+label}>{content}</button>:<article className="pz-metric">{content}</article>
}
function Baseline({days,date,metric,label,unit}:{days:HealthDay[];date:string;metric:HealthMetric;label:string;unit:string}) {
 const base=personalBaseline(days,date,metric)
 const value=days.find(d=>d.date===date)?.[metric]
 return <div className="pz-baseline"><span>{label}</span><strong>{format(value,1)} {unit}</strong><small>{base.value===null?'Riferimento: '+base.count+'/7 misure minime':'Media personale 28 giorni: '+format(base.value,1)+' '+unit+' ('+base.count+' giorni)'}</small></div>
}
function Timeline({state,date,days}:{state:AppState;date:string;days:HealthDay[]}) {
 const d=dailySnapshot(state,days,date)
 return <section className="pz-card"><div className="pz-heading"><h2>Timeline</h2><CalendarDays size={18}/></div>
 <div className="pz-timeline">
 <div><Moon size={18}/><span><b>Sonno</b><small>{d.sleep===undefined?'Nessun dato notturno':duration(d.sleep)}</small></span></div>
 {d.diary?.meals.filter(m=>m.checked).map((m,i)=><div key={i}><Utensils size={18}/><span><b>{m.slot} · {m.name}</b><small>{m.calories} kcal registrate</small></span></div>)}
 <div><Dumbbell size={18}/><span><b>Allenamento</b><small>{d.sets.length} serie · {d.diary?.workoutDone||d.sessions.some(s=>s.status==='completed')?'Seduta confermata':'Nessuna seduta confermata'}</small></span></div>
 <div><Activity size={18}/><span><b>Diario</b><small>{d.journal?.notes|| (d.journal?'Valutazioni registrate':'Nessuna nota')}</small></span></div>
 </div><p className="pz-sub">Riepilogo per giorno, non cronologia oraria. Sono mostrati i pasti registrati nel diario.</p></section>
}
export function PulzDashboard() {
 const {state,setTab}=useAppState()
 const days=useHealthDays(state.healthHistory)
 const [date,setDate]=useState(todayIso)
 const [journal,setJournal]=useState(false)
 const [metricDetail,setMetricDetail]=useState<{metric:HealthMetric;label:string;unit:string}|null>(null)
 const [details,setDetails]=useState<'sleep'|'recovery'|'strain'|null>(null)
 const d=dailySnapshot(state,days,date)
 const strength=strengthSummary(state,date)
 const source=d.health?'Apple Salute':'Nessun dato'
 const prefs=state.pulzPreferences??defaults
 const indices=dailyIndices(days,date,prefs.sleepGoalMinutes)
 const activity=progressPercent(d.health?.exerciseMinutes,prefs.exerciseGoalMinutes)
 const tracking=state.pulzTracking??emptyTracking()
 const order=normalizedOrder(tracking).filter(k=>!tracking.hidden.includes(k))
 const cards:Record<DashboardCard,React.ReactNode>={
 vitals:(<div className="pz-two">
  <MetricTile label="Energia" value={format(d.energy)} unit="/5" detail="Autovalutazione" icon={BatteryCharging}/>
  <MetricTile label="Stress" value={format(d.stress)} unit="/5" detail="Autovalutazione" icon={Waves}/>
  <MetricTile label="Battito a riposo" value={format(d.health?.restingBpm)} unit="bpm" detail={d.health?.restingBpm===undefined?'Nessun dato':source} icon={HeartPulse} onClick={()=>setMetricDetail({metric:'restingBpm',label:'Battito a riposo',unit:'bpm'})}/>
  <MetricTile label="HRV" value={format(d.health?.hrvMs,1)} unit="ms" detail={d.health?.hrvMs===undefined?'Nessun dato':source} icon={Activity} onClick={()=>setMetricDetail({metric:'hrvMs',label:'HRV',unit:'ms'})}/>
 </div>),
sleep:(<section className="pz-card"><div className="pz-heading"><h2>Sonno · dettaglio</h2><Moon size={18}/></div><p className="pz-sub">Fasi notturne disponibili dall’importazione Apple Salute</p><div className="pz-stage-grid">{([{label:'REM',value:d.health?.remMinutes,color:'#b8b2ef'},{label:'Leggero',value:d.health?.coreMinutes,color:'#8eddd1'},{label:'Profondo',value:d.health?.deepMinutes,color:'#8b83c7'}]).map(s=><div key={s.label}><span>{s.label}</span><strong>{duration(s.value)}</strong><div className="pz-stage-track"><span style={{background:s.color,width:s.value!==undefined&&d.sleep?Math.min(100,s.value/d.sleep*100)+'%':'0%'}}/></div></div>)}</div><p className="pz-sub">Fasi mancanti o in conflitto non stimate. Non rappresentano un punteggio di qualità.</p></section>),
health:(<section className="pz-card"><div className="pz-heading"><h2>Monitor salute</h2><HeartPulse size={18}/></div><div className="pz-baselines">
 <Baseline days={days} date={date} metric="restingBpm" label="Battito a riposo" unit="bpm"/>
 <Baseline days={days} date={date} metric="hrvMs" label="Variabilità cardiaca" unit="ms"/>
 <Baseline days={days} date={date} metric="nightMinutes" label="Sonno notturno" unit="min"/>
 </div><div className="pz-two" style={{marginTop:12}}><MetricTile label="Respirazione" value={format(d.health?.respiratoryRate,1)} unit="resp/min" detail={d.health?.respiratoryRate===undefined?'Nessun dato':source} icon={Waves} onClick={()=>setMetricDetail({metric:'respiratoryRate',label:'Respirazione',unit:'resp/min'})}/><MetricTile label="SpO₂" value={format(d.health?.oxygenPercent,1)} unit="%" detail={d.health?.oxygenPercent===undefined?'Nessun dato':source} icon={HeartPulse} onClick={()=>setMetricDetail({metric:'oxygenPercent',label:'SpO₂',unit:'%'})}/></div><button type="button" className="pz-action" onClick={()=>setTab('profilo')}>Fonti e sincronizzazione</button></section>),
fitness:(<section className="pz-card"><div className="pz-heading"><h2>Allenamento e alimentazione</h2><Dumbbell size={18}/></div><div className="pz-two">
 <MetricTile label="Ultimi 7 giorni" value={String(strength.sets)} unit="serie" detail={strength.days+' giorni registrati'} icon={Dumbbell}/>
 <MetricTile label="Volume registrato" value={format(strength.volume)} unit="kg" detail="Carico × ripetizioni, 7 giorni" icon={Activity}/>
 <MetricTile label="Pasti del diario" value={format(d.calories)} unit="kcal" detail="Solo pasti Gym & Food consumati" icon={Utensils}/>
 <MetricTile label="Passi manuali" value={format(d.diary?.steps)} detail="Dal diario Gym & Food" icon={Activity}/>
 </div><div className="pz-links"><button className="pz-action" type="button" onClick={()=>setTab('allenamento')}>Allenamento</button><button className="pz-action" type="button" onClick={()=>setTab('alimentazione')}>Alimentazione</button></div></section>),
advanced:(<PulzAdvanced state={state} date={date} days={days}/>),
coach:(<PulzCoach key={date} state={state} date={date} days={days}/>),
timeline:(<Timeline state={state} date={date} days={days}/>),
 insights:<PulzPeriodReview state={state} days={days} date={date}/>
 }
 return <div className="pz-dashboard">
 <section className="pz-card pz-overview" id="pulz-overview">
   <div className="pz-heading"><div><p className="pz-kicker">PULZ / OVERVIEW</p><h2>{date===todayIso()?'La tua giornata':formatItalianDateLong(date)}</h2></div><div className="pz-date-nav">
   <button type="button" aria-label="Giorno precedente" onClick={()=>setDate(addDays(date,-1))}><ArrowLeft size={18}/></button><button type="button" aria-label="Torna a oggi" onClick={()=>setDate(todayIso())}>Oggi</button><button type="button" aria-label="Giorno successivo" disabled={date>=todayIso()} onClick={()=>setDate(addDays(date,1))}><ArrowRight size={18}/></button></div></div>
   <p className="pz-sub">{formatItalianDateLong(date)}</p>
   <div className="pz-rings">
   <Ring label="Attività" value={activity??undefined} max={100} display={activity===null?'—':activity+'%'} source="Obiettivo esercizio" color="#d9e89a" onClick={()=>setDetails('strain')}/>
   <Ring label="Recupero" value={indices.comparison??undefined} max={100} display={indices.comparison===null?'—':indices.comparison+'%'} source="Indice sperimentale" color="#65dfba" onClick={()=>setDetails('recovery')}/>
   <Ring label="Sonno" value={indices.sleep??undefined} max={100} display={indices.sleep===null?'—':indices.sleep+'%'} source="Durata su obiettivo" color="#b6bcf0" onClick={()=>setDetails('sleep')}/>
   </div>
   <p className="pz-sub">Attività e sonno mostrano il raggiungimento degli obiettivi; recupero è un indice comparativo sperimentale non clinico. Le valutazioni percepite restano nel diario.</p>
   <button type="button" className="pz-action" onClick={()=>setJournal(true)}>Compila diario del giorno</button>
 <DashboardEditor/>
 </section>
 {!tracking.hidden.includes('advanced')&&<nav className="pz-quick-nav" aria-label="Sezioni dashboard PULZ">{[['pulz-sleep-goals','Sonno'],['pulz-recovery','Recupero'],['pulz-fitness','Fitness'],['pulz-energy','Energia'],...(!tracking.hidden.includes('coach')?[['pulz-coach','Coach']]:[])].map(([id,label])=><button type="button" className="pz-action" key={id} onClick={()=>document.getElementById(id)?.scrollIntoView({block:'start',behavior:'smooth'})}>{label}</button>)}</nav>}
 {order.map(k=><Fragment key={k}>{cards[k]}</Fragment>)}
 <Modal open={metricDetail!==null} title={metricDetail?.label??'Dettaglio'} onClose={()=>setMetricDetail(null)}>{metricDetail&&<HealthDetail key={metricDetail.metric} days={days} date={date} {...metricDetail}/>}</Modal>
 <Modal open={journal} title="Diario personale PULZ" onClose={()=>setJournal(false)}><WellbeingPanel date={date}/></Modal>
 <Modal open={details!==null} title={details==='sleep'?'Sonno notturno':details==='recovery'?'Indice comparativo di recupero':'Attività e sforzo'} onClose={()=>setDetails(null)}>
 {details==='sleep'?<><p>Durata registrata: {duration(d.sleep)}. Le fasi disponibili sono nella scheda Sonno. PULZ non calcola un punteggio di qualità fisiologico senza dati sufficienti.</p><SleepRoutineCard state={state} days={days} date={date}/><HealthDetail days={days} date={date} metric="nightMinutes" label="Sonno notturno" unit="min"/><button className="btn btn-primary" type="button" onClick={()=>{setDetails(null);setTab('progressi')}}>Vedi storico</button></>:<><p>{details==='recovery'?'Indice sperimentale: '+(indices.comparison??'dati insufficienti')+'. Non è un punteggio fisiologico.':'Obiettivo esercizio: '+(activity===null?'dati insufficienti':activity+'%')+'. Lo sforzo percepito si registra qui sotto.'}</p>{details==='recovery'?<HealthDetail days={days} date={date} metric="hrvMs" label="HRV" unit="ms"/>:<CardiacAndEnergy state={state} days={days} date={date}/>}<WellbeingPanel date={date}/></>}
 </Modal>
 </div>
}
const labels:Record<HealthMetric,string>={nightMinutes:'Sonno notturno (min)',restingBpm:'Battito a riposo (bpm)',hrvMs:'HRV (ms)',workouts:'Allenamenti Apple Salute',vo2Max:'VO₂ max (ml/kg/min)',wristTemperatureC:'Temperatura polso (°C)',exerciseMinutes:'Minuti esercizio',workoutMinutes:'Minuti allenamento',steps:'Passi (stima fonte)',activeKcal:'Energia attiva (kcal)',respiratoryRate:'Respirazione',oxygenPercent:'SpO₂ (%)'}
export function PulzHealthTrends(){
 const {state}=useAppState()
 const days=useHealthDays(state.healthHistory)
 const [metric,setMetric]=useState<HealthMetric>('nightMinutes')
 const [period,setPeriod]=useState(30)
 const points=metricWindow(days,todayIso(),metric,period)
 const max=Math.max(1,...points.map(p=>p.value??0))
 const average=mean(points.map(p=>p.value))
 return <section className="pz-card"><div className="pz-heading"><h2>Tendenze salute</h2><Activity size={18}/></div>
 <div className="pz-controls"><select aria-label="Metrica salute" value={metric} onChange={e=>setMetric(e.target.value as HealthMetric)}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><select aria-label="Intervallo salute" value={period} onChange={e=>setPeriod(Number(e.target.value))}>{[7,30,90].map(n=><option key={n} value={n}>{n} giorni</option>)}</select></div>
 <p className="pz-sub">Media delle {points.filter(p=>p.value!==undefined).length} misure disponibili</p><strong className="pz-big">{average===null?'—':format(average,1)}</strong>
 <div className="pz-chart" aria-hidden="true">{points.map(p=><div key={p.date} className={p.value===undefined?'pz-missing':''}><span style={{height:p.value===undefined?'0%':(p.value===0?0:Math.max(2,p.value/max*100))+'%'}}/></div>)}</div>
 <div className="pz-axis"><span>{formatItalianDate(points[0].date)}</span><span>{formatItalianDate(points.at(-1)!.date)}</span></div>
 <details><summary>Misure per giorno</summary><ul className="pz-data-list">{points.filter(p=>p.value!==undefined).reverse().map(p=><li key={p.date}><span>{formatItalianDate(p.date)}</span><b>{format(p.value,1)}</b></li>)}</ul></details>
 </section>
}

function PulzCoach({state,date,days}:{state:AppState;date:string;days:HealthDay[]}){
 const [topic,setTopic]=useState<'sleep'|'recovery'|'strength'|'food'|'energy'|'habits'|'week'>('sleep')
 const [question,setQuestion]=useState('')
 const [chat,setChat]=useState<{question:string;answer:string}[]>([])
 const d=dailySnapshot(state,days,date)
 const strength=strengthSummary(state,date)
 const baseline=personalBaseline(days,date,'nightMinutes')
 const prefs=state.pulzPreferences??defaults
 const routine=sleepRoutine(state,days,date,prefs.sleepGoalMinutes)
 const cardiac=cardiacDeviation(days,date,prefs.sleepGoalMinutes)
 const zones=zoneLoad(d.diary?.heartZoneMinutes)
 const nutrition=nutritionCoverage(d.diary?.meals??[])
 const habits=habitAssociations(state,days,date).filter(h=>h.difference!==null)
 const lastWeek=metricWindow(days,date,'nightMinutes',7)
 const prevWeek=metricWindow(days,addDays(date,-7),'nightMinutes',7)
 const lastMean=mean(lastWeek.map(x=>x.value)),prevMean=mean(prevWeek.map(x=>x.value))
 const messages={
  sleep:d.sleep===undefined?'Nessun dato notturno per questa data. Importa Apple Salute o consulta il diario.':'Sonno registrato: '+duration(d.sleep)+'. '+(baseline.value===null?'Riferimento personale non ancora disponibile.':'Media precedente su '+baseline.count+' notti: '+duration(baseline.value)+'.')+(routine.score===null?' Registra gli orari di letto e risveglio per calcolare la regolarità.':' Indice di routine: '+routine.score+'/100 (formula PULZ).'),
  recovery:'Recupero percepito: '+(d.recovery===undefined?'non registrato':d.recovery+'/5')+'. HRV: '+format(d.health?.hrvMs,1)+' ms. Questi dati non determinano da soli l’idoneità all’allenamento.',
  strength:'Nella settimana: '+strength.days+' giorni con serie, '+strength.sets+' serie, '+format(strength.volume)+' kg di volume registrato. '+(zones?'Carico zone riportate: '+zones.weighted+' unità arbitrarie. ':'Zone cardiache non registrate per questa data. ')+'Il volume non equivale a carico cardiovascolare.',
  food:d.calories===undefined?'Nessun pasto consumato registrato nel diario Gym & Food.':'Diario Gym & Food: '+format(d.calories)+' kcal registrate; obiettivo calorico impostato '+state.profile.calorieTargetKcal+' kcal. Completezza nutrienti: '+(nutrition.score===null?'non disponibile':nutrition.score+'%')+'. Non è una valutazione della dieta.',
  energy:'Energia percepita: '+format(d.energy)+'/5; stress percepito: '+format(d.stress)+'/5. Scostamento cardiaco dai ranghi personali: '+(cardiac===null?'non disponibile':cardiac+'/100')+'. Non è stress fisiologico in tempo reale.',
  habits:habits.length?habits.slice(0,3).map(h=>h.habit+' · '+h.metric+': differenza sì/no '+format(h.difference??undefined,1)+' ('+h.yes+'/'+h.no+' giorni).').join(' ')+' Associazioni, non cause.':'Registra le abitudini personali e almeno 7 giorni con valori in ciascun gruppo sì/no per ottenere confronti.',
  week:'Ultimi 7 giorni: '+(lastMean===null?'sonno non disponibile':duration(lastMean)+' di sonno medio su '+lastWeek.filter(p=>p.value!==undefined).length+' notti')+'. Settimana precedente: '+(prevMean===null?'dati insufficienti':duration(prevMean)+' di media')+'. Allenamenti con serie: '+strength.days+'.'
 }
 function ask(){
 const q=question.trim();if(!q)return
 const lower=q.toLocaleLowerCase('it')
 const key=/settiman|riepilog|report|confronto/.test(lower)?'week':/abitudin|correlaz/.test(lower)?'habits':/energi|stress/.test(lower)?'energy':/sonn|dorm|notte/.test(lower)?'sleep':/recuper|hrv|battit/.test(lower)?'recovery':/palestr|serie|allen|forza/.test(lower)?'strength':/past|calori|aliment|cibo/.test(lower)?'food':null
 setChat(old=>[...old,{question:q,answer:key?messages[key]:'Posso confrontare sonno, recupero, energia, stress, palestra, alimentazione, abitudini e riepiloghi settimanali. Riformula la domanda su uno di questi temi.'}].slice(-20));setQuestion('')
 }
 return <section className="pz-card" id="pulz-coach"><div className="pz-heading"><h2>PULZ Coach</h2><Activity size={18}/></div><p className="pz-sub">Analisi locale · gratuita · basata sui dati disponibili</p><div className="pz-topic-list">{([['sleep','Come ho dormito?'],['recovery','Come sto recuperando?'],['strength','Come procede la palestra?'],['food','Cosa ho registrato oggi?'],['energy','Energia e stress'],['habits','Come incidono le abitudini?'],['week','Riepilogo settimana']] as const).map(([id,label])=><button type="button" className="pz-action" key={id} aria-pressed={topic===id} onClick={()=>setTopic(id)}>{label}</button>)}</div><p className="pz-coach-answer" aria-live="polite">{messages[topic]}</p><div className="pz-chat" aria-live="polite">{chat.map((m,i)=><div key={i}><p className="pz-chat-user">{m.question}</p><p className="pz-coach-answer">{m.answer}</p></div>)}</div><form onSubmit={e=>{e.preventDefault();ask()}}><label className="field">Domanda al coach<input maxLength={300} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Come ho dormito?"/></label><button type="submit" className="pz-action" disabled={!question.trim()}>Invia domanda</button></form><p className="pz-sub">Motore locale a regole, non un modello AI. Nessun dato trasmesso e nessuna indicazione clinica.</p></section>
}
