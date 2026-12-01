# Sprint 3.1 — Integration & Regression Audit

**Data:** 2026-12-01 (Europe/Rome)  
**Nessun merge / PR / deploy / modifica a main. Nessuno Schema 5. Nessuna nuova feature di prodotto.**

---

## 1. Branch e commit di partenza

| Campo | Valore |
|---|---|
| Branch sorgente | `cursor/training-personalization-986a` |
| HEAD partenza | `6f4d445` — feat(training): personal exercise library and custom workout programs |
| Ancestry | Sprint 1 `e691905` ✓ · Sprint 2 `49911da` ✓ · Sprint 3 `6f4d445` ✓ |
| Baseline pre-fix | 199 unit · 40 E2E · build PASS · lint warning Fast Refresh preesistente |

> Nota naming: richiesto `feature/personalization-integration-audit`; creato `cursor/personalization-integration-audit-986a` per la policy Cloud Agent (`cursor/*-986a`).

## 2. Branch e commit finale

| Campo | Valore |
|---|---|
| Branch | `cursor/personalization-integration-audit-986a` |
| Commit | *(vedi git log sul branch dopo push)* |

## 3. Stato Git

Working tree pulito dopo commit/push. Solo questo branch; `main` non toccato.

## 4. Problemi individuati

1. **Import bypass attivazione** — programmi `active` con ref non-active / senza `clinicianClearedActivity` accettati dallo strict import.
2. **Import esercizi `active` senza clinician** — status preservato senza gate.
3. **Load tollerante wipe-all** — un item corrotto azzerava l’intera libreria (contraddiceva il commento “scarta solo elementi invalidi”).
4. **`resolveMealById` draft** — draft risolti anche senza `includeDraft` (asimmetria vs esercizi).
5. **`parseSourceStrict` non strict** — source sconosciuto mutato silenziosamente in `blank`.
6. **`activateCustomProgram` path non-30** — saltava check strutturali (titolo/durata/blocchi vuoti).
7. **Archivio soft-orphan** — archiviare ricetta/esercizio referenziati lasciava ref vuoti.
8. **Macro ricetta** — calcolo completo salvava totali invece di per-porzione; edit alimento non ricalcolava ricette collegate; active senza calcolo completo possibile via status API.
9. **Copia built-in meal shallow** — rischio mutazione condivisa di array nested.
10. **Sessioni senza `programId`** — cambio programma non riscrive sessioni (corretto) ma la UI reinterpreta il piano del giorno corrente (rischio residuale di significato storico).

## 5. Problemi corretti

| Fix | Dove |
|---|---|
| Strict import: demote exercise `active`→`pending_review` se clinician ≠ true | `backupImport.ts` |
| Strict import: rifiuta programmi `active` che falliscono `activateCustomProgram` | `backupImport.ts` |
| Ref active richieste per programmi `active`; source strict reale; alternatives slots check | `parseLibraries.ts` |
| Tolerant load keep-valid per-item | `parseLibraries.ts` |
| Draft meal resolve solo con `includeDraft`; clone nested builtin meal | `mealCatalog.ts` |
| Check strutturali sempre su training custom | `customPrograms.ts` |
| Blocco archivio ricetta/esercizio se referenziati | `AppStateContext.tsx`, `exerciseResolve.ts` |
| Active recipe richiede nutrition complete; food upsert ricalcola macro per-porzione | `AppStateContext.tsx`, `RecipeLibraryPanel.tsx` |

## 6. Problemi non risolti (motivazioni)

| Residuo | Motivo |
|---|---|
| `WorkoutSession` senza `programId` / snapshot esercizi | Evitare Schema 5 / cambio semantica sessioni; sessioni non vengono mutate al cambio programma (verificato). |
| Override pasti verso ricette archiviate restano in storage | Display già non le risolve; rifiutare all’import romperebbe round-trip di override draft storici. |
| Warning Fast Refresh su `AppStateContext` | Preesistente; fuori scope. |
| Validatori `validate*Library` all-or-nothing sul path strict | Intenzionale per import rigoroso; il path load usa keep-valid. |

## 7. File modificati

- `src/lib/backupImport.ts`
- `src/lib/personalization/parseLibraries.ts`
- `src/lib/personalization/customPrograms.ts`
- `src/lib/personalization/integrationAudit.test.ts` *(nuovo)*
- `src/content/mealCatalog.ts`
- `src/content/exerciseResolve.ts`
- `src/context/AppStateContext.tsx`
- `src/components/program/RecipeLibraryPanel.tsx`
- `docs/SPRINT3.1_AUDIT_REPORT.md`
- `docs/sprint3.1-qa/*`

## 8. Test aggiunti

`integrationAudit.test.ts` (11 casi):

- draft meal resolve
- tolerant keep-valid foods
- reject active program + non-active exercise
- demote active exercise senza clinician
- reject training active senza clinician
- round-trip V4 librerie + sessioni + override
- structural activate non-30
- sessioni storiche dopo activate custom + built-in immutato
- draft exercise non risolto
- import V3 → Schema 4 librerie vuote
- import atomico JSON invalido

## 9. Risultati suite

| Suite | Baseline | Post-fix |
|---|---|---|
| `npm test -- --run` | 199 PASS | **210 PASS** (+11) |
| `npm run lint` | warning Fast Refresh | stesso + nessun warning nuovo a commit (rimossi unused) |
| `npm run build` | PASS | **PASS** |
| `npm run test:e2e` | 40 PASS | **40 PASS** |

Warning nuovi: nessuno residuo oltre Fast Refresh preesistente.

## 10. Verifica backup e migrazioni

- STORAGE_KEY invariata: `piano30.state.v1`
- SCHEMA_VERSION = 4; nessun Schema 5
- Round-trip V4 con foods/recipes/exercises/programs/statuses/overrides/sessions: OK
- V1–V3 → librerie vuote, dati ciclo preservati: OK (test + suite secure-import)
- Import atomico: fallimento non scrive storage: OK
- Ref mancanti già rifiutati; ref non-active in programmi active ora rifiutati: OK
- Clinician gate su import esercizi/programmi active: OK

## 11. Verifica sicurezza

- Nuovi esercizi restano draft; activate solo da pending_review + clinician + `validateExerciseMetadata`
- Built-in plan/dosi/`exerciseSafety` non modificati
- `pending_review` built-in non eseguibili (E2E training OK)
- Nessun bypass via CustomProgram/import/duplicazione per entrare in sessione guidata

## 12. Screenshot e visual QA

`docs/sprint3.1-qa/` — training/nutrition mobile + nutrition desktop.  
Viewport overflow già coperto da E2E 320–1280 (food + training).

## 13. Rischi residui

- Interpretazione storica sessioni vs piano custom attivo corrente (manca identity di programma sulla sessione).
- Override archiviati orfani in storage (non selezionabili, non risolti in UI).
- Programmi draft possono ancora contenere ref a item non-active (ok finché non si attiva).

## 14. Raccomandazione Sprint 4

1. Media/IndexedDB + illustrazioni (come da roadmap), senza rilassare i gate clinici.
2. Valutare `programId` opzionale su `WorkoutSession` **solo** se si decide un bump di schema o un campo opzionale backward-compatible documentato.
3. UX esplicita “completato con programma precedente” se si introduce identity.
4. Non riaprire editor/AI finché media library non è stabile.

---

**Pronto per revisione. In attesa di autorizzazione.**
