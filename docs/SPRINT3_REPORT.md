# Sprint 3 — Premium Training Personalization

**Branch:** `cursor/training-personalization-986a`  
**Base:** Sprint 2 `cursor/food-personalization-986a` @ `49911da`  
**Data:** 2026-12-01 (Europe/Rome)

Nessun merge, nessuna PR, nessun deploy, nessuna modifica a `main`.

---

## 1. Funzionalità implementate

- Libreria esercizi personali: lista, ricerca, filtri (stato + categoria), dettaglio, CRUD.
- Editor esercizio: nome, descrizione, istruzioni, posizione iniziale, durata/serie/ripetizioni/recupero, attrezzatura, difficoltà, note, limitazioni, vincoli di sicurezza. Nessuna immagine AI.
- Transizioni di stato: `draft → pending_review → active`, archiviazione e riapertura; duplicazione sempre in draft.
- Programmi custom (training): creazione vuota, duplicazione built-in, duplicazione personale, rename, organizzazione per giorno (insert/remove/reorder), archiviazione, attivazione solo dopo validazioni.
- Integrazione sessione guidata con programmi personalizzati attivi; solo esercizi `active`.
- Tab Allenamento allineate ad Alimentazione: Programma 30 giorni / Esercizi / Programmi.

## 2. Architettura

- **Schema 4** invariato come contenitore; estensione motivata di `UserExercise` (categoria, startingPosition, notes, limitations, restSeconds, mediaAssetId placeholder, status `archived`).
- API di dominio riusate: `createDraftUserExercise`, `submitUserExerciseForReview`, `activateUserExercise`, `validateExerciseMetadata` / `exerciseSafety`, `activateCustomProgram`, `duplicateBuiltinWorkoutPlan`.
- Nuovo `src/content/exerciseResolve.ts`: risoluzione esercizio (built-in ∪ user) e piano giorno (CustomProgram active vs `WORKOUT_PLAN_30`).
- Mutatori in `AppStateContext` (pattern parallelo a food/recipe). Persistenza localStorage Schema 4, nessun backend.

## 3. Componenti

| Componente | Ruolo |
|---|---|
| `ExerciseLibraryPanel` | Libreria + editor + stati |
| `WorkoutProgramPanel` | Programmi training custom |
| `Training.tsx` | Tab ARIA + calendario + pending |
| `DayWorkoutPanel` | Piano risolto + esclusione non-active |
| `GuidedWorkoutSession` | Usa `ActiveWorkoutBlock.exercise` già risolto |

## 4. Sicurezza e validazioni

- Nuovi esercizi sempre `draft`; nessuna auto-attivazione.
- Attivazione esercizio: solo da `pending_review` + `clinicianClearedActivity === true` + `validateExerciseMetadata`.
- Attivazione programma: `activateCustomProgram` (dosi, ref solo active, clinician clear); un solo training/combined `active` alla volta (gli altri tornano draft).
- Built-in `WORKOUT_PLAN_30` / catalogo / `exerciseSafety` non modificati.
- UI spiega perché un esercizio non è eseguibile (`explainExerciseNotExecutable`).
- CustomProgram non bypassa i controlli: ref user non-active bloccano l’attivazione e restano fuori dalla sessione.

## 5. Integrazione sessioni

- Se esiste un CustomProgram training/combined `active` con giorni, `DayWorkoutPanel` usa quello; altrimenti built-in.
- Sessione guidata: navigazione, timer solo con durata esplicita, pausa, conferma uscita, riepilogo, `recordWorkoutSession` — semantica invariata.
- Nessuna conversione reps→secondi; nessun timer automatico non previsto.
- Solo blocchi con esercizio `active` entrano in `activeBlocks`.

## 6. Test reali

| Suite | Esito |
|---|---|
| `npm test -- --run` | **199 PASS** |
| `npm run lint` | OK (warning preesistente Fast Refresh su context) |
| `npm run build` | **PASS** |
| `npm run test:e2e` | **40 PASS** (inclusi viewport 320–1280) |

Copertura aggiunta: CRUD/stati esercizi, resolve piano custom, tab Training, e2e personalizzazione + overflow.

## 7. Screenshot e visual QA

Cartella: `docs/sprint3-qa/`

- `01-programma.png` — tab Programma 30 giorni (390×844)
- `02-esercizi-empty.png` — libreria vuota
- `03-editor.png` — editor nuovo esercizio
- `04-programmi.png` — pannello programmi
- `05-desktop.png` — layout 1280px

Design: Forest/sage/ivory, Fraunces/Outfit, card esistenti, mobile-first, focus tab ARIA come Alimentazione. Nessun overflow orizzontale sui viewport richiesti.

## 8. Commit

Branch: `cursor/training-personalization-986a`  
Commit unico (o serie) su questo branch; **nessuna PR**.

## 9. Problemi residui

- Warning lint preesistente `only-export-components` su `AppStateContext`.
- Immagini esercizio utente ancora placeholder (MediaImage fallback lettera).
- Editor giorno programma salva ad ogni keystroke (funzionale ma verbose); si può raffinare con draft locale.
- Un solo CustomProgram training `active` alla volta (by design); non c’è selettore multi-programma oltre ad Attiva/Archivia.

## 10. Indicazioni per Sprint 4

- Generazione illustrazioni / libreria media / IndexedDB.
- Backup immagini e asset nei dump Schema 4+.
- Editor grafico avanzato.
- Eventuale UX “programma preferito” senza demote automatico, se clinicamente richiesto.
- Raffinare salvataggio giorno programma (debounce / Salva esplicito).
