import {nutritionCoverage} from '../../lib/pulzAnalytics'
import { useState } from 'react'
import { useAppState } from '../../context/AppStateContext'
import { addDays, formatItalianDate, parseLocalDate, todayIso } from '../../lib/dates'
import { emptyGymFoodDay, upsertGymFoodDay, type GymFoodActivity, type GymFoodDay } from '../../lib/gymFoodDiary'
import { saveState } from '../../lib/storage'
import { gymFoodMeals } from '../../content/gymFoodMeals'
import { FoodSmartAssist, type FoodDraftPatch } from './FoodSmartAssist'
import { listSelectableMeals } from '../../content/mealCatalog'
import { journalInsight } from '../../lib/wellbeing'

function useDiary() {
  const { state, applyImportedState } = useAppState()
  const [message, setMessage] = useState('')
  function update(date: string, patch: Partial<Omit<GymFoodDay, 'date'>>) {
    try {
      const next = { ...state, gymFoodDiary: upsertGymFoodDay(state.gymFoodDiary, date, patch) }
      saveState(next)
      applyImportedState(next)
      setMessage('Salvato su questo dispositivo.')
      return true
    } catch { setMessage('Salvataggio non riuscito. Controlla i valori e lo spazio disponibile.'); return false }
  }
  return { state, update, message }
}

export function GymFoodDaily({defaultOpen=false}:{defaultOpen?:boolean}={}) {
  const [open,setOpen]=useState(defaultOpen)
  const { state, update, message } = useDiary()
  const [date, setDate] = useState(todayIso)
  const [recipe, setRecipe] = useState(gymFoodMeals[0].id)
  const catalog=listSelectableMeals(state.userRecipeLibrary)
  const [search,setSearch]=useState('')
  const selectedRecipe=catalog.find(r=>r.id===recipe)
  const matchingRecipes=catalog.filter(m=>m.id===recipe||m.name.toLocaleLowerCase('it').includes(search.toLocaleLowerCase('it')))
  const blankMeal=()=>({name:'',calories:'',protein:'',carbs:'',fat:'',fiberG:'',sugarG:'',saltG:'',calciumMg:'',ironMg:'',potassiumMg:'',vitaminCMg:''})
  const [manual,setManual]=useState(blankMeal)
  const [smart,setSmart]=useState(false)
  const [suggestion,setSuggestion]=useState<FoodDraftPatch|null>(null)
  const [portion,setPortion]=useState('100')
  const [sourceNote,setSourceNote]=useState('')
  const extraFields=[['fiberG','Fibre (g)'],['sugarG','Zuccheri (g)'],['saltG','Sale (g)'],['calciumMg','Calcio (mg)'],['ironMg','Ferro (mg)'],['potassiumMg','Potassio (mg)'],['vitaminCMg','Vitamina C (mg)']] as const
  const [slot, setSlot] = useState('Pranzo')
  const day = state.gymFoodDiary?.find(d => d.date === date) ?? emptyGymFoodDay(date)
  const consumed = day.meals.filter(m => m.checked)
  const calories = consumed.reduce((sum,m) => sum + m.calories,0)
  const coverage=nutritionCoverage(day.meals)
  const macrosKnown = consumed.length > 0 && consumed.every(m => m.protein !== undefined && m.carbs !== undefined && m.fat !== undefined)
  function addMeal() {
    const m = catalog.find(r => r.id === recipe)
    if (!m) return
    update(date, { meals: [...day.meals, { name: m.name, slot, checked: false, calories: m.macros.kcal, protein: m.macros.proteinG, carbs: m.macros.carbsG, fat: m.macros.fatG }] })
  }
  return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Diario personale · pasti, acqua e passi</summary>
    {open && <>
    <label className="field">Data diario Gym &amp; Food<input type="date" value={date} max={todayIso()} onChange={e => { if (e.target.value && e.target.value <= todayIso()) setDate(e.target.value) }} /></label>
    <div className="metric-row"><div className="metric"><div className="label">Energia registrata</div><div className="value">{consumed.length?Number(calories.toFixed(1))+' kcal':'—'}</div><p className="muted tiny">Obiettivo: {state.profile.calorieTargetKcal} kcal</p>{consumed.length>0&&<progress aria-label="Energia rispetto all’obiettivo" max={Math.max(1,state.profile.calorieTargetKcal)} value={Math.min(calories,state.profile.calorieTargetKcal)}/>}</div><div className="metric"><div className="label">Pasti consumati</div><div className="value">{consumed.length}</div><p className="muted tiny">{day.meals.length-consumed.length} da confermare</p></div></div>
    <p>{Number(calories.toFixed(1))} kcal registrate {macrosKnown && <>· P {consumed.reduce((s,m)=>s+(m.protein ?? 0),0).toFixed(1)} g · C {consumed.reduce((s,m)=>s+(m.carbs ?? 0),0).toFixed(1)} g · G {consumed.reduce((s,m)=>s+(m.fat ?? 0),0).toFixed(1)} g</>}</p>
    <div className="metric"><div className="label">Completezza dati nutrizionali</div><div className="value">{coverage.score===null?'—':coverage.score+'%'}</div><p className="muted tiny">{coverage.complete}/{coverage.total} nutrienti noti per tutti i pasti consumati. Non è un giudizio di qualità della dieta.</p></div>
    {macrosKnown&&<div className="pz-macro-goals">{([['Proteine','protein',state.profile.proteinTargetG],['Carboidrati','carbs',state.profile.carbsTargetG],['Grassi','fat',state.profile.fatTargetG]] as const).map(([label,key,target])=>{const amount=consumed.reduce((s,m)=>s+(m[key]??0),0);return <div key={key}><b>{label}</b><span>{amount.toFixed(1)} / {target} g</span><progress aria-label={label} max={Math.max(1,target)} value={Math.min(amount,target)}/></div>})}</div>}
    {consumed.length>0&&<details><summary>Nutrienti aggiuntivi</summary><ul>{extraFields.map(([key,label])=><li key={key}>{label}: {consumed.every(m=>m[key]!==undefined)?consumed.reduce((s,m)=>s+(m[key]??0),0).toFixed(1):'Dati incompleti'}</li>)}</ul><p className="muted tiny">I valori mancanti non sono considerati zero.</p></details>}
    <p className="muted tiny">Riepilogo dei pasti del diario effettivamente consumati. Le registrazioni storiche restano separate per evitare doppi conteggi.</p>
    <div className="night-times">
      <label>Acqua (bicchieri)<input type="number" min="0" max="100" step="1" value={day.water} onChange={e=>{ const n=Number(e.target.value); if (Number.isInteger(n) && n>=0 && n<=100) update(date,{water:n}) }}/></label>
      <label>Passi manuali<input type="number" min="0" max="200000" step="1" value={day.steps} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=200000) update(date,{steps:n})}} /></label>
    </div>
    <label><input type="checkbox" checked={day.workoutDone} onChange={e=>update(date,{workoutDone:e.target.checked})}/> Attività completata</label>
    <ul>{day.meals.map((m,i)=><li key={i}>
      <label><input type="checkbox" checked={m.checked} onChange={e=>update(date,{meals:day.meals.map((item,j)=>j===i?{...item,checked:e.target.checked}:item)})}/> {m.slot} · {m.name} · {m.calories} kcal</label>
      <button className="btn btn-ghost" type="button" aria-label={'Rimuovi '+m.name+' '+(i+1)} onClick={()=>update(date,{meals:day.meals.filter((_,j)=>j!==i)})}>Rimuovi</button>
    </li>)}</ul>
    <label className="field">Cerca ricetta<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cerca nel catalogo completo"/></label>
    <label className="field">Ricetta del diario<select value={selectedRecipe?recipe:''} onChange={e=>setRecipe(e.target.value)}>{!selectedRecipe&&<option value="">Seleziona ricetta</option>}{matchingRecipes.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
    <label className="field">Momento del pasto<select value={slot} onChange={e=>setSlot(e.target.value)}>{['Colazione','Spuntino','Pranzo','Merenda','Cena'].map(s=><option key={s}>{s}</option>)}</select></label>
    <button className="btn btn-primary" type="button" disabled={!selectedRecipe} onClick={addMeal}>Aggiungi pasto al diario</button>
    <button type="button" className="btn btn-secondary" onClick={()=>setSmart(v=>!v)}>{smart?'Chiudi assistente alimenti':'Cerca alimento, barcode o foto'}</button>
    {smart&&<FoodSmartAssist mode="food" compact onApply={patch=>{setSuggestion(patch);setPortion('100')}}/>}
    {smart&&suggestion&&<div className="panel"><p>{suggestion.name} · {suggestion.nutritionBasis==='per_100ml'?'per 100 ml':suggestion.nutritionBasis==='per_100g'?'per 100 g':'base non verificata'}</p><p className="muted tiny">{suggestion.description}</p>{!['per_100g','per_100ml'].includes(suggestion.nutritionBasis??'')&&<p role="status">Base nutrizionale non verificata: inserisci i valori della porzione manualmente.</p>}<label className="field">Porzione ({suggestion.nutritionBasis==='per_100ml'?'ml':'g'})<input type="number" min="1" max="10000" value={portion} onChange={e=>setPortion(e.target.value)}/></label><button type="button" className="btn btn-primary" disabled={!Number.isFinite(Number(portion))||Number(portion)<=0||Number(portion)>10000||!['per_100g','per_100ml'].includes(suggestion.nutritionBasis??'')} onClick={()=>{const n=Number(portion);if(!Number.isFinite(n)||n<=0||n>10000||!['per_100g','per_100ml'].includes(suggestion.nutritionBasis??''))return;const scale=(v:string)=>v.trim()&&Number.isFinite(Number(v))&&Number(v)>=0?String(Math.round(Number(v)*n/10)/10):'';setManual({...blankMeal(),name:suggestion.name,calories:scale(suggestion.caloriesPer100g),protein:scale(suggestion.proteinPer100g),carbs:scale(suggestion.carbsPer100g),fat:scale(suggestion.fatPer100g)});setSourceNote(suggestion.description.slice(0,1000));setSmart(false);setSuggestion(null)}}>Precompila valori porzione</button></div>}
    <details open={sourceNote?true:undefined}><summary>Inserimento manuale da etichetta</summary>{sourceNote&&<p className="muted tiny">{sourceNote} · verifica prima di aggiungere.</p>}<form onSubmit={e=>{e.preventDefault();const kcal=Number(manual.calories);const nums=[manual.protein,manual.carbs,manual.fat].map(v=>v.trim()?Number(v):undefined);if(!manual.name.trim()||!manual.calories.trim()||!Number.isFinite(kcal)||kcal<0||nums.some(v=>v!==undefined&&(!Number.isFinite(v)||v<0)))return;if(update(date,{meals:[...day.meals,{name:manual.name.trim(),slot,calories:kcal,protein:nums[0],carbs:nums[1],fat:nums[2],checked:false,sourceNote:sourceNote||undefined,...Object.fromEntries(extraFields.filter(([k])=>manual[k].trim()).map(([k])=>[k,Number(manual[k])]))}]})){setManual(blankMeal());setSourceNote('')}}}>
    <label className="field">Nome alimento o pasto<input required maxLength={150} value={manual.name} onChange={e=>setManual({...manual,name:e.target.value})}/></label>
    {([['calories','Calorie porzione (kcal)'],['protein','Proteine (g)'],['carbs','Carboidrati (g)'],['fat','Grassi (g)']] as const).map(([k,label])=><label className="field" key={k}>{label}<input type="number" step="any" min="0" max="20000" required={k==='calories'} value={manual[k]} onChange={e=>setManual({...manual,[k]:e.target.value})}/></label>)}
    <details><summary>Fibre, zuccheri e micronutrienti</summary>{extraFields.map(([k,label])=><label className="field" key={k}>{label}<input type="number" min="0" max="20000" step="any" value={manual[k]} onChange={e=>setManual({...manual,[k]:e.target.value})}/></label>)}</details><button className="btn btn-primary" type="submit">Aggiungi pasto manuale</button></form></details>
    {message && <p role="status">{message}</p>}
    </>}
  </details>
}

export function GymFoodPlanner() {
  const { state, update, message } = useDiary()
  const { setTab } = useAppState()
  const [anchor, setAnchor] = useState(todayIso)
  const [editing, setEditing] = useState('')
  const [kind, setKind] = useState<GymFoodActivity['kind']>('rest')
  const [plan, setPlan] = useState<'A'|'B'|'C'>('A')
  const [label, setLabel] = useState('')
  const [minutes, setMinutes] = useState('60')
  const cleared = state.profile.health.clinicianClearedActivity === true
  const start = addDays(anchor, -((parseLocalDate(anchor).getDay()+6)%7))
  const days = Array.from({length:7},(_,i)=>addDays(start,i))
  function edit(date: string, activity?: GymFoodActivity) {
    setEditing(date);setKind(activity?.kind ?? 'rest');setPlan(activity?.plan ?? 'A')
    setLabel(activity?.kind==='sport'?activity.label:'');setMinutes(String(activity?.minutes || 60))
  }
  return <details><summary>Planner settimanale</summary>
    <div className="btn-row"><button type="button" className="btn btn-ghost" onClick={()=>setAnchor(addDays(anchor,-7))}>Settimana precedente</button>
      <button type="button" className="btn btn-ghost" onClick={()=>setAnchor(todayIso())}>Settimana attuale</button>
      <button type="button" className="btn btn-ghost" onClick={()=>setAnchor(addDays(anchor,7))}>Settimana successiva</button></div>
    <ul>{days.map(date=>{
      const day=state.gymFoodDiary?.find(d=>d.date===date)
      const done=day?.workoutDone || state.program.workoutSessions.some(s=>s.date===date&&s.status==='completed')
      return <li key={date}><strong>{formatItalianDate(date)}</strong> · {day?.activity?.label ?? 'Non pianificato'} {done?'· Completato':''}
        <div className="btn-row"><button type="button" className="btn btn-ghost" onClick={()=>edit(date,day?.activity)}>Modifica {formatItalianDate(date)}</button>
          {date===todayIso() && day?.activity?.kind==='workout' && cleared && <button className="btn btn-ghost" type="button" onClick={()=>setTab('allenamento')}>Apri allenamento</button>}</div>
      </li>
    })}</ul>
    {editing && <form onSubmit={e=>{e.preventDefault();if(kind==='workout'&&!cleared)return;const duration=kind==='rest'?0:Number(minutes);const name=kind==='workout'?'Scheda '+plan:kind==='rest'?'Riposo e recupero':label.trim();if(!name||!Number.isInteger(duration)||duration<0||duration>240||(kind!=='rest'&&duration===0))return;if(update(editing,{activity:{kind,label:name,minutes:duration,...(kind==='workout'?{plan}:{})}}))setEditing('')}}>
      <h3>{formatItalianDate(editing)}</h3>
      <label className="field">Tipo attività<select value={kind} onChange={e=>setKind(e.target.value as GymFoodActivity['kind'])}>
        <option value="rest">Riposo</option><option value="sport">Attività libera già concordata</option><option value="workout" disabled={!cleared}>Scheda macchine</option></select></label>
      {kind==='workout'&&<label className="field">Scheda pianificata<select value={plan} onChange={e=>setPlan(e.target.value as 'A'|'B'|'C')}>{['A','B','C'].map(p=><option key={p}>{p}</option>)}</select></label>}
      {kind==='sport'&&<label className="field">Attività<input maxLength={200} required value={label} onChange={e=>setLabel(e.target.value)}/></label>}
      {kind!=='rest'&&<label className="field">Minuti previsti<input type="number" required min="1" max="240" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}
      <div className="btn-row"><button className="btn btn-primary" type="submit">Salva attività</button><button type="button" className="btn btn-ghost" onClick={()=>{if(update(editing,{activity:undefined}))setEditing('')}}>Rimuovi pianificazione</button><button type="button" className="btn btn-ghost" onClick={()=>setEditing('')}>Annulla</button></div>
    </form>}
    {!cleared && <p className="muted tiny">Le schede prescritte restano bloccate finché non è registrata l’autorizzazione sanitaria.</p>}
    {message&&<p role="status">{message}</p>}
  </details>
}

export function GymFoodCoach() {
  const { state, setTab } = useAppState()
  const today=todayIso(), start=addDays(today,-6)
  const sets=(state.gymLog??[]).filter(s=>s.date>=start&&s.date<=today)
  const days=new Set(sets.map(s=>s.date))
  const entry=state.program.wellbeingByDate[today]
  const health=state.healthHistory?.find(d=>d.date===today)
  const sleep=health?.sleepMinutes
  return <details><summary>Coach · riepilogo personale</summary>
    <p>{journalInsight(today,state.program.wellbeingByDate)}</p>
    <p>Ultimi 7 giorni: {days.size} giorni con serie registrate · {sets.length} serie.</p>
    {sleep!==undefined&&<p>Sonno Apple Salute: {Math.floor(sleep/60)} h {Math.round(sleep%60)} min.</p>}
    {entry?.recovery!==undefined&&<p>Recupero percepito oggi: {entry.recovery}/5.</p>}
    <p className="muted tiny">Riepilogo basato sui dati disponibili, non un punteggio clinico né una prescrizione di intensità. I dati mancanti non vengono stimati.</p>
    <button type="button" className="btn btn-ghost" onClick={()=>setTab('progressi')}>Confronta i progressi</button>
  </details>
}
