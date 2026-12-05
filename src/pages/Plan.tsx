import {ActivityCalendar} from '../components/program/PulzDeepDive'
import {CustomHabits,PressureLog} from '../components/program/PulzTracking'
import {useState} from 'react'
import {useAppState} from '../context/AppStateContext'
import {WellbeingPanel} from '../components/program/WellbeingPanel'
import {WellbeingTrends} from '../components/program/WellbeingOverview'
import {GymFoodPlanner} from '../components/program/GymFoodNative'
import {PulzHealthTrends} from '../components/program/PulzDashboard'
import {todayIso,addDays,formatItalianDateLong} from '../lib/dates'
import {Checklist} from '../components/Checklist'
export function Plan(){
 const {state,getLogForDate,toggleHabit}=useAppState()
 const [date,setDate]=useState(todayIso)
 const log=getLogForDate(date)
 return <div className="stack">
  <header className="panel pulz-section-hero"><p className="pz-kicker">PULZ · Journal</p><h1>Benessere</h1><p className="lede">Sonno, recupero, energia e abitudini, giorno per giorno.</p></header>
  <ActivityCalendar state={state} date={date} onSelect={setDate}/>
  <section className="panel"><h2>Diario del giorno</h2><div className="btn-row"><button type="button" className="btn btn-ghost" onClick={()=>setDate(addDays(date,-1))}>Giorno precedente</button><button type="button" className="btn btn-ghost" onClick={()=>setDate(todayIso())}>Oggi</button><button type="button" className="btn btn-ghost" disabled={date>=todayIso()} onClick={()=>setDate(addDays(date,1))}>Giorno successivo</button></div><label className="field">Data del diario<input type="date" max={todayIso()} value={date} onChange={e=>{if(e.target.value&&e.target.value<=todayIso())setDate(e.target.value)}}/></label><p>{formatItalianDateLong(date)}</p><WellbeingPanel date={date}/></section>
  <section className="panel"><h2>Abitudini</h2><Checklist habits={log.habits} onToggle={key=>toggleHabit(date,key)}/></section>
  <CustomHabits date={date}/><PressureLog/>
  <section className="panel"><h2>Organizza la settimana</h2><GymFoodPlanner/></section>
  <WellbeingTrends date={date}/><PulzHealthTrends/>
 </div>
}
