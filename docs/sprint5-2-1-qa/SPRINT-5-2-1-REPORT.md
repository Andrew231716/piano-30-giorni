# Sprint 5.2.1 — Autosave Reliability Fix — Report

## Branch e commit

| | |
|---|---|
| Branch di partenza | `cursor/sprint-5-2-ux-hardening-986a` |
| HEAD atteso (brief) | `864a641` (antenato confermato) |
| Tip di partenza effettivo | `b4f94e6` — docs(sprint5.2): sync report tip SHA |
| Branch di lavoro | `cursor/sprint-5-2-1-autosave-reliability-986a` |
| Commit finale (tip) | `c4f5893` |
| Commit fix | `78ac83b965f444a89408af3d61470f29418c718e` |

## Causa effettiva del problema

In Sprint 5.2, `flushEditorPendingWithResult()`:

1. cancellava i timer debounce (`cancel()` azzerava anche la callback pendente);
2. eseguiva il commit dai ref;
3. **se il commit falliva, non restava una rappresentazione affidabile dell’operazione**;
4. un secondo flush poteva trovare zero pending e restituire `ok: true`, sbloccando la navigazione e perdendo le modifiche in modo silenzioso.

Causa collaterale trovata in verifica: `createDebouncedScheduler` chiamava `timers.setTimeout` con un riferimento unbound → **`TypeError: Illegal invocation`** in browser, quindi il debounce non partiva e restava lo stato «Salvataggio…» senza commit. Corretto con wrapper su `globalThis.setTimeout` / `clearTimeout`.

## File modificati

| File | Ruolo |
|---|---|
| `src/lib/personalization/programAutosaveLedger.ts` | Ledger day/rename: pending fino a commit ok; flush parziale; ledger di sessione condiviso |
| `src/lib/personalization/programAutosaveLedger.test.ts` | 12 casi unit obbligatori |
| `src/lib/personalization/programAutosaveRegistry.ts` | `hasUnresolved`, orphan post-unmount, `clearOrphanAutosaveFailure` |
| `src/lib/personalization/programAutosaveRegistry.test.ts` | orphan / flush fallito / shared ledger |
| `src/lib/personalization/programAutosaveTestHooks.ts` | Mock deterministici E2E (`__piano30AutosaveFail`, flush hook) |
| `src/lib/personalization/debouncedSave.ts` | Fix Illegal invocation sui timer |
| `src/lib/personalization/debouncedSave.test.ts` | Smoke default timers |
| `src/components/program/WorkoutProgramPanel.tsx` | Ledger + retry «Riprova salvataggio» + flush affidabile |
| `src/pages/Training.tsx` | Blocco tab se `!ok \|\| hasUnresolved` |
| `src/components/Layout.tsx` | Blocco route se unresolved |
| `e2e/sprint5-2-1-autosave-reliability.spec.ts` | E2E giorno + rinomina con mock |
| `docs/sprint5-2-1-qa/SPRINT-5-2-1-REPORT.md` | Questo report |

## Strategia di retry

- **Automatica (flush):** ogni flush ritenta solo le operazioni ancora nel ledger (non ripete i commit già ok).
- **Manuale:** CTA «Riprova salvataggio» nell’editor programma.
- **Pre-navigazione:** Training tab change e Layout leave Allenamento chiamano `flushProgramAutosave()`; se `hasUnresolved` la navigazione resta bloccata.
- **Nessun loop infinito:** un tentativo per azione utente / flush; nessun retry timer aggressivo.
- **Nessuna perdita:** pending resta nel ledger (e nel shared session ledger) finché il commit non è ok; orphan nel registry se il panel si smonta con failure.
- **Nessuna duplicazione:** dopo successo l’operazione è rimossa dal ledger.

## Gestione commit parziali

Day e rename sono indipendenti nel ledger:

| Esito | Conservato |
|---|---|
| Giorno ok, rinomina fail | solo rename |
| Rinomina ok, giorno fail | solo day |
| Entrambi fail | entrambi |
| Entrambi ok | nessuno |
| Nuove modifiche durante/dopo fail | `mark*Pending` aggiorna il payload |
| Commit già ok | non ripetuto al flush successivo |

UI: niente «Modifiche salvate» se resta unresolved; niente navigazione se unresolved.

## Test aggiunti

### Unit (ledger + registry + debounce)

1. Commit riuscito  
2. Commit fallito (conserva dati)  
3. Secondo tentativo riuscito  
4. Secondo tentativo fallito  
5. Flush senza nuove modifiche con errore precedente  
6. Giorno ok / rinomina fail  
7. Rinomina ok / giorno fail  
8. Entrambi falliti  
9. Nuove modifiche dopo fail  
10. Commit già riuscito non ripetuto  
11. Timer cancellato ≠ successo (pending via mark)  
12. Navigazione bloccata finché unresolved  

Più casi registry (orphan dopo unregister, shared ledger) e smoke debounce timers.

### E2E Playwright

- Modifica giorno + mock fail → tab bloccata → retry fail → clear mock → retry ok → navigazione ok  
- Rinomina + mock fail → Layout Alimentazione bloccata → retry ok → navigazione ok  

Mock: `window.__piano30AutosaveFail` (deterministico).

## Risultati suite

| Suite | Baseline Sprint 5.2 | Sprint 5.2.1 |
|---|---|---|
| Vitest | 277 | **294 passed** |
| Playwright | 58 | **60 passed** |
| Lint (oxlint) | — | PASS (2 warning preesistenti/minori) |
| Build production | PASS | **PASS** |

## QA effettuato

- Viewport **390×844** nei test E2E 5.2.1  
- Navigazione tab Allenamento (Programmi ↔ Esercizi) bloccata finché unresolved, poi consentita  
- Cambio route Layout (Allenamento → Alimentazione) bloccato su fail rinomina, poi consentito  
- Debounce autosave verificato dopo fix timer (errore compare senza solo flush manuale)

## Rischi residui

- Il mock E2E espone hook su `window` in runtime app (solo letti se configurati; nessun effetto utente normale).  
- Se il panel si smonta con pending, il shared ledger conserva i payload; un flush senza handler vivo può solo **segnalare** orphan finché un panel non è di nuovo montato per ritentare il commit.  
- Non copre failure di persistenza storage più a valle di `updateTrainingProgram` oltre al mock/test hooks.

## Giudizio

**READY FOR REVIEW**

Criterio di completamento soddisfatto: una modifica non scompare dal sistema finché il salvataggio non è confermato; un flush fallito resta fallito nei tentativi successivi finché un retry effettivo non riesce.
