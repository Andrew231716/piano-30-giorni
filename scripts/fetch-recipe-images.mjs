#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT_DIR = join(ROOT, 'public/media/recipes')
const UA = 'Piano30Giorni/1.0 (recipe asset curation; local-first app)'

const MEALS = [
  { id: 'bf-yogurt-avena', name: 'Yogurt greco e avena', keys: ['yogurt','oat','granola','bowl'], queries: ['greek yogurt oatmeal bowl','yogurt oats berries breakfast'] },
  { id: 'bf-uova-pane', name: 'Uova strapazzate e pane', keys: ['egg','scramble','toast'], queries: ['scrambled eggs on toast','scrambled eggs bread plate'] },
  { id: 'bf-fiocchi-latte', name: 'Fiocchi d’avena e latte', keys: ['oat','porridge','oatmeal'], queries: ['oatmeal porridge milk bowl','oat flakes milk breakfast'] },
  { id: 'bf-ricotta-fichi', name: 'Ricotta, fichi e noci', keys: ['ricotta','fig','walnut'], queries: ['ricotta figs walnuts','fresh ricotta with figs'] },
  { id: 'bf-toast-avocado', name: 'Toast avocado e uovo', keys: ['avocado','toast','egg'], queries: ['avocado toast with egg','poached egg avocado toast'] },
  { id: 'bf-skyr-frutta', name: 'Skyr e frutta mista', keys: ['yogurt','fruit','berry','skyr'], queries: ['yogurt mixed berries bowl','icelandic yogurt berries'] },
  { id: 'ms-frutto-yogurt', name: 'Frutto e yogurt', keys: ['yogurt','fruit'], queries: ['fruit yogurt snack cup','apple yogurt snack'] },
  { id: 'ms-crackers-feta', name: 'Crackers e feta', keys: ['cracker','feta','cheese'], queries: ['feta cheese crackers','crackers with cheese snack'] },
  { id: 'ms-smoothie', name: 'Smoothie banana e latte', keys: ['smoothie','banana'], queries: ['banana milk smoothie glass','banana smoothie drink'] },
  { id: 'ms-pane-marmellata', name: 'Pane e marmellata', keys: ['jam','toast','bread','marmalade'], queries: ['toast with jam','bread and jam breakfast'] },
  { id: 'lu-riso-pollo', name: 'Riso, pollo e zucchine', keys: ['chicken','rice'], queries: ['chicken rice zucchini plate','grilled chicken with rice vegetables'] },
  { id: 'lu-pasta-tonno', name: 'Pasta integrale, tonno e pomodorini', keys: ['pasta','tuna','tomato'], queries: ['tuna pasta tomatoes','pasta with tuna cherry tomatoes'] },
  { id: 'lu-couscous-tacchino', name: 'Cous cous, tacchino e verdure', keys: ['couscous','turkey','vegetable'], queries: ['couscous vegetables plate','couscous with turkey'] },
  { id: 'lu-riso-salmone', name: 'Riso basmati, salmone e broccoli', keys: ['salmon','rice','broccoli'], queries: ['salmon rice broccoli plate','baked salmon with rice and broccoli'] },
  { id: 'lu-pasta-legumi', name: 'Pasta e legumi con verdure', keys: ['pasta','bean','lentil','chickpea','legume'], queries: ['pasta with beans vegetables','pasta legumes vegetables'] },
  { id: 'lu-insalata-ceci', name: 'Insalata di ceci, uova e verdure', keys: ['chickpea','salad','egg'], queries: ['chickpea salad egg','chickpea vegetable salad eggs'] },
  { id: 'lu-patate-merluzzo', name: 'Patate, merluzzo e fagiolini', keys: ['cod','potato','fish'], queries: ['cod with potatoes green beans','baked cod potatoes vegetables'] },
  { id: 'lu-farro-pollo', name: 'Farro, pollo e melanzane', keys: ['farro','chicken','eggplant','aubergine'], queries: ['farro chicken bowl','chicken eggplant grain bowl'] },
  { id: 'lu-weekend-pizza', name: 'Pizza margherita e insalata', keys: ['pizza','margherita'], queries: ['margherita pizza','pizza margherita basil'] },
  { id: 'lu-weekend-pasta', name: 'Pasta al pomodoro e contorno', keys: ['pasta','tomato','pomodoro'], queries: ['pasta al pomodoro','spaghetti tomato sauce plate'] },
  { id: 'as-skyr', name: 'Skyr semplice', keys: ['yogurt','skyr'], queries: ['plain yogurt cup','skyr yogurt bowl plain'] },
  { id: 'as-frutta-noci', name: 'Frutta e noci', keys: ['fruit','nut','walnut','almond'], queries: ['fruit and nuts snack','apple walnuts snack plate'] },
  { id: 'as-cioccolato-yogurt', name: 'Yogurt e cioccolato fondente', keys: ['yogurt','chocolate'], queries: ['yogurt dark chocolate','greek yogurt chocolate pieces'] },
  { id: 'as-hummus-carote', name: 'Hummus e carote', keys: ['hummus','carrot'], queries: ['hummus with carrot sticks','hummus carrots snack'] },
  { id: 'dn-pesce-patate', name: 'Pesce, patate e verdure', keys: ['fish','potato'], queries: ['baked fish potatoes vegetables','white fish with potatoes and greens'] },
  { id: 'dn-omelette-insalata', name: 'Omelette e insalata', keys: ['omelette','omelet','salad'], queries: ['omelette with green salad','cheese omelette salad plate'] },
  { id: 'dn-tacchino-quinoa', name: 'Tacchino e quinoa', keys: ['turkey','quinoa'], queries: ['turkey quinoa bowl','quinoa turkey vegetables'] },
  { id: 'dn-zuppa-ceci', name: 'Zuppa di ceci e pane', keys: ['chickpea','soup'], queries: ['chickpea soup bread','chickpea stew with bread'] },
  { id: 'dn-pollo-insalata', name: 'Pollo grigliato e contorno', keys: ['chicken','salad','grill'], queries: ['grilled chicken salad plate','grilled chicken with side salad'] },
  { id: 'dn-uova-verdure', name: 'Uova al tegamino e verdure', keys: ['egg','fried','vegetable'], queries: ['fried eggs with vegetables','sunny side eggs vegetables plate'] },
  { id: 'dn-salmone-insalata', name: 'Salmone e verdure al vapore', keys: ['salmon','vegetable','steam'], queries: ['salmon steamed vegetables','grilled salmon with steamed greens'] },
  { id: 'dn-weekend-gelato', name: 'Cena normale + gelato artigianale', keys: ['gelato','ice cream'], queries: ['artisan gelato cup','italian gelato bowl'] },
]

mkdirSync(OUT_DIR, { recursive: true })
const usedUrls = new Set()
const attributions = []
const missing = []

function score(result, keys) {
  const hay = `${result.title ?? ''} ${(result.tags ?? []).map((t) => t.name).join(' ')}`.toLowerCase()
  let s = 0
  for (const k of keys) if (hay.includes(k.toLowerCase())) s += 1
  return s
}

async function search(q) {
  const url = new URL('https://api.openverse.org/v1/images/')
  url.searchParams.set('q', q)
  url.searchParams.set('page_size', '12')
  url.searchParams.set('license', 'cc0,pdm,by,by-sa')
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`Openverse ${res.status}`)
  return res.json()
}

async function download(url, dest) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*' } })
  if (!res.ok) throw new Error(`download ${res.status}`)
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
}

function toWebp(src, dest) {
  execFileSync('ffmpeg', ['-y', '-i', src, '-vf', 'scale=960:-2', '-c:v', 'libwebp', '-quality', '78', dest], { stdio: 'ignore' })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const meal of MEALS) {
  const webp = join(OUT_DIR, `${meal.id}.webp`)
  if (existsSync(webp)) {
    console.log('skip', meal.id)
    continue
  }
  let chosen = null
  try {
    for (const q of meal.queries) {
      const data = await search(q)
      const ranked = (data.results ?? [])
        .filter((r) => r.url && !usedUrls.has(r.url))
        .map((r) => ({ r, s: score(r, meal.keys) }))
        .filter((x) => x.s >= 1)
        .sort((a, b) => b.s - a.s)
      if (ranked[0]) {
        chosen = { ...ranked[0].r, _q: q, _score: ranked[0].s }
        break
      }
      await sleep(350)
    }
    if (!chosen) {
      missing.push({ id: meal.id, name: meal.name, reason: 'no scored match' })
      console.warn('MISSING', meal.id)
      continue
    }
    usedUrls.add(chosen.url)
    const tmp = join(OUT_DIR, `${meal.id}.src`)
    await download(chosen.url, tmp)
    toWebp(tmp, webp)
    unlinkSync(tmp)
    attributions.push({
      id: meal.id,
      recipeName: meal.name,
      title: chosen.title,
      creator: chosen.creator,
      license: `${chosen.license} ${chosen.license_version ?? ''}`.trim(),
      license_url: chosen.license_url,
      source_url: chosen.foreign_landing_url || chosen.url,
      provider: chosen.provider,
      query: chosen._q,
      matchScore: chosen._score,
    })
    console.log('ok', meal.id, `score=${chosen._score}`, (chosen.title || '').slice(0, 50))
  } catch (e) {
    missing.push({ id: meal.id, name: meal.name, reason: String(e) })
    console.warn('ERR', meal.id, e.message || e)
  }
  await sleep(450)
}

writeFileSync(join(OUT_DIR, 'ATTRIBUTION.json'), JSON.stringify({ generatedAt: new Date().toISOString(), attributions, missing }, null, 2))
writeFileSync(join(OUT_DIR, 'README.md'), `# Immagini ricette (Sprint 2)

Asset locali WebP ottimizzati (~960px), licenze Creative Commons via Openverse.

Vedi \`ATTRIBUTION.json\` per creatore, licenza e URL di origine per ciascuna ricetta.

Le ricette senza match affidabile restano in \`missing\` e usano il fallback \`MediaImage\`.
`)
console.log('\nDone ok=', attributions.length, 'missing=', missing.length)
