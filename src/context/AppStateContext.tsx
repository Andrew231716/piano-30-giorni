import { mergeCloudDays, readKeyName, syncEvent, watchCloudDays } from '../lib/appleHealth/cloud'
import { isPulzIPhone, nativeHealth } from '../lib/appleHealth/native'
import { SCORE_KEYS, isClockTime, isValidWellbeingScore, wellbeingHistory } from '../lib/wellbeing'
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
  buildMediaEnrichedBackup,
  finalizeMediaImportStateCommit,
  importBackupWithMedia,
  rollbackMediaImport,
  wipeMediaLibrary,
  type MediaImportResult,
} from '../lib/mediaLibrary/mediaBackup'
import {
  journalUserMessage,
  recoverInterruptedMediaImport,
} from '../lib/mediaLibrary/mediaImportJournal'
import {
  exportAllMediaRecords,
  normalizeMediaRecord,
  replaceAllMediaAssets,
} from '../lib/mediaLibrary/mediaRepository'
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
  FoodItem,
  Habits,
  MealSlot,
  TabId,
  UserProfile,
  UserRecipe,
  WaistEntry,
  WeightEntry,
  WellbeingEntry,
  WorkoutSession,
  WorkoutSessionStatus,
} from '../types'
import { EMPTY_HABITS, createEmptyProgramState } from '../types'
import {
  findMealOverridesReferencingRecipe,
  findProgramsReferencingExercise,
  findProgramsReferencingRecipe,
} from '../content/exerciseResolve'
import {
  activateCustomProgram,
  archiveCustomProgram,
  createEmptyCustomProgram,
  duplicateBuiltinWorkoutPlan,
  duplicateCustomProgram,
} from '../lib/personalization/customPrograms'
import {
  activateUserExercise,
  archiveUserExercise,
  createDraftUserExercise,
  duplicateUserExercise,
  reopenUserExerciseAsDraft,
  submitUserExerciseForReview,
  validateUserExercise,
} from '../lib/personalization/exerciseValidation'
import {
  computeRecipeNutritionFromFoods,
  findRecipesReferencingFood,
} from '../lib/personalization/foodNutrition'
import { validateFoodItem } from '../lib/personalization/foodValidation'
import { validateUserRecipe } from '../lib/personalization/recipeValidation'
import {
  newUserFoodId,
  newUserRecipeId,
  type CustomProgram,
  type CustomProgramWorkoutDay,
  type UserExercise,
  type UserRecipeStatus,
} from '../lib/personalization/types'

type AppContextValue = {
  state: AppState
  tab: TabId
  setTab: (tab: TabId) => void
  selectedPlanDay: number | null
  setSelectedPlanDay: (day: number | null) => void
  /** Messaggio recovery import media (reload a metà). */
  mediaRecoveryMessage: string | null
  clearMediaRecoveryMessage: () => void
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
  /** Backup V4+media (JSON con mediaBundle base64). */
  exportJsonWithMedia: () => Promise<string>
  exportCsv: () => string
  /** Valida un backup senza modificare lo stato corrente. */
  validateImport: (json: string) => ImportResult
  /**
   * Import staged con media IndexedDB.
   * Compatibile con V1–V4 e con backup v4-media.
   * Non atomico assoluto tra localStorage e IndexedDB: usa snapshot + rollback.
   */
  importBackupWithMediaAsync: (json: string) => Promise<MediaImportResult>
  /** Applica uno stato già validato (sostituzione atomica localStorage). */
  applyImportedState: (next: AppState) => void
  resetAll: () => void
  startNewCycle: () => void
  setMealCompleted: (date: string, slot: MealSlot, done: boolean) => void
  setMealOverride: (date: string, slot: MealSlot, mealId: string | null) => void
  upsertFoodItem: (
    input: Omit<FoodItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) => { ok: true; value: FoodItem } | { ok: false; errors: string[] }
  deleteFoodItem: (
    id: string,
  ) => { ok: true } | { ok: false; errors: string[]; referencedBy: { id: string; name: string }[] }
  upsertUserRecipe: (
    input: Omit<UserRecipe, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) => { ok: true; value: UserRecipe } | { ok: false; errors: string[] }
  duplicateUserRecipe: (
    id: string,
  ) => { ok: true; value: UserRecipe } | { ok: false; errors: string[] }
  setUserRecipeStatus: (
    id: string,
    status: UserRecipeStatus,
  ) => { ok: true; value: UserRecipe } | { ok: false; errors: string[] }
  upsertUserExercise: (
    input: Omit<UserExercise, 'id' | 'status' | 'createdAt' | 'updatedAt'> & {
      id?: string
    },
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  duplicateUserExerciseById: (
    id: string,
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  submitUserExerciseReview: (
    id: string,
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  activateUserExerciseById: (
    id: string,
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  archiveUserExerciseById: (
    id: string,
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  reopenUserExerciseById: (
    id: string,
  ) => { ok: true; value: UserExercise } | { ok: false; errors: string[] }
  deleteUserExercise: (
    id: string,
  ) =>
    | { ok: true }
    | {
        ok: false
        errors: string[]
        referencedBy: { id: string; name: string }[]
      }
  createTrainingProgram: (input: {
    name: string
    description?: string
    durationDays?: number
  }) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  duplicateBuiltinTrainingProgram: (
    name?: string,
  ) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  duplicateTrainingProgram: (
    id: string,
    name?: string,
  ) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  updateTrainingProgram: (
    id: string,
    patch: {
      name?: string
      description?: string
      trainingDays?: CustomProgramWorkoutDay[]
    },
  ) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  activateTrainingProgram: (
    id: string,
  ) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  archiveTrainingProgram: (
    id: string,
  ) => { ok: true; value: CustomProgram } | { ok: false; errors: string[] }
  recordWorkoutSession: (input: {
    date: string
    dayNumber: number
    personalProgramId?: string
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
  const [mediaRecoveryMessage, setMediaRecoveryMessage] = useState<string | null>(
    null,
  )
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

  useEffect(() => {
    if (isPulzIPhone) return
    return watchCloudDays(days => {
      if (days.length) setState(prev => ({ ...prev, healthHistory: mergeCloudDays(prev.healthHistory, days) }))
    })
  }, [])

  /** Ripresa import media interrotto (reload / crash a metà). */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const result = await recoverInterruptedMediaImport({
          fromStored: normalizeMediaRecord,
          replaceAllMediaAssets,
        })
        if (cancelled) return
        const msg = journalUserMessage(result)
        if (msg) setMediaRecoveryMessage(msg)
        if (result.ok && result.action === 'applied_pending_state' && result.state) {
          skipInitialSave.current = false
          setState(result.state)
        }
      } catch {
        /* non bloccare l’app */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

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
  const exportJsonWithMedia = useCallback(async () => {
    return buildMediaEnrichedBackup(exportStateJson(state))
  }, [state])
  const exportCsv = useCallback(() => exportWeightsCsv(state), [state])

  const validateImport = useCallback((json: string): ImportResult => {
    return importBackupJson(json)
  }, [])

  const importBackupWithMediaAsync = useCallback(
    async (json: string): Promise<MediaImportResult> => {
      let previous: Awaited<ReturnType<typeof exportAllMediaRecords>> = []
      try {
        previous = await exportAllMediaRecords()
      } catch {
        previous = []
      }
      const result = await importBackupWithMedia(json, { previousMedia: previous })
      if (!result.ok) return result
      try {
        skipInitialSave.current = false
        setState(result.state)
        setSelectedPlanDay(null)
        // saveState parte dall’effect; finalizziamo journal dopo aver
        // scritto subito anche localStorage per ridurre la finestra di crash.
        saveState(result.state)
        await finalizeMediaImportStateCommit()
        return { ...result, stage: 'state_committed' }
      } catch (err) {
        const rb = await rollbackMediaImport(previous)
        return {
          ok: false,
          error: rb.ok
            ? err instanceof Error
              ? err.message
              : 'Applicazione stato fallita; immagini ripristinate.'
            : `Applicazione stato fallita e rollback immagini non riuscito: ${rb.error}`,
          stage: rb.ok ? 'rolled_back' : 'rollback_failed',
          previousStatePreserved: rb.ok,
          code: rb.ok ? 'state_apply' : 'rollback_failed',
        }
      }
    },
    [],
  )

  const applyImportedState = useCallback((next: AppState) => {
    skipInitialSave.current = false
    setState(next)
    setSelectedPlanDay(null)
  }, [])

  const resetAll = useCallback(() => {
    if (isPulzIPhone) void nativeHealth.disconnect().catch(() => {})
    localStorage.removeItem(readKeyName)
    window.dispatchEvent(new Event(syncEvent))
    clearState()
    void wipeMediaLibrary().catch(() => {
      /* IndexedDB assente: ignora */
    })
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
      personalProgramId?: string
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
          personalProgramId: input.personalProgramId,
          status: input.status,
          completedAt: new Date().toISOString(),
          discomfort: input.discomfort,
          notes: input.notes,
        }
        const others = program.workoutSessions.filter((s) => s.date !== input.date || (input.personalProgramId ? s.personalProgramId!==input.personalProgramId || s.dayNumber!==input.dayNumber : !!s.personalProgramId))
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

  const upsertFoodItem = useCallback(
    (
      input: Omit<FoodItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    ) => {
      const now = new Date().toISOString()
      let result:
        | { ok: true; value: FoodItem }
        | { ok: false; errors: string[] } = {
        ok: false,
        errors: ['Errore sconosciuto'],
      }
      setState((prev) => {
        const existingIds = new Set(
          prev.userFoodLibrary
            .filter((f) => f.id !== input.id)
            .map((f) => f.id),
        )
        const candidate: FoodItem = {
          ...input,
          id: input.id ?? newUserFoodId(),
          createdAt:
            prev.userFoodLibrary.find((f) => f.id === input.id)?.createdAt ??
            now,
          updatedAt: now,
        }
        const validated = validateFoodItem(candidate, { existingIds })
        if (!validated.ok) {
          result = validated
          return prev
        }
        const others = prev.userFoodLibrary.filter(
          (f) => f.id !== validated.value.id,
        )
        const nextFoods = [...others, validated.value]
        const foodsById = new Map(nextFoods.map((f) => [f.id, f]))
        // Ricalcola macro delle ricette collegate (per porzione) se il calcolo è completo.
        const nextRecipes = prev.userRecipeLibrary.map((recipe) => {
          if (
            !recipe.ingredients.some((i) => i.foodItemId === validated.value.id)
          ) {
            return recipe
          }
          const nutrition = computeRecipeNutritionFromFoods(
            recipe.ingredients,
            foodsById,
            recipe.servings,
          )
          if (nutrition.completeness !== 'complete') return recipe
          return {
            ...recipe,
            macros: nutrition.perServing,
            updatedAt: now,
          }
        })
        result = { ok: true, value: validated.value }
        return {
          ...prev,
          userFoodLibrary: nextFoods,
          userRecipeLibrary: nextRecipes,
        }
      })
      return result
    },
    [],
  )

  const deleteFoodItem = useCallback((id: string) => {
    let result:
      | { ok: true }
      | {
          ok: false
          errors: string[]
          referencedBy: { id: string; name: string }[]
        } = { ok: true }
    setState((prev) => {
      const referencedBy = findRecipesReferencingFood(id, prev.userRecipeLibrary)
      if (referencedBy.length > 0) {
        result = {
          ok: false,
          errors: [
            'Impossibile eliminare: alimento usato in una o più ricette.',
          ],
          referencedBy,
        }
        return prev
      }
      return {
        ...prev,
        userFoodLibrary: prev.userFoodLibrary.filter((f) => f.id !== id),
      }
    })
    return result
  }, [])

  const upsertUserRecipe = useCallback(
    (
      input: Omit<UserRecipe, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    ) => {
      const now = new Date().toISOString()
      let result:
        | { ok: true; value: UserRecipe }
        | { ok: false; errors: string[] } = {
        ok: false,
        errors: ['Errore sconosciuto'],
      }
      setState((prev) => {
        const existingIds = new Set(
          prev.userRecipeLibrary
            .filter((r) => r.id !== input.id)
            .map((r) => r.id),
        )
        const knownFoodIds = new Set(prev.userFoodLibrary.map((f) => f.id))
        const candidate: UserRecipe = {
          ...input,
          id: input.id ?? newUserRecipeId(),
          createdAt:
            prev.userRecipeLibrary.find((r) => r.id === input.id)?.createdAt ??
            now,
          updatedAt: now,
        }
        if (candidate.status === 'active') {
          const foodsById = new Map(
            prev.userFoodLibrary.map((f) => [f.id, f]),
          )
          const nutrition = computeRecipeNutritionFromFoods(
            candidate.ingredients,
            foodsById,
            candidate.servings,
          )
          if (nutrition.completeness !== 'complete') {
            result = {
              ok: false,
              errors: [
                'Ricetta active: calcolo nutrizionale incompleto (collega tutti gli alimenti).',
              ],
            }
            return prev
          }
        }
        const validated = validateUserRecipe(candidate, {
          existingIds,
          knownFoodIds,
        })
        if (!validated.ok) {
          result = validated
          return prev
        }
        const others = prev.userRecipeLibrary.filter(
          (r) => r.id !== validated.value.id,
        )
        result = { ok: true, value: validated.value }
        return {
          ...prev,
          userRecipeLibrary: [...others, validated.value],
        }
      })
      return result
    },
    [],
  )

  const duplicateUserRecipe = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserRecipe }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Ricetta non trovata.'],
    }
    setState((prev) => {
      const source = prev.userRecipeLibrary.find((r) => r.id === id)
      if (!source) return prev
      const now = new Date().toISOString()
      const copy: UserRecipe = {
        ...structuredClone(source),
        id: newUserRecipeId(),
        name: `${source.name} (copia)`,
        status: 'draft',
        createdAt: now,
        updatedAt: now,
      }
      const validated = validateUserRecipe(copy, {
        knownFoodIds: new Set(prev.userFoodLibrary.map((f) => f.id)),
      })
      if (!validated.ok) {
        result = validated
        return prev
      }
      result = { ok: true, value: validated.value }
      return {
        ...prev,
        userRecipeLibrary: [...prev.userRecipeLibrary, validated.value],
      }
    })
    return result
  }, [])

  const setUserRecipeStatus = useCallback(
    (id: string, status: UserRecipeStatus) => {
      let result:
        | { ok: true; value: UserRecipe }
        | { ok: false; errors: string[] } = {
        ok: false,
        errors: ['Ricetta non trovata.'],
      }
      setState((prev) => {
        const source = prev.userRecipeLibrary.find((r) => r.id === id)
        if (!source) return prev

        if (status === 'archived') {
          const inPrograms = findProgramsReferencingRecipe(
            id,
            prev.customPrograms,
          )
          const inOverrides = findMealOverridesReferencingRecipe(
            id,
            prev.program?.mealOverridesByDate ?? {},
          )
          if (inPrograms.length > 0 || inOverrides.length > 0) {
            result = {
              ok: false,
              errors: [
                'Impossibile archiviare: ricetta ancora referenziata in programmi o sostituzioni pasti.',
              ],
            }
            return prev
          }
        }

        if (status === 'active') {
          const foodsById = new Map(
            prev.userFoodLibrary.map((f) => [f.id, f]),
          )
          const nutrition = computeRecipeNutritionFromFoods(
            source.ingredients,
            foodsById,
            source.servings,
          )
          if (nutrition.completeness !== 'complete') {
            result = {
              ok: false,
              errors: [
                'Attivazione rifiutata: calcolo nutrizionale incompleto (collega tutti gli alimenti con quantità in g).',
              ],
            }
            return prev
          }
        }

        const next = {
          ...source,
          status,
          updatedAt: new Date().toISOString(),
        }
        const validated = validateUserRecipe(next, {
          knownFoodIds: new Set(prev.userFoodLibrary.map((f) => f.id)),
        })
        if (!validated.ok) {
          result = validated
          return prev
        }
        result = { ok: true, value: validated.value }
        return {
          ...prev,
          userRecipeLibrary: prev.userRecipeLibrary.map((r) =>
            r.id === id ? validated.value : r,
          ),
        }
      })
      return result
    },
    [],
  )

  const upsertUserExercise = useCallback(
    (
      input: Omit<UserExercise, 'id' | 'status' | 'createdAt' | 'updatedAt'> & {
        id?: string
      },
    ) => {
      let result:
        | { ok: true; value: UserExercise }
        | { ok: false; errors: string[] } = {
        ok: false,
        errors: ['Errore sconosciuto'],
      }
      setState((prev) => {
        const existing = input.id
          ? prev.userExerciseLibrary.find((e) => e.id === input.id)
          : undefined
        if (existing?.status === 'active' || existing?.status === 'pending_review') {
          // Modifica contenuto senza cambiare status; safety ricalcolata.
          const candidate: UserExercise = {
            ...existing,
            ...input,
            id: existing.id,
            status: existing.status,
            createdAt: existing.createdAt,
            updatedAt: new Date().toISOString(),
          }
          const validated = validateUserExercise(candidate, {
            requireSafety: true,
          })
          if (!validated.ok) {
            result = validated
            return prev
          }
          result = { ok: true, value: validated.value }
          return {
            ...prev,
            userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
              e.id === validated.value.id ? validated.value : e,
            ),
          }
        }
        if (existing) {
          const candidate: UserExercise = {
            ...existing,
            ...input,
            id: existing.id,
            status: existing.status === 'archived' ? 'archived' : 'draft',
            createdAt: existing.createdAt,
            updatedAt: new Date().toISOString(),
          }
          const validated = validateUserExercise(candidate, {
            requireSafety: false,
          })
          if (!validated.ok) {
            result = validated
            return prev
          }
          result = { ok: true, value: validated.value }
          return {
            ...prev,
            userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
              e.id === validated.value.id ? validated.value : e,
            ),
          }
        }
        const created = createDraftUserExercise(input)
        if (!created.ok) {
          result = created
          return prev
        }
        result = created
        return {
          ...prev,
          userExerciseLibrary: [...prev.userExerciseLibrary, created.value],
        }
      })
      return result
    },
    [],
  )

  const duplicateUserExerciseById = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserExercise }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Esercizio non trovato.'],
    }
    setState((prev) => {
      const source = prev.userExerciseLibrary.find((e) => e.id === id)
      if (!source) return prev
      const dup = duplicateUserExercise(source)
      if (!dup.ok) {
        result = dup
        return prev
      }
      result = dup
      return {
        ...prev,
        userExerciseLibrary: [...prev.userExerciseLibrary, dup.value],
      }
    })
    return result
  }, [])

  const submitUserExerciseReview = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserExercise }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Esercizio non trovato.'],
    }
    setState((prev) => {
      const source = prev.userExerciseLibrary.find((e) => e.id === id)
      if (!source) return prev
      const next = submitUserExerciseForReview(source)
      if (!next.ok) {
        result = next
        return prev
      }
      result = next
      return {
        ...prev,
        userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
          e.id === id ? next.value : e,
        ),
      }
    })
    return result
  }, [])

  const activateUserExerciseById = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserExercise }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Esercizio non trovato.'],
    }
    setState((prev) => {
      const source = prev.userExerciseLibrary.find((e) => e.id === id)
      if (!source) return prev
      const next = activateUserExercise(source, prev.profile.health)
      if (!next.ok) {
        result = next
        return prev
      }
      result = next
      return {
        ...prev,
        userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
          e.id === id ? next.value : e,
        ),
      }
    })
    return result
  }, [])

  const archiveUserExerciseById = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserExercise }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Esercizio non trovato.'],
    }
    setState((prev) => {
      const source = prev.userExerciseLibrary.find((e) => e.id === id)
      if (!source) return prev
      const referencedBy = findProgramsReferencingExercise(
        id,
        prev.customPrograms,
      )
      if (referencedBy.length > 0) {
        result = {
          ok: false,
          errors: [
            `Impossibile archiviare: esercizio usato in ${referencedBy.map((p) => p.name).join(', ')}.`,
          ],
        }
        return prev
      }
      const next = archiveUserExercise(source)
      if (!next.ok) {
        result = next
        return prev
      }
      result = next
      return {
        ...prev,
        userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
          e.id === id ? next.value : e,
        ),
      }
    })
    return result
  }, [])

  const reopenUserExerciseById = useCallback((id: string) => {
    let result:
      | { ok: true; value: UserExercise }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Esercizio non trovato.'],
    }
    setState((prev) => {
      const source = prev.userExerciseLibrary.find((e) => e.id === id)
      if (!source) return prev
      const next = reopenUserExerciseAsDraft(source)
      if (!next.ok) {
        result = next
        return prev
      }
      result = next
      return {
        ...prev,
        userExerciseLibrary: prev.userExerciseLibrary.map((e) =>
          e.id === id ? next.value : e,
        ),
      }
    })
    return result
  }, [])

  const deleteUserExercise = useCallback((id: string) => {
    let result:
      | { ok: true }
      | {
          ok: false
          errors: string[]
          referencedBy: { id: string; name: string }[]
        } = { ok: true }
    setState((prev) => {
      const referencedBy = findProgramsReferencingExercise(
        id,
        prev.customPrograms,
      )
      if (referencedBy.length > 0) {
        result = {
          ok: false,
          errors: [
            'Impossibile eliminare: esercizio usato in uno o più programmi.',
          ],
          referencedBy,
        }
        return prev
      }
      return {
        ...prev,
        userExerciseLibrary: prev.userExerciseLibrary.filter((e) => e.id !== id),
      }
    })
    return result
  }, [])

  const createTrainingProgram = useCallback(
    (input: { name: string; description?: string; durationDays?: number }) => {
      const program = createEmptyCustomProgram({
        name: input.name,
        description: input.description,
        type: 'training',
        durationDays: Math.min(30,Math.max(1,Math.trunc(input.durationDays??7))),
      })
      setState((prev) => ({
        ...prev,
        customPrograms: [...prev.customPrograms, program],
      }))
      return { ok: true as const, value: program }
    },
    [],
  )

  const duplicateBuiltinTrainingProgram = useCallback((name?: string) => {
    const program = duplicateBuiltinWorkoutPlan(name)
    setState((prev) => ({
      ...prev,
      customPrograms: [...prev.customPrograms, program],
    }))
    return { ok: true as const, value: program }
  }, [])

  const duplicateTrainingProgram = useCallback((id: string, name?: string) => {
    let result:
      | { ok: true; value: CustomProgram }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Programma non trovato.'],
    }
    setState((prev) => {
      const source = prev.customPrograms.find((p) => p.id === id)
      if (!source) return prev
      const copy = duplicateCustomProgram(source, name)
      result = { ok: true, value: copy }
      return { ...prev, customPrograms: [...prev.customPrograms, copy] }
    })
    return result
  }, [])

  const updateTrainingProgram = useCallback(
    (
      id: string,
      patch: {
        name?: string
        description?: string
        trainingDays?: CustomProgramWorkoutDay[]
      },
    ) => {
      let result:
        | { ok: true; value: CustomProgram }
        | { ok: false; errors: string[] } = {
        ok: false,
        errors: ['Programma non trovato.'],
      }
      setState((prev) => {
        const source = prev.customPrograms.find((p) => p.id === id)
        if (!source) return prev
        if (source.status === 'archived') {
          result = {
            ok: false,
            errors: ['Un programma archiviato non può essere modificato.'],
          }
          return prev
        }
        const next: CustomProgram = {
          ...source,
          name: patch.name?.trim() || source.name,
          description:
            patch.description !== undefined
              ? patch.description.trim()
              : source.description,
          trainingDays: patch.trainingDays ?? source.trainingDays,
          // Modifiche ai giorni riportano a draft se era active (ri-validazione obbligatoria).
          status:
            patch.trainingDays && source.status === 'active'
              ? 'draft'
              : source.status,
          updatedAt: new Date().toISOString(),
        }
        result = { ok: true, value: next }
        return {
          ...prev,
          customPrograms: prev.customPrograms.map((p) =>
            p.id === id ? next : p,
          ),
        }
      })
      return result
    },
    [],
  )

  const activateTrainingProgram = useCallback((id: string) => {
    let result:
      | { ok: true; value: CustomProgram }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Programma non trovato.'],
    }
    setState((prev) => {
      const source = prev.customPrograms.find((p) => p.id === id)
      if (!source) return prev
      const activated = activateCustomProgram(source, {
        userRecipes: prev.userRecipeLibrary,
        userExercises: prev.userExerciseLibrary,
        clinicianClearedActivity: prev.profile.health.clinicianClearedActivity,
      })
      if (!activated.ok) {
        result = activated
        return prev
      }
      result = activated
      // Un solo programma training/combined active alla volta.
      const demoted = prev.customPrograms.map((p) => {
        if (p.id === id) return activated.value
        if (
          p.status === 'active' &&
          (p.type === 'training' || p.type === 'combined')
        ) {
          return { ...p, status: 'draft' as const, updatedAt: activated.value.updatedAt }
        }
        return p
      })
      return { ...prev, customPrograms: demoted }
    })
    return result
  }, [])

  const archiveTrainingProgram = useCallback((id: string) => {
    let result:
      | { ok: true; value: CustomProgram }
      | { ok: false; errors: string[] } = {
      ok: false,
      errors: ['Programma non trovato.'],
    }
    setState((prev) => {
      const source = prev.customPrograms.find((p) => p.id === id)
      if (!source) return prev
      const next = archiveCustomProgram(source)
      result = { ok: true, value: next }
      return {
        ...prev,
        customPrograms: prev.customPrograms.map((p) =>
          p.id === id ? next : p,
        ),
      }
    })
    return result
  }, [])

  const setWellbeing = useCallback((date: string, patch: Partial<WellbeingEntry>) => {
    setState((prev) => {
      const program = prev.program ?? createEmptyProgramState()
      const current = wellbeingHistory(prev)[date] ?? { date }
      const next: WellbeingEntry = { ...current, date }

      for (const key of SCORE_KEYS) {
        if (!(key in patch)) continue
        const score = patch[key]
        if (score === undefined) delete next[key]
        else if (isValidWellbeingScore(score)) next[key] = score
        else return prev
      }
      for (const key of ['bedtime', 'wakeTime'] as const) {
        if (!(key in patch)) continue
        const value = patch[key]
        if (value === undefined) delete next[key]
        else if (isClockTime(value)) next[key] = value
        else return prev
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

  const clearMediaRecoveryMessage = useCallback(() => {
    setMediaRecoveryMessage(null)
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      tab,
      setTab,
      selectedPlanDay,
      setSelectedPlanDay,
      mediaRecoveryMessage,
      clearMediaRecoveryMessage,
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
      exportJsonWithMedia,
      exportCsv,
      validateImport,
      importBackupWithMediaAsync,
      applyImportedState,
      resetAll,
      startNewCycle,
      setMealCompleted,
      setMealOverride,
      upsertFoodItem,
      deleteFoodItem,
      upsertUserRecipe,
      duplicateUserRecipe,
      setUserRecipeStatus,
      upsertUserExercise,
      duplicateUserExerciseById,
      submitUserExerciseReview,
      activateUserExerciseById,
      archiveUserExerciseById,
      reopenUserExerciseById,
      deleteUserExercise,
      createTrainingProgram,
      duplicateBuiltinTrainingProgram,
      duplicateTrainingProgram,
      updateTrainingProgram,
      activateTrainingProgram,
      archiveTrainingProgram,
      recordWorkoutSession,
      setWellbeing,
    }),
    [
      state,
      tab,
      selectedPlanDay,
      mediaRecoveryMessage,
      clearMediaRecoveryMessage,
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
      exportJsonWithMedia,
      exportCsv,
      validateImport,
      importBackupWithMediaAsync,
      applyImportedState,
      resetAll,
      startNewCycle,
      setMealCompleted,
      setMealOverride,
      upsertFoodItem,
      deleteFoodItem,
      upsertUserRecipe,
      duplicateUserRecipe,
      setUserRecipeStatus,
      upsertUserExercise,
      duplicateUserExerciseById,
      submitUserExerciseReview,
      activateUserExerciseById,
      archiveUserExerciseById,
      reopenUserExerciseById,
      deleteUserExercise,
      createTrainingProgram,
      duplicateBuiltinTrainingProgram,
      duplicateTrainingProgram,
      updateTrainingProgram,
      activateTrainingProgram,
      archiveTrainingProgram,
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
