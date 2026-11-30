# Sprint 0 — Local AI Image Generation & Personalization Architecture Audit

**Branch:** `cursor/local-ai-feasibility-986a` (richiesta utente: `feature/local-ai-feasibility`; prefisso cloud agent: `cursor/*-986a`)  
**Data:** 2026-11-30 (Europe/Rome)  
**Vincoli rispettati:** nessun rewrite app · nessuno schema 4 · nessun cambio piani/dosi/sicurezza/nutrizione/localStorage/backup · nessun backend · nessun merge/deploy/main · prototipo isolato.

---

## Raccomandazione tecnica (sintesi)

| Decisione | Motivo |
|----------|--------|
| **Procedere** con personalizzazione alimentazione/allenamento in schema incrementale (schema 4+), **senza** legare il path critico a T2I on-device | Librerie personali e programmi duplicabili sono fattibili local-first; estensione naturale di cataloghi statici + `program` già in schema 3 |
| **Generazione AI locale: gate feature-detected**, non default universale | NanoDiffuser (~382 MiB) è la base concreta; WebGPU+`shader-f16` non è ubiquo (iPhone Safari/PWA: no; molti headless/GPU limitate: no) |
| **Non integrare** il modello nell’app in Sprint 1 | Prima: IndexedDB media store + prompt templates + UX “genera se compatibile / altrimenti upload o asset statici” |
| **Fallback accettabile Sprint 0:** probe VAE ONNX su WASM | Dimostra inferenza reale senza cloud; non sostituisce T2I end-to-end |

**Verdetto:** architettura di personalizzazione **GO**; generazione immagini on-device **GO condizionato** (desktop WebGPU+f16). Non bloccare la roadmap prodotto sull’inferenza mobile Safari.

---

## 1. Architettura attuale

### Stack

Vite 8 · React 19 · TypeScript · CSS (Premium Wellness) · Vitest + Testing Library · Playwright · nessun backend.

### Modello dati

| Voce | Valore |
|------|--------|
| Schema | `SCHEMA_VERSION = 3` (`src/types.ts`) |
| Storage | `piano30.state.v1` (+ `piano30.state.v1.corrupt`) |
| Shape | `AppState`: `profile`, `weightEntries`, `waistEntries`, `dailyLogs`, `cycleArchives`, `program` |
| `program` | `mealOverridesByDate`, `mealsCompletedByDate`, `workoutSessions`, `wellbeingByDate` |

Persistenza tollerante: `loadState` / `parseAppState` (`src/lib/storage.ts`, `validation.ts`).  
Import strict: `importBackupJson` / `detectSchemaKind` (`src/lib/backupImport.ts`) — V1/V2/V3; versioni sconosciute rifiutate.

### Alimentazione

- **32** ricette: `MEAL_LIBRARY` / `MEAL_BY_ID` (`src/content/mealLibrary.ts`)
- Piano 30 giorni: `MEAL_PLAN_30` (`mealPlan30.ts`)
- Tipi: `Ingredient`, `MealRecipe`, `DayMealPlan`, slot (`programTypes.ts`)
- Runtime: override/completamenti in `program`; swap solo su `alternatives` (`DayMealsPanel`)
- Nutrizione: `programNutrition.ts` + `nutritionValidation.ts` (Atwater, integrià piano)
- Import: `isKnownMealId` — ID sconosciuti **bloccano** il backup

### Allenamento

- Catalogo: 7 `active` + 7 `pending_review` (`exerciseCatalog.ts`)
- Piano: `WORKOUT_PLAN_30` — solo esercizi `active` (test + `exerciseSafety.ts`)
- Sessioni: `recordWorkoutSession` (una per data) via `DayWorkoutPanel` / `GuidedWorkoutSession`
- Protezioni: constraint obbligatorie, pattern vietati, `clinicianClearedActivity`, dosi (`workoutDose.ts`)

### Immagini

- `MEDIA_REGISTRY` (`src/lib/media.ts`) → `public/media/{recipes,exercises,decor}/`
- `MediaImage` / `PhotoCard` / `ExerciseCard` / `MealCard`
- Nessun IndexedDB in `src/` oggi

### Backup

- Export JSON = intero `AppState`; CSV solo peso/vita
- Import: validate → conferma → `applyImportedState` (sostituzione; fallimento non tocca storage)
- **Non** include binari media / cataloghi statici

### Estensioni riutilizzabili

`MealCard`, `DayMealsPanel`, `ExerciseCard`, `DayWorkoutPanel`, `GuidedWorkoutSession`, `MediaImage`, shell UI (`Button`, `Modal`, …), API context (`setMealOverride`, `recordWorkoutSession`, …).

---

## 2. Problemi individuati

1. **Nessuno slot in schema 3** per librerie utente, programmi custom, blob immagini.
2. **Import strict** rifiuta meal ID fuori catalogo → personalizzazione incompatibile con backup attuale senza schema nuovo o side-channel.
3. **Risoluzione pasti/esercizi hardcoded** sui cataloghi statici.
4. **Media solo registry statico** — immagini generate non sopravvivono a export/ciclo.
5. **Sicurezza** assume catalogo built-in; esercizi custom richiedono stesso pipeline `pending_review` → `active`.
6. **Quota localStorage** inadatta a immagini; serve IndexedDB + backup a parte / zip.
7. **`docs/DATA_MODEL.md`** non allineato al 100% allo schema 3 runtime (codice = source of truth).
8. **T2I on-device non universale** — dipendenza WebGPU + spesso `shader-f16` + ~400 MiB download.

---

## 3. Soluzioni locali concretamente testate

| Tecnologia | Ruolo | Esito Sprint 0 |
|------------|-------|----------------|
| **ONNX Runtime Web 1.21** | Runtime inferenza browser | WASM smoke PASS; WebGPU EP disponibile se API GPU OK |
| **WebGPU** | EP accelerato | API+device OK in headless Chromium con flag; **senza `shader-f16`** VAE fp16 produce shader WGSL invalidi / output nero |
| **WebAssembly** | Fallback EP + ORT | VAE NanoDiffuser decode PASS (~4.7 s end-to-end incluso load) |
| **NanoDiffuser** (SDXS quantizzato, HF `utkucoban/NanoDiffuser`) | Modello T2I leggero | Asset ~378.4 MiB verificati via HEAD; load via `ArrayBuffer` + `externalData` |
| **Cache API / HTTP locale** | Persistenza pesi | Mirror locale + script `download-nanodiffuser.sh`; download browser HF lento/CORS-rischioso |
| **IndexedDB** | Persistenza risultati | Prototipo salva blob risultato (`piano30-local-ai-results`) |
| **SD-Turbo ~2.6 GB** | Alternativa qualità | Solo catalogata; troppo pesante per default PWA |
| **Cloud T2I API** | — | **Escluso** per vincolo |

### Note tecniche critiche

- Dichiarare “supporta WebGPU” **non basta**: senza `shader-f16` i modelli fp16 non sono affidabili.
- Pesi esterni `.onnx.data` richiedono `InferenceSession.create(buffer, { externalData: [{ path, data }] })`, non solo URL string.
- Non mischiare `ort.wasm.min.js` e `ort.webgpu.min.js` sulla stessa pagina (sovrascrivono `window.ort`).

---

## 4. Compatibilità dispositivi

Matrice basata su **feature detection** del prototipo + conoscenza piattaforma (non presumere uniformità).

| Superficie | WASM | WebGPU | shader-f16 (tipico) | Cache/IDB | T2I NanoDiffuser | Note |
|------------|------|--------|---------------------|-----------|------------------|------|
| **iPhone Safari** | Sì | No / molto limitato | No | Sì | **No** (oggi) | Mostrare spiegazione + upload/static |
| **iPhone PWA** | Sì | Come Safari | No | Sì (quota variabile) | **No** | Stesso gate |
| **Android Chrome** | Sì | Dipende da GPU/OS | Variabile | Sì | **Condizionale** | Sempre `detectCapabilities()` |
| **Windows Chrome/Edge** | Sì | Sì (GPU ok) | Spesso sì | Sì | **Sì tipico** | Target primario Sprint AI |
| **macOS Chrome** | Sì | Sì | Spesso sì | Sì | **Sì tipico** | |
| **macOS Safari** | Sì | In evoluzione | Non dare per scontato | Sì | **Condizionale** | Feature-detect obbligatorio |
| **CI HeadlessChrome (questo run)** | Sì | Sì (con flag) | **No** | Sì | T2I no; VAE WASM sì | Ambiente di prova cloud |

Gate runtime del prototipo: `canAttemptLocalT2I` richiede WebGPU + device + **shader-f16** + WASM + secure context; altrimenti `canAttemptLocalVaeProbe` (WASM) per smoke fattibilità.

---

## 5. Risultato prova tecnica

Prototipo: `prototypes/local-ai/` (non collegato a Vite app).

Flusso UI verificato:

1. Feature detection → verdetto chiaro se T2I incompleto  
2. Smoke ORT WASM su `tiny-add.onnx` → `[2,3,4,5]`  
3. Download modello esplicito (mirror locale ~382 MiB, gitignored)  
4. Genera → sessione VAE + decode latente rumore (inferenza ONNX **reale**, non immagine statica)  
5. Preview PNG 512×512 + salvataggio IndexedDB  

Artifact: `/opt/cursor/artifacts/sprint0/` (`generate-attempt.json`, `vae-probe-result.png`, screenshot, feasibility log).

**Non completato in Sprint 0:** pipeline CLIP tokenizer → text encoder → UNet one-step → VAE (binding I/O NanoDiffuser). Documentato come debito Sprint AI-1.

---

## 6. Dimensioni modello

Misura HEAD Hugging Face / mirror locale (script fattibilità):

| File | Byte |
|------|------|
| `manifest.json` | 679 |
| `text_encoder_q4.onnx` | 165 192 |
| `text_encoder_q4.onnx.data` | 66 276 792 |
| `unet_mixed_q4q8.onnx` | 58 597 136 |
| `unet_mixed_q4q8.onnx.data` | 269 300 480 |
| `vae_decoder_fp16.onnx` | 29 879 |
| `vae_decoder_fp16.onnx.data` | 2 441 088 |
| **Totale** | **~378.4 MiB** (~396.8 MB) |

Runtime aggiuntivo: `onnxruntime-web@1.21` (CDN jsDelivr nel prototipo).  
SD-Turbo: ~2.6 GB (non scaricato).

---

## 7. Tempi di generazione

Ambiente: Cloud agent, HeadlessChrome 159, WebGPU senza shader-f16, EP WASM per VAE.

| Operazione | Tempo |
|------------|-------|
| ORT WASM smoke (`tiny-add`) | ~0.4–0.5 s |
| Load ORT webgpu build | ~0.1 s (cache CDN) |
| Create sessione VAE + run decode 512² (WASM) | **~4.7 s** wall end-to-end UI |
| Solo `vae.run` (probe diretto WebGPU, output non valido senza f16) | session ~0.5 s, run ~50 ms (ma pixel neri) |

**Attesi su desktop mid-tier con WebGPU+f16 (letteratura NanoDiffuser / non misurati qui):** ordine **&lt;3 s** post-load per one-step 512²; first load include download ~380 MiB.

---

## 8. Licenze

| Componente | Licenza | Impatto prodotto |
|------------|---------|------------------|
| **NanoDiffuser** pesi | OpenRAIL++ (ereditata da SDXS / DreamShaper lineage) | Uso consentito con obblighi OpenRAIL++ (no usi proibiti; notice) |
| **ONNX Runtime** | MIT | OK |
| **SD-Turbo** | Stability AI Community License | Uso commerciale limitato — **non** default se ambiguo |
| Asset illustrativi app già in repo | esistenti / commerciali già adottati | Invariati |

Raccomandazione: per asset utente generati, conservare `modelId`, `license`, `prompt`, `seed`, `createdAt` nei metadati IndexedDB.

---

## 9. Architettura proposta

### A. Personalizzazione alimentazione

- `FoodItem` / `Recipe` user library in **schema 4** (o store collaterale versionato, preferibile schema esplicito)
- Ingredienti + quantità → riuso `nutritionValidation` / Atwater
- Menu e programmi: `cloneProgram(baseId)` → `draft` editabile; built-in `MEAL_PLAN_30` **immutabile**
- Override giornalieri possono puntare a `user:recipeId` oltre a catalogo

### B. Personalizzazione allenamento

- Libreria esercizi utente con stati `draft` → `pending_review` → `active`
- Stesse gate di `exerciseSafety` prima di `active` e prima dell’inserimento in un piano prescritto
- Sessioni personalizzate riusano `GuidedWorkoutSession` + `recordWorkoutSession`
- `WORKOUT_PLAN_30` built-in resta read-only; duplicato utente separato

### C. Generazione immagini

- Prompt template Premium Wellness (sage/forest/ivory, editorial, no testo UI sull’immagine)
- Template distinti: `recipe`, `ingredient`, `exercise`
- **IndexedDB** `piano30.media.v1`: blob WebP/PNG, hash, entity refs (`kind:id`), versioni, soft-delete
- Associazione: `entity.imageRef` → media store (non base64 in localStorage)
- Gate: se `!canAttemptLocalT2I` → upload manuale o placeholder registry

### D. Backup

- Export “leggero”: solo `AppState` (compatibile coi backup attuali)
- Export “completo”: zip/JSON+manifest con media (chunk o object URLs) — **atomico** (validate → swap)
- Import: schema negotiation; media orfani scartati con report; ID sconosciuti in schema 4 ammessi se presenti in libreria importata
- Limiti dimensione: avviso se &gt; N MiB; media opzionali

### E. Migrazione incrementale (non implementata ora)

```
schema 3 (oggi)
  → 4: userLibraries + customPrograms refs (senza rompere import V3)
  → 5: mediaRefs + backup bundle media
```

Regole: bump solo in avanti; `parseAppState` tollerante; `importBackupJson` strict per kind; built-in plans mai mutati in-place.

---

## 10. Roadmap sprint successivi

| Sprint | Focus | Deliverable |
|--------|-------|-------------|
| **1 — Data foundations** | Schema 4 draft types + librerie vuote + clone program | Tipi, storage side-by-side, test migrazione dry-run (senza attivare in prod UI) |
| **2 — Food personalization UX** | CRUD ricette/alimenti, nutrizione, menu | UI su componenti esistenti; built-in immutabile |
| **3 — Training personalization** | CRUD esercizi + stati + safety reuse | Nessuna modifica dosi piano built-in |
| **4 — Media store** | IndexedDB + MediaImage dual-source | Upload + delete + orphan GC |
| **AI-1** | NanoDiffuser CLIP→UNet→VAE in modulo isolato | Solo desktop WebGPU+f16; tokenizer ufficiale |
| **AI-2** | Prompt templates + entity binding + PWA cache pesi | Offline post-download; progress/cancel |
| **5 — Backup bundle** | Export/import atomico con media | Compatibilità backup schema 3 |

---

## 11. Rischi e limitazioni

- **Safari iOS** senza WebGPU utile → intera feature AI assente sul device primario mobile di molti utenti  
- **~380 MiB** download + RAM/VRAM: rischio OOM su mid-range se si caricano CLIP+UNet insieme  
- **OpenRAIL++** compliance e notice in-app  
- **Qualità** one-step 512² vs illustrazioni editoriali già shippate (WebP): AI come *assist*, non sostituto unico  
- **Backup size** con immagini: UX e atomiciità critiche  
- **Falsi positivi WebGPU** senza f16 → output nero (mitigato da feature-detect)  
- Debito: T2I end-to-end non chiuso in Sprint 0  

---

## 12. Test eseguiti

| Test | Comando / metodo | Esito |
|------|------------------|-------|
| Unit app esistente | `npm test -- --run` | **153/153 PASS** (nessuna regressione `src/`) |
| Feasibility script | `node prototypes/local-ai/scripts/run-feasibility-checks.mjs` | **4/4 PASS** |
| ORT WASM smoke UI | Playwright + serve locale | PASS |
| NanoDiffuser size HEAD | script | PASS ~378.4 MiB |
| Feature detection | Playwright | WebGPU sì, shader-f16 no (cloud) |
| VAE local inference | UI Genera + IndexedDB save | PASS EP=wasm, PNG ~0.7–1 MiB, pixel non nulli |
| Schema/piani/dosi | Non modificati | Verificato da git diff scope `prototypes/` + `docs/` |

---

## Deliverable repository

- `prototypes/local-ai/**` — prototipo isolato  
- `prototypes/local-ai/scripts/download-nanodiffuser.sh` — mirror pesi (gitignored)  
- `prototypes/local-ai/scripts/run-feasibility-checks.mjs`  
- Questo report: `docs/SPRINT-0-LOCAL-AI-FEASIBILITY.md`  

**Non eseguito (per vincolo):** PR, merge, deploy, modifica `main`.
