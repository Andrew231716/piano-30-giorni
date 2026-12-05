import {useState} from 'react'
import type {AppState} from '../../types'
import type {HealthDay} from '../../lib/appleHealth/history'
import {addDays,formatItalianDate} from '../../lib/dates'
import {mean,metricWindow,strengthSummary} from '../../lib/pulzInsights'
export function PulzPeriodReview({state,days,date}:{state:AppState;days:HealthDay[];date:string}){
 const [length,setLength]=useState(7)
 const prior=addDays(date,-length)
 const strength=strengthSummary(state,date,length)
 const previous=strengthSummary(state,prior,length)
 const metrics=([['nightMinutes','Sonno medio','min'],['hrvMs','HRV media','ms'],['restingBpm','Battito medio','bpm'],['steps','Passi medi','passi']] as const).map(([key,label,unit])=>{const current=metricWindow(days,date,key,length).map(p=>p.value),past=metricWindow(days,prior,key,length).map(p=>p.value);return {label,unit,value:mean(current),past:mean(past),count:current.filter(v=>v!==undefined).length,pastCount:past.filter(v=>v!==undefined).length}})
 const fmt=(n:number)=>n.toLocaleString('it-IT',{maximumFractionDigits:1})
 return <section className="pz-card"><div className="pz-heading"><h2>Analisi periodica</h2><select aria-label="Periodo riepilogo" value={length} onChange={e=>setLength(Number(e.target.value))}><option value={7}>7 giorni</option><option value={30}>30 giorni</option></select></div><p className="pz-sub">{formatItalianDate(addDays(date,1-length))} – {formatItalianDate(date)} · confronto col periodo precedente</p><div className="pz-two">{metrics.map(m=><article className="pz-metric" key={m.label}><span>{m.label}</span><strong>{m.value===null?'—':fmt(m.value)} <small>{m.unit}</small></strong><small>{m.count}/{length} giorni</small><span className="pz-sub">{m.value!==null&&m.past!==null?'Differenza: '+(m.value>=m.past?'+':'')+fmt(m.value-m.past)+' · '+m.pastCount+' misure precedenti':'Confronto non disponibile'}</span></article>)}</div><p>{strength.days} giorni con serie · {strength.sets} serie · {fmt(strength.volume)} kg di volume.</p><p className="pz-sub">Periodo precedente: {previous.days} giorni con serie, {previous.sets} serie. Medie calcolate solo sui giorni con dati; non rappresentano valutazioni cliniche.</p></section>
}
