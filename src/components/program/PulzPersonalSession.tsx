import {useState} from 'react'
import {useAppState} from '../../context/AppStateContext'
import {getActiveTrainingProgram} from '../../content/exerciseResolve'
import {todayIso} from '../../lib/dates'
import {DayWorkoutPanel} from './DayWorkoutPanel'
export function PulzPersonalSession(){
 const {state}=useAppState()
 const active=getActiveTrainingProgram(state.customPrograms)
 const [selected,setSelected]=useState(0)
 const [open,setOpen]=useState(false)
 if(!active)return null
 const days=active.trainingDays.filter(d=>d.blocks.length>0)
 const chosen=days.find(d=>d.dayNumber===selected)??days[0]
 if(!chosen)return null
 return <section className="panel"><h2>Scheda personale attiva</h2><p>{active.name}</p><label className="field">Scegli sessione<select value={chosen.dayNumber} onChange={e=>{setSelected(Number(e.target.value));setOpen(false)}}>{days.map(d=><option key={d.dayNumber} value={d.dayNumber}>{d.dayNumber} · {d.title}</option>)}</select></label><button type="button" className="btn btn-primary" onClick={()=>setOpen(!open)}>{open?'Chiudi sessione personale':'Apri sessione personale'}</button>{open&&<DayWorkoutPanel key={active.id+':'+chosen.dayNumber} date={todayIso()} dayNumber={chosen.dayNumber} personalOnly/>}</section>
}
