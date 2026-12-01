# Sprint 4.1 — Media Reliability & Cross-Device Backup Hardening

## 1. Branch e commit di partenza

- Branch: `cursor/sprint-4-media-library-986a`
- HEAD documentato Sprint 4: `bbf7931` (antenato); tip al branch: `765a4b6`
- Baseline: 238 unit, 50 E2E, build PASS, lint solo Fast Refresh

## 2. Branch e commit finale

- Branch: `cursor/sprint-4-1-media-reliability-986a`
- `390d099` (hardening `4e34be7` + docs pin)

## 3. Architettura import/rollback

Flusso staged **senza atomicità assoluta** localStorage↔IndexedDB:

1. Validate JSON + AppState + mediaBundle  
2. Journal `piano30.mediaImport.journal.v1` → `preparing`  
3. Snapshot media → IndexedDB store `recovery` (DB media v2)  
4. `replaceAllMediaAssets`  
5. Journal → `media_committed` + `pendingStateJson`  
6. `setState` + `saveState` + `finalizeMediaImportStateCommit`  
7. Clear journal + recovery  

Al boot: `recoverInterruptedMediaImport` completa pending state o esegue rollback; `rollback_failed` resta visibile (nessun wipe automatico).

## 4. Failure injection (unit)

| Scenario | Risultato |
|----------|-----------|
| A pre-commit IDB | FAIL, previous preserved, journal cleared |
| B fail during commit | FAIL `idb_write`, previous restored |
| C rollback after media_committed | OK, previous restored |
| D rollback_failed journal | Recovery segnala errore distinguibile |
| F reload media_committed | Applica pending state |
| G/H import consecutivi / ID duplicati | Replace + hash invariato sul contenuto |

## 5. Backup 1 / 10 / 40 / 80

Unit `mediaReliability.test.ts`: export→wipe→import con verifica **hash blob** e MIME/dimensioni per N=1,10,40 e N=80 al limite app. Mix PNG/JPEG/WebP incluso.

## 6. Hash e integrità

`hashBlob` (SHA-256 SubtleCrypto, fallback FNV per ambienti senza crypto.subtle). Confronto pre/post import per ogni asset.

## 7. Trasferimento A → B

- Unit: storage vuoto + import completo + hash  
- E2E: export multi-asset → wipe → import → reload → anteprime presenti  

## 8. Quota storage

- `estimateMediaStorage()`: limiti app vs `navigator.storage.estimate()` (fallback se assente)  
- `classifyStorageError` / messaggi non tecnici  
- E2E: IndexedDB assente → alert comprensibile  
- **Nessuna** cancellazione automatica asset  

## 9. Object URL / memoria

- Cache key `assetId::updatedAt::full|thumb`  
- Ref-count; no revoke se ancora in uso  
- MediaImage: generation counter anti-race su cambio rapido asset  

## 10. Safari iOS

- **Non** verificato su iPhone fisico in questo run  
- Checklist: `docs/sprint4-1-qa/SAFARI-IOS-CHECKLIST.md`  

## 11. Test aggiunti

- Unit: `mediaReliability.test.ts` (+17 casi circa; suite media totale 37; app **255** unit)  
- E2E: `media-reliability.spec.ts` (5 test) → E2E totali **55**  

## 12. Suite completa

- `npm test -- --run` → **255 PASS**  
- `npm run lint` → solo warning Fast Refresh preesistente  
- `npm run build` → PASS  
- `npm run test:e2e` → **55 PASS**  

## 13. Screenshot

`docs/sprint4-1-qa/profile-media-{320,390,1280}.png`

## 14. Rischi residui

- Crash tra saveState e clear journal: recovery al boot mitiga ma non è 2PC  
- Quota browser opaca / variabile  
- Safari iOS reale ancora da checklist  
- Backup JSON base64 pesante a 80 asset  

## 15. Checklist iPhone

Vedi `SAFARI-IOS-CHECKLIST.md`.

## 16. Giudizio

**READY FOR MERGE** dal punto di vista automatizzato (unit/E2E/build/lint) e hardening richiesto,  
**condizionato** all’esecuzione della checklist Safari iOS manuale prima del go-live su iPhone.

Schema applicativo resta **4**. Nessun merge/PR eseguito da questo agent.
