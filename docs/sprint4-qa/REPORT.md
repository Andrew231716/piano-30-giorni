# Sprint 4 — Premium Media Library & IndexedDB

## 1. Branch e commit di partenza

- Branch base: `cursor/personalization-final-verification-986a`
- Commit: `f826ba7b7c6b641c4c733c54cd5835e6c3c9c92d`
- Contiene Sprint 1–3.2 (Personalizzazione 2.0)
- Working tree pulito; baseline unit: 218 PASS

## 2. Branch e commit finale

- Branch: `cursor/sprint-4-media-library-986a`
- Commit: `bbf7931` (feat media `45c54e7` + docs SHA pin)
- Unit: 238 PASS · E2E: 50 PASS · Build PASS · Lint: solo warning Fast Refresh preesistente

## 3. Architettura IndexedDB

- DB: `piano30-media-v1` (object store `assets`)
- Persistenza asset come ArrayBuffer + metadati (Blob ricostruiti in lettura)
- Modulo: `src/lib/mediaLibrary/` (separato da `src/lib/media.ts` built-in `/media/`)
- File: `mediaTypes`, `mediaDatabase`, `mediaRepository`, `mediaValidation`, `mediaProcessing`, `mediaReferences`, `mediaBackup`, `mediaObjectUrl`, `mediaSources`

## 4. Modello MediaAsset

Campi: `id`, `blob`, `mimeType`, `fileName`, `sizeBytes`, `width`, `height`, `createdAt`, `updatedAt`, `source` (`upload` | `generated`), `thumbnailBlob?`, `formatVersion`

ID stabili `media-<uuid>`, indipendenti dal nome file.

## 5. Integrazione entità

- `FoodItem.mediaAssetId?`
- `UserRecipe.mediaAssetId?`
- `UserExercise.mediaAssetId?` (già previsto Sprint 3)
- Nessuna immagine auto-assegnata; entità valide senza media
- Built-in `public/media` invariati

## 6. Gestione immagini e limiti

- Formati: JPEG, PNG, WebP (SVG rifiutato)
- Max upload: 4 MB; max stored: ~1.2 MB; max edge: 1600 px; thumb: 320 px
- Max asset: 80; max libreria: 40 MB
- Resize/ottimizzazione locale esplicita (WebP se supportato), senza alterare silenziosamente il file originale sul device

## 7. Strategia backup

- Export JSON classico (solo AppState) invariato — retrocompatibile V4
- Export “con immagini”: wrapper `piano30BackupKind: 'v4-media'` + `state` + `mediaBundle` (base64)
- Schema applicativo resta **4** (nessuno Schema 5)

## 8. Import e rollback

- Staged: validate state → validate media → commit IndexedDB → commit localStorage
- Snapshot media precedente per `rollbackMediaImport`
- Non si dichiara atomicità assoluta cross-storage
- Su errore di validazione: nessuno stato applicato

## 9. Asset orfani

- Rimozione riferimento ≠ delete fisico
- `deleteMediaAssetProtected` rifiuta se referenziato
- `auditMediaOrphans` / `stripMissingMediaRefs` (nessuna cancellazione automatica silenziosa)

## 10. Compatibilità dispositivi

- Mobile-first; limiti calibrati per storage mobile
- IndexedDB assente: UI non blocca; messaggi chiari; fallback MediaImage

## 11. Test

- Unit: +20 media (totale 238 PASS)
- E2E: media library (upload food/recipe/exercise, replace/remove, reload, export/import) + viewport QA
- Lint: solo warning Fast Refresh preesistente su `AppStateContext`
- Build PASS

## 12. Screenshot

Cartella `docs/sprint4-qa/media-food-editor-{320,375,390,430,768,1280}.png`

## 13. File principali modificati/aggiunti

- `src/lib/mediaLibrary/*`
- `src/components/media/MediaAssetField.tsx`
- `src/components/ui/MediaImage.tsx`
- `src/components/program/{Food,Recipe,Exercise}LibraryPanel.tsx`
- `src/lib/personalization/{types,foodValidation,recipeValidation}.ts`
- `src/context/AppStateContext.tsx`, `src/pages/Profile.tsx`
- `e2e/media-library.spec.ts`, `docs/sprint4-qa/*`
- `fake-indexeddb` (devDependency)

## 14. Rischi residui

- Import non atomico tra localStorage e IndexedDB (mitigato da snapshot/rollback)
- Backup media JSON base64 può diventare pesante con molte immagini
- Quota IndexedDB device-dependent
- Thumbnail/quality trade-off su dispositivi deboli

## 15. Preparazione AI locale

- Solo interfaccia astratta `mediaSources.ts` (`upload` available, `generated` **non** available)
- Nessuna pipeline T2I, nessun modello, nessuna API esterna, nessuna simulazione
