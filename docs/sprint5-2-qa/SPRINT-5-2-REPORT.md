# Sprint 5.2 — UX Hardening Report

## 1. Branch e commit di partenza

| Voce | Valore |
|------|--------|
| Base branch | `cursor/sprint-5-1-personalization-ux-986a` |
| Commit partenza | `64e49dd` |
| Verifica S5+S5.1 | Presenti (`LibraryMediaCard`, `debouncedSave`, report 5.1) |
| main | **non modificato** (`04c2548`) |

## 2. Nuovo branch e commit finale

| Voce | Valore |
|------|--------|
| Branch | `cursor/sprint-5-2-ux-hardening-986a` |
| HEAD | `6c4903f` (feat `e74305e` + docs) |

## 3. File modificati

**Nuovi**
- `src/lib/ux/dirtySnapshot.ts` (+ test)
- `src/components/ui/UnsavedChangesDialog.tsx`
- `src/lib/personalization/programAutosaveRegistry.ts` (+ test)
- `src/components/program/dirtyClose.test.tsx`
- `e2e/sprint5-2-hardening.spec.ts`
- `docs/sprint5-2-qa/SPRINT-5-2-REPORT.md`

**Aggiornati**
- `RecipeLibraryPanel.tsx` — dirty close
- `ExerciseLibraryPanel.tsx` — dirty close
- `WorkoutProgramPanel.tsx` — flush osservabile + no successo su errore
- `debouncedSave.ts` — `flush()` restituisce esito commit
- `Layout.tsx` — flush prima di lasciare Allenamento
- `Training.tsx` — flush prima di lasciare tab Programmi

## 4. Problemi individuati

1. Editor ricetta/esercizio: `onClose` chiudeva senza avviso → perdita bozze.
2. Autosave programmi: flush in unmount poteva fallire senza UI; messaggio «salvato» non era legato all’esito in tutti i percorsi.
3. Cambio tab Allenamento / route principale smontava il panel con pending non osservabile dal parent.

## 5. Soluzioni implementate

### A — Dirty close
- Baseline serializzata con `captureBaseline` / `isDirtyAgainstBaseline` (normalizza vuoti, ordina chiavi, preserva ordine array).
- `requestCloseEditor` su X / Escape / backdrop / Chiudi-Annulla.
- `UnsavedChangesDialog`: **Scarta modifiche** / **Continua a modificare**.
- Stepper ricetta non passa da `requestClose`.
- Dopo scarto: draft resettato; riapertura pulita.

### B — Autosave affidabile
- `createDebouncedScheduler<T>`: `flush()` restituisce il risultato del commit.
- `flushEditorPendingWithResult({ allowUi })`: cancella timer e committa dai ref con esito esplicito; **non** chiama `noteSaved` se `ok:false`.
- `programAutosaveRegistry`: flush invocabile da `Layout` / `Training` **mentre il panel è montato**.
- Chiusura modale / cambio giorno: flush; se fallisce, non chiude / non cambia giorno e mostra errori.
- Unmount: flush `allowUi:false` + `notifyAutosaveFailure` (errori differiti al remount).
- Navigazione: blocca cambio tab/route se flush fallisce.

## 6. Test aggiunti

- `dirtySnapshot.test.ts`
- `dirtyClose.test.tsx` (ricette + esercizi: clean close, confirm, discard, step nav, escape, restore)
- `debouncedSave.test.ts` aggiornato (flush con esito)
- `programAutosaveRegistry.test.ts`
- `e2e/sprint5-2-hardening.spec.ts`

## 7. Risultati reali

| Suite | Risultato |
|-------|----------|
| Unit (`npm test -- --run`) | **277 PASS** (baseline 5.1: 263) |
| E2E (`npm run test:e2e`) | **58 PASS** (baseline 5.1: 56) |
| Lint | PASS — warning Fast Refresh preesistente + warning minori refs/effects su WorkoutProgramPanel |
| Build | **PASS** |

## 8. QA mobile / desktop

- Viewport regressione Training/Nutrition overflow: invariati nei test 320–1280.
- Dirty close verificato a 390 in E2E.
- Visual Sprint 5 (`sprint5-visual-qa`) ancora PASS.

## 9. Rischi residui

1. Se un flush fallisce **dopo** che Layout ha già deciso di navigare per race estrema: mitigato perché Layout attende risultato sincrono prima di `setTab`.
2. Warning oxlint su `setState` in effect per errori differiti al remount (scelta consapevole).
3. Nested modal (editor + conferma): Escape gestito disabilitando close dell’editor mentre la conferma è aperta.

## 10. Limitazioni

- Non c’è un toast globale fuori da Allenamento: se l’utente lascia Allenamento e il flush fallisce, la navigazione è **bloccata** e l’errore è notificato ai listener del panel (rimane montato).
- Dirty close non applicato all’editor programmi (richiesto solo ricette/esercizi); i programmi usano autosave + flush.

## 11. Screenshot

Nessun redesign visivo maggiore; conferma riusa Modal Premium Wellness. E2E cover behavior.

## 12. Giudizio

**READY FOR REVIEW**

No PR · no merge · no deploy · main intatto.
