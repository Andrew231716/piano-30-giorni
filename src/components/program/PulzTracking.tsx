import {useState} from 'react'
import {useAppState} from '../../context/AppStateContext'
import {saveState} from '../../lib/storage'
import {dashboardCards,defaultOrder,emptyTracking,normalizedOrder,updateTrackingDay,validPressure,validTracking,type DashboardCard,type PulzTracking as Tracking} from '../../lib/pulzTracking'
import {todayIso,formatItalianDate,addDays} from '../../lib/dates'
import {Modal} from '../Modal'
function useTracking(){
 const {state,applyImportedState}=useAppState()
 const tracking=state.pulzTracking??emptyTracking()
 const [message,setMessage]=useState('')
 function persist(next:Tracking){try{if(!validTracking(next))throw Error();const value={...state,pulzTracking:next};saveState(value);applyImportedState(value);setMessage('Salvato su questo dispositivo.');return true}catch{setMessage('Salvataggio non riuscito. Controlla i valori.');return false}}
 return {tracking,persist,message}
}
export function DashboardEditor(){
 const {tracking,persist,message}=useTracking()
 const [open,setOpen]=useState(false)
 const order=normalizedOrder(tracking)
 function move(k:DashboardCard,delta:number){const next=[...order];const i=next.indexOf(k),j=i+delta;if(j<0||j>=next.length)return;[next[i],next[j]]=[next[j],next[i]];persist({...tracking,order:next})}
 return <><button type="button" className="pz-action" onClick={()=>setOpen(true)}>Personalizza dashboard</button><Modal open={open} title="Personalizza dashboard" onClose={()=>setOpen(false)}><p className="muted tiny">Scegli le schede preferite e spostale. Il riepilogo principale resta sempre visibile.</p><div className="pz-custom-list">{order.map((k,i)=><div key={k}><label><input type="checkbox" checked={!tracking.hidden.includes(k)} onChange={e=>persist({...tracking,hidden:e.target.checked?tracking.hidden.filter(x=>x!==k):[...tracking.hidden,k]})}/>{dashboardCards.find(c=>c[0]===k)?.[1]}</label><button type="button" className="btn btn-ghost" aria-label={'Sposta '+k+' su'} disabled={i===0} onClick={()=>move(k,-1)}>↑</button><button type="button" className="btn btn-ghost" aria-label={'Sposta '+k+' giù'} disabled={i===order.length-1} onClick={()=>move(k,1)}>↓</button></div>)}</div><button type="button" className="btn btn-secondary" onClick={()=>persist({...tracking,order:[...defaultOrder],hidden:[]})}>Ripristina dashboard</button>{message&&<p role="status">{message}</p>}</Modal></>
}
export function CustomHabits({date}:{date:string}){
 const {tracking,persist,message}=useTracking()
 const [name,setName]=useState('')
 const day=tracking.days.find(d=>d.date===date)
 return <section className="panel"><h2>Abitudini personalizzate</h2><p className="muted tiny">Registra sì, no o non compilato per ogni abitudine. Le abitudini archiviate conservano lo storico.</p>
 {tracking.habits.filter(h=>!h.archived).map(h=><div className="pz-habit-row" key={h.id}><b>{h.name}</b><div className="btn-row">{([true,false] as const).map(v=><button type="button" className="btn btn-ghost" key={String(v)} aria-label={h.name+': '+(v?'Sì':'No')} aria-pressed={day?.habits[h.id]===v} onClick={()=>{const habits={...day?.habits};if(habits[h.id]===v)delete habits[h.id];else habits[h.id]=v;persist(updateTrackingDay(tracking,date,{habits}))}}>{v?'Sì':'No'}</button>)}<button type="button" className="btn btn-ghost" aria-label={'Archivia '+h.name} onClick={()=>persist({...tracking,habits:tracking.habits.map(x=>x.id===h.id?{...x,archived:true}:x)})}>Archivia</button></div></div>)}
 <form onSubmit={e=>{e.preventDefault();const n=name.trim();if(n&&!tracking.habits.some(h=>!h.archived&&h.name.toLowerCase()===n.toLowerCase())&&persist({...tracking,habits:[...tracking.habits,{id:crypto.randomUUID(),name:n}]}))setName('')}}><label className="field">Nuova abitudine<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button type="submit" className="btn btn-primary" disabled={tracking.habits.length>=100}>Aggiungi abitudine</button></form>
 {tracking.habits.some(h=>h.archived)&&<details><summary>Abitudini archiviate</summary>{tracking.habits.filter(h=>h.archived).map(h=><p key={h.id}>{h.name} <button type="button" className="btn btn-ghost" onClick={()=>persist({...tracking,habits:tracking.habits.map(x=>x.id===h.id?{...x,archived:false}:x)})}>Ripristina</button></p>)}</details>}
 {message&&<p role="status">{message}</p>}</section>
}
export function PressureLog(){
 const {tracking,persist,message}=useTracking()
 const [date,setDate]=useState(todayIso)
 const [sys,setSys]=useState(''),[dia,setDia]=useState('')
 const records=tracking.days.filter(d=>d.pressure).sort((a,b)=>b.date.localeCompare(a.date))
 const latest=records[0]
 return <section className="panel"><h2>Pressione arteriosa</h2><p className="muted tiny">Registro manuale di misure già effettuate. Non misura la pressione e non interpreta i risultati.</p>
 <div className="metric-row"><div className="metric"><div className="label">Ultima misurazione</div><div className="value">{latest?.pressure?latest.pressure.systolic+'/'+latest.pressure.diastolic:'—'}</div><p className="muted tiny">mmHg {latest?'· '+formatItalianDate(latest.date):''}</p></div><div className="metric"><div className="label">Misure ultimi 7 giorni</div><div className="value">{records.filter(d=>d.date>=addDays(todayIso(),-6)&&d.date<=todayIso()).length}</div></div></div>
 <form onSubmit={e=>{e.preventDefault();const pressure={systolic:Number(sys),diastolic:Number(dia)};if(date<=todayIso()&&validPressure(pressure)&&persist(updateTrackingDay(tracking,date,{pressure}))){setSys('');setDia('')}}}><label className="field">Data misurazione<input type="date" required max={todayIso()} value={date} onChange={e=>setDate(e.target.value)}/></label><div className="night-times"><label>Sistolica (mmHg)<input type="number" min="1" max="400" required value={sys} onChange={e=>setSys(e.target.value)}/></label><label>Diastolica (mmHg)<input type="number" min="1" max="400" required value={dia} onChange={e=>setDia(e.target.value)}/></label></div><button type="submit" className="btn btn-primary" disabled={!validPressure({systolic:Number(sys),diastolic:Number(dia)})}>Salva pressione</button></form>
 <details><summary>Storico pressione</summary>{records.length?records.map(d=><div className="pz-habit-row" key={d.date}><span>{formatItalianDate(d.date)} · {d.pressure!.systolic}/{d.pressure!.diastolic} mmHg</span><button type="button" className="btn btn-ghost" aria-label={'Rimuovi pressione '+d.date} onClick={()=>{if(window.confirm('Rimuovere questa misurazione?'))persist(updateTrackingDay(tracking,d.date,{pressure:undefined}))}}>Rimuovi</button></div>):<p>Nessun valore registrato.</p>}</details>{message&&<p role="status">{message}</p>}</section>
}
