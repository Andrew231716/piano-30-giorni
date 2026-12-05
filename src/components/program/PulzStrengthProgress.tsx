import {useState} from 'react'
import {useAppState} from '../../context/AppStateContext'
import {formatItalianDate} from '../../lib/dates'
export function PulzStrengthProgress(){
 const {state}=useAppState()
 const rows=state.gymLog??[]
 const names=[...new Set(rows.map(r=>r.machine))].sort((a,b)=>a.localeCompare(b,'it'))
 const [selected,setSelected]=useState('')
 const machine=names.includes(selected)?selected:names[0]
 const sets=rows.filter(r=>r.machine===machine)
 const byDate=new Map<string,{sets:number;reps:number;volume:number;max:number}>()
 for(const s of sets){const d=byDate.get(s.date)??{sets:0,reps:0,volume:0,max:0};d.sets++;d.reps+=s.reps;d.volume+=s.kg*s.reps;d.max=Math.max(d.max,s.kg);byDate.set(s.date,d)}
 const days=[...byDate.entries()].sort((a,b)=>b[0].localeCompare(a[0]))
 const record=sets.length?Math.max(...sets.map(s=>s.kg)):null
 const scale=Math.max(1,...days.map(([,d])=>d.max))
 return <section className="panel"><h2>Progressione della forza</h2><p className="muted tiny">Record registrati per singola macchina, senza stime di massimale.</p>
 {machine?<><label className="field">Macchina<select value={machine} onChange={e=>setSelected(e.target.value)}>{names.map(n=><option key={n}>{n}</option>)}</select></label><div className="metric-row"><div className="metric"><div className="label">Carico massimo</div><div className="value">{record} kg</div></div><div className="metric"><div className="label">Sedute registrate</div><div className="value">{days.length}</div></div></div>
 <h3>Carico massimo per seduta</h3><div className="pz-chart" aria-hidden="true">{days.slice(0,30).reverse().map(([date,d])=><div key={date} title={formatItalianDate(date)+': '+d.max+' kg'}><span style={{height:d.max/scale*100+'%'}}/></div>)}</div><div className="pz-axis"><span>{formatItalianDate(days[Math.min(29,days.length-1)][0])}</span><span>{formatItalianDate(days[0][0])}</span></div>
 <div className="stack">{days.slice(0,30).map(([date,d])=><div key={date} className="panel"><b>{formatItalianDate(date)}</b><p>{d.sets} serie · {d.reps} rip. · {d.volume.toLocaleString('it-IT',{maximumFractionDigits:1})} kg di volume</p><p>Carico più alto: {d.max} kg</p></div>)}</div></>:<p>Nessuna serie registrata. Usa il registro macchine per iniziare.</p>}
 </section>
}
