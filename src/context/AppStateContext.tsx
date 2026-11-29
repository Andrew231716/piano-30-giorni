import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  deriveDayStatus,
  getProgramDay,
} from '../lib/calculations'
import { startNewCycleState } from '../lib/cycleArchive'
import type { ImportResult } from '../lib/backupImport'
import {
  clearState,
  createDefaultState,
  didLoadUseFallback,
  exportStateJson,
  exportWeightsCsv,
  importBackupJson,
  loadState,
  saveState,
} from '../lib/storage'
import type {
  AppState,
  DailyLog,
  Habits,
  MealSlot,
  TabId,
  UserProfile,
  WaistEntry,
  WeightEntry,
  WellbeingEntry,
  WorkoutSession,
  WorkoutSessionStatus,
} from '../types'
import { EMPTY_HABITS, createEmptyProgramState } from '../types'

type AppContextValue = {
  state: AppState
  tab: TabId
  setTab: (tab: TabId) => void
  selectedPlanDay: number | null
  setSelectedPlanDay: (day: number | null) => void
  updateProfile: (patch: Partial<UserProfile>) => void
  completeOnboarding: (profile: UserProfile) => void
  getLogForDate: (date: string) => DailyLog
  upsertLog: (date: string, patch: Partial<DailyLog>) => void
  toggleHabit: (date: string, key: keyof Habits) => void
  addWeight: (entry: Omit<WeightEntry, 'id'>) => void
  updateWeight: (id: string, patch: Partial<WeightEntry>) => void
  deleteWeight: (id: string) => void
  addWaist: (entry: Omit<WaistEntry, 'id'>) => void
  updateWaist: (id: string, patch: Partial<WaistEntry>) => void
  deleteWaist: (id: string) => void
  exportJson: () => string
  exportCsv: () => string
  /** Valida un backup senza modificare lo stato corrente. */
  validateImport: (json: string) => ImportResult
  /** Applica uno stato già validato (sostituzione atomica). */
  applyImportedState: (next: AppState) => void
  resetAll: () => void
  startNewCycle: () => void
  setMealCompleted: (date: string, slot: MealSlot, done: boolean) => void
  setMealOverride: (date: string, slot: MealSlot, mealId: string | null) => void
  recordWorkoutSession: (input: {
    date: string
    dayNumber: number
    status: WorkoutSessionStatus
    discomfort?: string
    notes?: string
  }) => void
  setWellbeing: (date: string, patch: Partial<WellbeingEntry>) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function ensureLog(state: AppState, date: string): DailyLog {
  const existing = state.dailyLogs.find((l) => l.date === date)
  if (existing) return existing
  const info = getProgramDay(state.profile.startDate, date)
  const dayNumber =
    info.kind === 'active'
      ? info.dayNumber
      : info.kind === 'after'
        ? Math.min(30, info.dayNumber)
        : 0
  return {
    date,
    dayNumber,
    habits: { ...EMPTY_HABITS },
    dayStatus: 'not-started',
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState())
  const [tab, setTab] = useState<TabId>('oggi')
  const [selectedPlanDay, setSelectedPlanDay] = useState<number | null>(null)
  // Se il load ha usato i default per corruzione, non sovrascrivere subito
  // la chiave originale (resta disponibile la copia .corrupt).
  const skipInitialSave = useRef(didLoadUseFallback())

  useEffect(() => {
    if (skipInitialSave.current) {
      skipInitialSave.current = false
      return
    }
    saveState(state)
  }, [state])

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }))
  }, [])

  const completeOnboarding = useCallback((profile: UserProfile) => {
    setState((prev) => {
      const hasInitial = prev.weightEntries.some(
        (w) => w.note === 'Peso iniziale' || w.date === profile.startDate,
      )
      const weightEntries = hasInitial
        ? prev.weightEntries.map((w) =>
            w.note === 'Peso iniziale'
              ? { ...w, date: profile.startDate, weightKg: profile.startWeightKg }
              : w,
          )
        : [
            {
              id: crypto.randomUUID(),
              date: profile.startDate,
              weightKg: profile.startWeightKg,
              note: 'Peso iniziale',
            },
            ...prev.weightEntries,
          ]
      return {
        ...prev,
        profile: { ...profile, onboarded: true },
        weightEntries,
      }
    })
    setTab('oggi')
  }, [])

  const getLogForDate = useCallback(
    (date: string) => ensureLog(state, date),
    [state],
  )

  const upsertLog = useCallback((date: string, patch: Partial<DailyLog>) => {
    setState((prev) => {
      const base = ensureLog(prev, date)
      const next: DailyLog = {
        ...base,
        ...patch,
        date,
        habits: patch.habits ?? base.habits,
      }
      if (!patch.dayStatus && patch.habits) {
        next.dayStatus = deriveDayStatus(next.habits)
      }
      const others = prev.dailyLogs.filter((l) => l.date !== date)
      return { ...prev, dailyLogs: [...others, next] }
    })
  }, [])

  const toggleHabit = useCallback((date: string, key: keyof Habits) => {
    setState((prev) => {
      const base = ensureLog(prev, date)
      const habits = { ...base.habits, [key]: !base.habits[key] }
      const next: DailyLog = {
        ...base,
        habits,
        dayStatus: deriveDayStatus(habits),
      }
      const others = prev.dailyLogs.filter((l) => l.date !== date)
      return { ...prev, dailyLogs: [...others, next] }
    })
  }, [])

  const addWeight = useCallback((entry: Omit<WeightEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      weightEntries: [
        ...prev.weightEntries,
        { ...entry, id: crypto.randomUUID() },
      ],
    }))
  }, [])

  const updateWeight = useCallback((id: string, patch: Partial<WeightEntry>) => {
    setState((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.map((w) =>
        w.id === id ? { ...w, ...patch } : w,
      ),
    }))
  }, [])

  const deleteWeight = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.filter((w) => w.id !== id),
    }))
  }, [])

  const addWaist = useCallback((entry: Omit<WaistEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      waistEntries: [
        ...prev.waistEntries,
        { ...entry, id: crypto.randomUUID() },
      ],
    }))
  }, [])

  const updateWaist = useCallback((id: string, patch: Partial<WaistEntry>) => {
    setState((prev) => ({
      ...prev,
      waistEntries: prev.waistEntries.map((w) =>
        w.id === id ? { ...w, ...patch } : w,
      ),
    }))
  }, [])

  const deleteWaist = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      waistEntries: prev.waistEntries.filter((w) => w.id !== id),
    }))
  }, [])

  const exportJson = useCallback(() => exportStateJson(state), [state])
  const exportCsv = useCallback(() => exportWeightsCsv(state), [state])

  const validateImport = useCallback((json: string): ImportResult => {
    return importBackupJson(json)
  }, [])

  const applyImportedState = useCallback((next: AppState) => {
    skipInitialSave.current = false
    setState(next)
    setSelectedPlanDay(null)
  }, [])

  const resetAll = useCallback(() => {
    clearState()
    setState(createDefaultState())
    setTab('oggi')
    setSelectedPlanDay(null)
  }, [])

  const startNewCycle = useCallback(() => {
    setState((prev) => startNewCycleState(prev))
    setTab('oggi')
    setSelectedPlanDay(null)
  }, [])

  const setMealCompleted = useCallback(
    (date: string, slot: MealSlot, done: boolean) => {
      setState((prev) => {
        const program = prev.program ?? createEmptyProgramState()
        const day = { ...(program.mealsCompletedByDate[date] ?? {}) }
        day[slot] = done
        return {
          ...prev,
          program: {
            ...program,
            mealsCompletedByDate: {
              ...program.mealsCompletedByDate,
              [date]: day,
            },
          },
        }
      })
    },
    [],
  )

  const setMealOverride = useCallback(
    (date: string, slot: MealSlot, mealId: string | null) => {
      setState((prev) => {
        const program = prev.program ?? createEmptyProgramState()
        const day = { ...(program.mealOverridesByDate[date] ?? {}) }
        if (mealId == null) {
          delete day[slot]
        } else if (!mealId.trim()) {
          return prev
        } else {
          // Gli ID ammessi in UI arrivano dalla libreria; l’import rigoroso
          // verifica il catalogo. Qui si evita solo stringhe vuote.
          day[slot] = mealId
        }
        const nextOverrides = { ...program.mealOverridesByDate }
        if (Object.keys(day).length === 0) delete nextOverrides[date]
        else nextOverrides[date] = day
        return {
          ...prev,
          program: {
            ...program,
            mealOverridesByDate: nextOverrides,
          },
        }
      })
    },
    [],
  )

  const recordWorkoutSession = useCallback(
    (input: {
      date: string
      dayNumber: number
      status: WorkoutSessionStatus
      discomfort?: string
      notes?: string
    }) => {
      setState((prev) => {
        const program = prev.program ?? createEmptyProgramState()
        const session: WorkoutSession = {
          id: crypto.randomUUID(),
          date: input.date,
          dayNumber: input.dayNumber,
          status: input.status,
          completedAt: new Date().toISOString(),
          discomfort: input.discomfort,
          notes: input.notes,
        }
        const others = program.workoutSessions.filter((s) => s.date !== input.date)
        return {
          ...prev,
          program: {
            ...program,
            workoutSessions: [...others, session],
          },
        }
      })
    },
    [],
  )

  const setWellbeing = useCallback((date: string, patch: Partial<WellbeingEntry>) => {
    setState((prev) => {
      const program = prev.program ?? createEmptyProgramState()
      const current = program.wellbeingByDate[date] ?? { date }
      const next: WellbeingEntry = { ...current, date }

      if ('energy' in patch) {
        if (patch.energy === undefined) {
          delete next.energy
        } else if (
          typeof patch.energy === 'number' &&
          Number.isInteger(patch.energy) &&
          patch.energy >= 1 &&
          patch.energy <= 5
        ) {
          next.energy = patch.energy
        } else {
          return prev
        }
      }
      if ('sleep' in patch) {
        if (patch.sleep === undefined) {
          delete next.sleep
        } else if (
          typeof patch.sleep === 'number' &&
          Number.isInteger(patch.sleep) &&
          patch.sleep >= 1 &&
          patch.sleep <= 5
        ) {
          next.sleep = patch.sleep
        } else {
          return prev
        }
      }
      if ('notes' in patch) {
        if (patch.notes === undefined) delete next.notes
        else if (typeof patch.notes === 'string') {
          next.notes = patch.notes.slice(0, 1000)
        } else {
          return prev
        }
      }

      return {
        ...prev,
        program: {
          ...program,
          wellbeingByDate: {
            ...program.wellbeingByDate,
            [date]: next,
          },
        },
      }
    })
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      tab,
      setTab,
      selectedPlanDay,
      setSelectedPlanDay,
      updateProfile,
      completeOnboarding,
      getLogForDate,
      upsertLog,
      toggleHabit,
      addWeight,
      updateWeight,
      deleteWeight,
      addWaist,
      updateWaist,
      deleteWaist,
      exportJson,
      exportCsv,
      validateImport,
      applyImportedState,
      resetAll,
      startNewCycle,
      setMealCompleted,
      setMealOverride,
      recordWorkoutSession,
      setWellbeing,
    }),
    [
      state,
      tab,
      selectedPlanDay,
      updateProfile,
      completeOnboarding,
      getLogForDate,
      upsertLog,
      toggleHabit,
      addWeight,
      updateWeight,
      deleteWeight,
      addWaist,
      updateWaist,
      deleteWaist,
      exportJson,
      exportCsv,
      validateImport,
      applyImportedState,
      resetAll,
      startNewCycle,
      setMealCompleted,
      setMealOverride,
      recordWorkoutSession,
      setWellbeing,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppState deve essere usato dentro AppStateProvider')
  return ctx
}
