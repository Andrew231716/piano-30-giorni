# Sprint 2 — Premium Food Personalization

**Branch:** `cursor/food-personalization-986a`  
(richiesta: `feature/food-personalization`; base obbligatoria Sprint 1)  
**Base:** `cursor/personalization-data-foundations-986a` @ `e691905`  
**Data:** 2026-12-01 (Europe/Rome)

## Verifica pre-sprint

| Check | Esito |
|-------|--------|
| Branch Sprint 1 presente | sì (`e691905`) |
| Test Sprint 1 | 182/182 PASS |
| Branch creato da Sprint 1 | sì |

---

## 1. Funzionalità implementate

- Libreria **alimenti personali**: lista, ricerca, filtro categoria, crea/modifica, elimina con conferma e blocco se referenziato da ricette.
- Editor **ricette personali**: ingredienti (link FoodItem), porzioni, preparazione riordinabile, bozza/pubblica/archivia/duplica, anteprima, calcolo nutrizionale.
- Integrazione pasti: `MEAL_LIBRARY ∪ userRecipeLibrary (active)` via `mealCatalog`.
- Sostituzione pasto con ricetta personale; persistenza override; ripristino; totali giornalieri aggiornati.
- Modal scrollabile (mobile).

## 2. Componenti aggiunti / modificati

**Nuovi**

- `src/components/program/FoodLibraryPanel.tsx`
- `src/components/program/RecipeLibraryPanel.tsx`
- `src/content/mealCatalog.ts`
- `src/lib/personalization/foodNutrition.ts`
- `src/lib/personalization/foodPersonalization.test.ts`
- `e2e/food-personalization.spec.ts`

**Modificati**

- `AppStateContext` — `upsertFoodItem`, `deleteFoodItem`, `upsertUserRecipe`, `duplicateUserRecipe`, `setUserRecipeStatus`
- `DayMealsPanel`, `Nutrition` (tab Alimenti/Ricette)
- `programNutrition` — lookup opzionale
- `recipeValidation` / tipi — `UserRecipeIngredient.foodItemId?`
- `e2e/helpers.ts` — `todayIso` allineato a `Europe/Rome`
- CSS modal + liste personali

## 3. Modello dati

Schema 4 invariato nella struttura top-level. Estensione motivata:

- `UserRecipeIngredient.foodItemId?: string` per collegare `FoodItem` senza inventare macro.

## 4. Gestione nutrizionale

- Atwater + `parseIngredientAmount` riusati.
- `computeRecipeNutritionFromFoods`: solo da FoodItem + grammi convertibili.
- Completeness `complete | partial | none`; UI non presenta dati incompleti come verificati.
- Pubblicazione con calcolo completo usa totali calcolati; altrimenti macro dichiarati espliciti.

## 5. Integrazione pasti

- `resolveMealById` / `createMealLookup` / `listSelectableMeals`
- Swap: alternative piano + ricette `active`
- Badge “Ricetta personale”; MEAL_PLAN_30 non mutato

## 6. Backup

- Librerie in export JSON Schema 4
- Import V4 valida `foodItemId` contro libreria alimenti
- V1–V3 restano importabili (migrazione a 4)
- Import atomico invariato

## 7. Test

| Suite | Esito |
|-------|--------|
| `npm test -- --run` | **192/192 PASS** |
| `npm run lint` | OK (warning preesistente) |
| `npm run build` | OK |
| `npm run test:e2e` | **32/32 PASS** |
| Viewport overflow 320–1280 | PASS (food-personalization + nutrition-mobile) |

## 8. Visual QA

Artifact: `/opt/cursor/artifacts/sprint2/`

- `nutrition-programma-390.png`
- `nutrition-alimenti-390.png`
- `nutrition-ricette-390.png`

## 9. Commit

Vedi git log sul branch `cursor/food-personalization-986a`.

## 10. Problemi residui

- Editor ricette lungo su viewport bassi: mitigato con modal `max-height` + scroll; UX Sprint 3 può spezzare wizard.
- Ricette `draft` non selezionabili nello swap (solo `active`); override già salvati restano visibili.
- Nessuna immagine utente (Sprint 4 IndexedDB).
- Tab Alimentazione più numerosi: su 320px lo scroll orizzontale dei tab va monitorato (overflow pagina OK).

## Indicazioni Sprint 3

Personalizzazione allenamento / editor esercizi riusando stati Schema 4 e safety esistente.

---

Nessun merge · nessun deploy · nessuna modifica a `main` · nessuna PR.
