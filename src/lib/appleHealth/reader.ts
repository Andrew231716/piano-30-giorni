import { SaxesParser } from 'saxes'
import { Unzip, UnzipInflate } from 'fflate'
import type { HealthDay } from './history'

type Stage = 'remMinutes' | 'coreMinutes' | 'deepMinutes'
type Interval = [number, number]
type Sample = { at: number; value: number }
type Bucket = {
  night: [number, number][]
  sleep: [number, number][]
  workouts: Set<string>
  sources: Set<string>
  pulse?: Sample
  hrv?: Sample
  respiratory?: Sample
  oxygen?: Sample
  stages: Record<Stage, Interval[]>
}
const appleDate = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-]\d\d)(\d\d)$/
function timestamp(raw: string) {
  const match = appleDate.exec(raw)
  return match ? Date.parse(match[1] + 'T' + match[2] + match[3] + ':' + match[4]) : NaN
}

function sleepMinutes(intervals: [number, number][]) {
  let total = 0
  let lastEnd = -Infinity
  for (const [start, end] of intervals.sort((a, b) => a[0] - b[0])) {
    total += Math.max(0, end - Math.max(start, lastEnd))
    lastEnd = Math.max(lastEnd, end)
  }
  return Math.round(total / 60000)
}

function sleepStageTotals(stages: Record<Stage,Interval[]>): Partial<Record<Stage,number>> {
  const keys = Object.keys(stages) as Stage[]
  // Do not assign a phase when overlapping sources disagree. Total asleep remains available.
  const sorted = keys.flatMap(stage=>stages[stage].map(([start,end])=>({stage,start,end}))).sort((a,b)=>a.start-b.start)
  const latest:Partial<Record<Stage,number>>={}
  for (const interval of sorted) {
    if (keys.some(key=>key!==interval.stage&&(latest[key]??-Infinity)>interval.start)) return {}
    latest[interval.stage]=Math.max(latest[interval.stage]??-Infinity,interval.end)
  }
  const result:Partial<Record<Stage,number>>={}
  for (const key of keys) if(stages[key].length) result[key]=sleepMinutes(stages[key])
  return result
}

export function healthXmlReader(allowEmpty = false) {
  const days = new Map<string, Bucket>()
  const parser = new SaxesParser()
  let root = false
  const bucket = (date: string, source: string) => {
    let day = days.get(date)
    if (!day) {
      day = { night: [], sleep: [], workouts: new Set(), sources: new Set(), stages: {remMinutes:[],coreMinutes:[],deepMinutes:[]} }
      days.set(date, day)
    }
    day.sources.add(source || 'Apple Salute')
    return day
  }
  parser.on('opentag', tag => {
    if (!root) {
      if (tag.name !== 'HealthData') throw Error('Seleziona l’esportazione completa di Apple Salute.')
      root = true
    }
    if (tag.name !== 'Record' && tag.name !== 'Workout') return
    const a = tag.attributes
    const start = timestamp(a.startDate)
    const end = timestamp(a.endDate)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return
    const date = a.startDate.slice(0, 10)
    if (tag.name === 'Workout') {
      bucket(date, a.sourceName).workouts.add([a.workoutActivityType, start, end].join('/'))
    } else if (a.type === 'HKCategoryTypeIdentifierSleepAnalysis') {
      if (!/^HKCategoryValueSleepAnalysisAsleep(Unspecified|Core|Deep|REM)?$/.test(a.value) || start === end) return
      // Attribute each minute to its local calendar day. Merge overlapping device samples.
      const offsetMinutes = Number(a.startDate.slice(-4, -2)) * 60 + Number(a.startDate.slice(-2))
      const offset = offsetMinutes * (a.startDate.at(-5) === '-' ? -1 : 1) * 60000
      if (end - start > 7 * 86400000) return
      const stage = a.value.endsWith('REM') ? 'remMinutes' : a.value.endsWith('Core') ? 'coreMinutes' : a.value.endsWith('Deep') ? 'deepMinutes' : null
      function addNight(key: string, from: number, to: number) {
        const d = bucket(key,a.sourceName)
        d.night.push([from,to])
        if (stage) d.stages[stage].push([from,to])
      }
      let cursor = start
      while (cursor < end) {
        const local = new Date(cursor + offset)
        const key = local.toISOString().slice(0, 10)
        const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - offset
        const until = Math.min(end, midnight)
        bucket(key, a.sourceName).sleep.push([cursor, until])
        const noon = midnight - 12 * 3600000
        const evening = midnight - 6 * 3600000
        if (cursor < noon) addNight(key,cursor,Math.min(noon,until))
        if (until > evening) {
          const nextDate = new Date(midnight + offset).toISOString().slice(0, 10)
          addNight(nextDate,Math.max(cursor,evening),until)
        }
        cursor = until
      }
    } else {
      const field = a.type === 'HKQuantityTypeIdentifierRestingHeartRate' && a.unit === 'count/min' ? 'pulse'
        : a.type === 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN' && a.unit === 'ms' ? 'hrv'
        : a.type === 'HKQuantityTypeIdentifierRespiratoryRate' && a.unit === 'count/min' ? 'respiratory'
        : a.type === 'HKQuantityTypeIdentifierOxygenSaturation' && a.unit === '%' ? 'oxygen' : null
      const rawValue = Number(a.value)
      // HealthKit XML stores oxygen saturation as a fraction with unit %. Accept explicit percentages too.
      const value = field === 'oxygen' && rawValue <= 1 ? rawValue * 100 : rawValue
      if (!field || !Number.isFinite(value) || value <= 0 || (field === 'oxygen' && value > 100)) return
      const day = bucket(date, a.sourceName)
      if (!day[field] || start >= day[field].at) day[field] = { at: start, value }
    }
  })
  return {
    write: (chunk: string) => parser.write(chunk),
    finish(): HealthDay[] {
      parser.close()
      const rows = [...days.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, d]) => ({
        date, sources: [...d.sources].sort(),
        nightMinutes: d.night.length ? sleepMinutes(d.night) : undefined,
        sleepMinutes: d.sleep.length ? sleepMinutes(d.sleep) : undefined,
        restingBpm: d.pulse?.value, hrvMs: d.hrv?.value, workouts: d.workouts.size || undefined,
        ...sleepStageTotals(d.stages), respiratoryRate:d.respiratory?.value, oxygenPercent:d.oxygen?.value,
      }))
      if (!rows.length && !allowEmpty) throw Error('Il file non contiene misure compatibili.')
      return rows
    },
  }
}

export async function readHealthFile(file: File) {
  const xml = healthXmlReader()
  const decoder = new TextDecoder()
  const parse = (data: Uint8Array) => xml.write(decoder.decode(data, { stream: true }))
  const zipped = /\.zip$/i.test(file.name)
  let found = false
  let complete = false
  const zip = new Unzip(entry => {
    if (!/(^|\/)(export|esportazione|exportar|exportación|exportation)\.xml$/i.test(entry.name) || found) return
    found = true
    entry.ondata = (error, data, final) => {
      if (error) throw error
      parse(data)
      complete = final
    }
    entry.start()
  })
  zip.register(UnzipInflate)
  for (let offset = 0; offset < file.size; offset += 65536) {
    const bytes = new Uint8Array(await file.slice(offset, offset + 65536).arrayBuffer())
    if (zipped) zip.push(bytes, offset + bytes.length === file.size)
    else parse(bytes)
  }
  if (zipped && !complete) throw Error('Archivio incompleto o XML assente. Estrai e seleziona il file XML di Apple Salute.')
  xml.write(decoder.decode())
  return xml.finish()
}
