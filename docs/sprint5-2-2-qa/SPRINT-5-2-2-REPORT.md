# Sprint 5.2.2 — Crash Recovery Audit — Report

## Branch e commit

| | |
|---|---|
| Branch di partenza | `cursor/sprint-5-2-1-autosave-reliability-986a` |
| Commit di partenza | `b89d459` |
| Branch di lavoro | `cursor/sprint-5-2-2-crash-recovery-audit-986a` |
| Commit finale (tip) | *(branch HEAD dopo push)* |

## Fase A — Audit iniziale (verificato nel codice)

### 1. Dove risiedono i payload pendenti?

**Verificato:** in memoria nel `sharedLedger` di `programAutosaveLedger.ts` (`pendingDay` / `pendingRename`). Il registry tiene solo metadati `orphanUnresolved` (ok/errors/flags), **non** i payload.

### 2. Sopravvivono a un unmount?

**Verificato:** sì, entro la stessa sessione JS, grazie al ledger di modulo condiviso. L’orphan del registry mantiene il blocco navigazione senza payload.

### 3. Sopravvivono a un refresh?

**Verificato (pre-fix):** no. Refresh distrugge lo heap; ledger e orphan spariscono. `piano30.state.v1` contiene solo lo stato già commitato via `saveState`.

### 4. Sopravvivono alla chiusura della scheda?

**Verificato (pre-fix):** no. Stessa ragione del refresh.

### 5. Sopravvivono a un crash del browser?

**Verificato (pre-fix):** no, salvo quanto già scritto in `piano30.state.v1` da un commit riuscito.

### 6. Quando una modifica è definitivamente salvata?

**Verificato:** quando `updateTrainingProgram` restituisce ok e l’effect di `AppStateContext` esegue `saveState` su `piano30.state.v1`. Il ledger/journal devono poi rimuovere l’operazione.

### 7. Recuperare un payload senza duplicare un commit?

**Verificato (pre-fix):** non c’era recupero durable. **Post-fix:** il journal ripristina i pending nel ledger; un retry esegue un solo flush; se il programma è già più recente / contenuto uguale, l’op viene scartata (`stale_vs_program`) senza sovrascrittura.

### 8. Il ledger può contenere dati non più validi?

**Verificato:** sì in teoria (programma cancellato/archiviato, o stato più nuovo). **Post-fix:** `disposeJournalOp` gestisce missing / archived / stale / invalid in modo esplicito.

### Distinzione evidenza vs teoria

| Affermazione | Natura |
|---|---|
| Pending solo in RAM (pre-fix) | Verificato nel codice |
| Unmount stessa sessione OK | Verificato (shared ledger) |
| Refresh/tab close/crash perdono pending | Verificato (nessuna persistenza pre-fix) + E2E post-fix dimostra il gap chiuso dal journal |
| localStorage non è garanzia assoluta anti-crash fisico | Limite noto (anche post-fix) |

## Rischio effettivo individuato

Finestra reale di perdita: tra `mark*Pending` e commit ok su `piano30.state.v1`, un refresh/chiusura/crash eliminava le modifiche non salvate nonostante Sprint 5.2.1 (che proteggeva solo fail→retry in-sessione).

## Decisione tecnica

**Implementare un journal locale isolato** (`piano30.programAutosaveJournal.v1`), senza toccare Schema 4 / `piano30.state.v1` / autosave core oltre al wiring minimo di persist/recover.

Non è stata introdotta una seconda architettura di autosave: ledger + registry restano la fonte operativa; il journal è solo persistence side-car.

## Implementazione

Modulo `programAutosaveJournal.ts`:

- Versionamento indipendente (`version: 1`)
- Op minime: `day` | `rename`, id univoco, created/updated, `programId`, `programUpdatedAt`, payload day o name
- Upsert al mark; remove solo su commit ok (parziale indipendente)
- Recover tollerante: JSON corrotto / versione sconosciuta non bloccano l’avvio
- Messaggi utente comprensibili su recover / discard

Wiring in `WorkoutProgramPanel`: mark persistito; flush rimuove ops riuscite; all’ingresso Programmi recupera, reidrata ledger, riapre editor se serve, mostra CTA Riprova.

## File modificati / aggiunti

| File | Ruolo |
|---|---|
| `src/lib/personalization/programAutosaveJournal.ts` | Journal locale |
| `src/lib/personalization/programAutosaveJournal.test.ts` | 16 test unit |
| `src/components/program/WorkoutProgramPanel.tsx` | Persist + recover |
| `e2e/sprint5-2-2-crash-recovery.spec.ts` | E2E giorno + rinomina |
| `docs/sprint5-2-2-qa/SPRINT-5-2-2-REPORT.md` | Questo report |

## Test aggiunti

Unit: unmount/refresh storage, recover, fail retained, partial, remove on success, no double-commit stale, missing/archived, corrupt, unknown version, newer state, day+rename same program, cleanup.

E2E @ 390×844: fail → journal → reload → recovery UI → retry → dati corretti (giorno e rinomina).

## Risultati suite

| Suite | Baseline 5.2.1 | 5.2.2 |
|---|---|---|
| Vitest | 294 | **310 passed** |
| Playwright | 60 | **62 passed** |
| Lint | PASS | PASS (2 warning minori) |
| Build | PASS | **PASS** |

## Limiti della soluzione

- localStorage può fallire (quota/private mode): il journal non scrive in quel caso; non è garanzia assoluta.
- Il recover UI parte quando si apre il tab Programmi (mount del panel), non su ogni route.
- Crash dopo commit ok ma prima della remove journal → retry idempotente o discard stale.
- Non copre perdita fisica disco / wipe storage.

## Giudizio

**READY FOR REVIEW**

Evidenza: prima del journal i pending non sopravvivevano a refresh; dopo, E2E dimostrano recovery + retry senza alterare Schema 4 né `piano30.state.v1`.
