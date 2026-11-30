# Sprint 1 — Personalization Data Foundations (Schema 4)

**Branch:** `cursor/personalization-data-foundations-986a`  
(richiesta: `feature/personalization-data-foundations`; prefisso cloud agent: `cursor/*-986a`)  
**Base:** `main` @ post PR #7  
**Data:** 2026-11-30 (Europe/Rome)

---

## 1. Architettura Schema 4

`SCHEMA_VERSION = 4`. Chiave localStorage **invariata**: `piano30.state.v1`.

`AppState` esteso (additivo, nessuna proprietà esistente rinominata/rimossa):

| Campo | Tipo | Note |
|-------|------|------|
| *(campi schema ≤3)* | invariati | profile, weight/waist, dailyLogs, cycleArchives, program |
| `userFoodLibrary` | `FoodItem[]` | vuota dopo migrazione 3→4 |
| `userRecipeLibrary` | `UserRecipe[]` | id `user-recipe-*` |
| `userExerciseLibrary` | `UserExercise[]` | stati draft → pending_review → active |
| `customPrograms` | `CustomProgram[]` | copie utente; built-in immutabili |

Migrazione tollerante (`parseAppState` / `loadState`): qualsiasi payload ≤3 → schema 4 con librerie vuote, dati precedenti preservati.  
Import rigoroso (`parseBackupStrict`): V1/V2/V3 ancora accettati (migrazione a 4 + librerie vuote); V4 richiede librerie presenti e riferimenti risolvibili.

---

## 2. Tipi introdotti

Modulo: `src/lib/personalization/types.ts` (re-export da `src/types.ts`).

- **FoodItem** — macros per 100 g, categoria, timestamp  
- **UserRecipe** — ingredienti, porzioni, steps, macros, status draft/active/archived  
- **UserExercise** — istruzioni, dose, equipment, constraints/safetyNotes, status draft/pending_review/active  
- **CustomProgram** — type nutrition|training|combined, status draft|active|archived, `nutritionDays` / `trainingDays` con `RecipeRef` / `ExerciseRef`  
- Prefissi ID stabili: `user-food-`, `user-recipe-`, `user-ex-`, `user-prog-`

Nessun campo immagine/blob (Sprint 4 / IndexedDB).

---

## 3. Funzioni implementate

| Area | API |
|------|-----|
| Cibo | `validateFoodItem`, `validateFoodLibrary` |
| Ricette | `validateUserRecipe`, `validateUserRecipeLibrary` (Atwater + `parseIngredientAmount`) |
| Esercizi | `createDraftUserExercise`, `submitUserExerciseForReview`, `activateUserExercise`, `validateUserExercise*` — riuso `validateExerciseMetadata` |
| Programmi | `createEmptyCustomProgram`, `duplicateBuiltinMealPlan`, `duplicateBuiltinWorkoutPlan`, `duplicateCustomProgram`, `archiveCustomProgram`, `activateCustomProgram`, `snapshotBuiltinPlans` / `assertBuiltinPlansUntouched` |
| Persistenza | `migrateStateToSchema4`, `parsePersonalizationLibrariesTolerant` / `Strict` |
| Backup | `detectSchemaKind` + v4; override pasti ammettono ricette utente **solo se** in libreria |

---

## 4. Migrazioni

`migrateStateToSchema4`:

1. Copia profile/weight/waist/logs/archives/program senza reinterpretarli  
2. Parsa o inizializza librerie  
3. Imposta `profile.schemaVersion = 4`  
4. Idempotente  

`STORAGE_KEY` non cambia. Una sola fonte di verità.

---

## 5. Compatibilità backup

| Kind | Comportamento |
|------|----------------|
| V1 | OK → schema 4, `cycleArchives=[]`, program vuoto, librerie vuote |
| V2 | OK → schema 4, librerie vuote |
| V3 | OK → schema 4, program rigoroso (solo meal ID built-in), librerie vuote |
| V4 | OK solo se librerie complete + ref validi; override possono citare `user-recipe-*` presenti |
| unknown / malformato | rifiuto; **nessuna scrittura** storage |

---

## 6. Test e risultati

| Suite | Esito |
|-------|--------|
| `npm test -- --run` | **182/182 PASS** |
| `npm run lint` | OK (warning preesistente AppStateContext) |
| `npm run build` | OK |
| `npm run test:e2e` | **25/25 PASS** |

Copertura nuova: migrazione 3→4, idempotenza, food/recipe/exercise validation, transizioni stati, duplicazione programmi, immutabilità built-in, backup V1–V4, atomicità import, ref invalidi.

---

## 7. File modificati / aggiunti

**Nuovi**

- `src/lib/personalization/types.ts`
- `src/lib/personalization/foodValidation.ts`
- `src/lib/personalization/recipeValidation.ts`
- `src/lib/personalization/exerciseValidation.ts`
- `src/lib/personalization/customPrograms.ts`
- `src/lib/personalization/parseLibraries.ts`
- `src/lib/personalization/migrate.ts`
- `src/lib/personalization/index.ts`
- `src/lib/personalization/personalization.test.ts`
- `docs/SPRINT-1-PERSONALIZATION-DATA-FOUNDATIONS.md`

**Aggiornati**

- `src/types.ts` — SCHEMA_VERSION 4 + campi AppState  
- `src/lib/storage.ts` — default state con librerie  
- `src/lib/validation.ts` — migrate on parse  
- `src/lib/backupImport.ts` — V4 + ref integrity  
- `src/lib/cycleArchive.test.ts` — expect schema 4  

**Non toccati:** UI, Design System, MEAL_PLAN_30 / WORKOUT_PLAN_30 contenuti, dosi, exerciseSafety rules, prototypes/local-ai, IndexedDB.

---

## 8. Commit

Vedi messaggio git sul branch `cursor/personalization-data-foundations-986a`.

---

## 9. Rischi residui

- Override `program.mealOverridesByDate` ancora string ID: runtime UI non risolve ancora `user-recipe-*` (Sprint 2).  
- `CustomProgram` non è ancora “piano attivo” nell’app: built-in restano l’unica fonte UI.  
- Attivazione esercizi utente legata a `clinicianClearedActivity` — corretto per sicurezza, da spiegare in UX Sprint 3.  
- Archivi ciclo non includono librerie (by design); immagini ancora assenti.

---

## 10. Indicazioni Sprint 2

1. Editor alimenti/ricette su librerie Schema 4 (CRUD + validazione già pronta).  
2. Risoluzione pasti: built-in ∪ `userRecipeLibrary` in Today/Nutrition.  
3. Swap pasti verso ricette utente + aggiornamento strict import già supportato.  
4. Nessuna modifica ai 30 giorni built-in; solo copie `customPrograms` editabili.  
5. Non introdurre ancora IndexedDB immagini né AI.

---

## Regola finale

Nessun merge · nessun deploy · nessuna modifica a `main` · nessuna PR (salvo richiesta successiva).
