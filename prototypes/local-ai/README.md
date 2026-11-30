# Local AI Feasibility Prototype (Sprint 0)

Prototipo **isolato** per valutare generazione immagini on-device.

## Cosa fa

1. Feature detection: WebGPU, shader-f16, WASM, Workers, Cache API, IndexedDB, storage quota.
2. Smoke test ONNX Runtime Web (WASM) su `models/tiny-add.onnx` — inferenza reale.
3. Catalogo modelli (NanoDiffuser ~382 MiB, SD-Turbo ~2.6 GB) con licenze.
4. Download esplicito + progresso + annullamento (Cache API / fallback mirror locale).
5. Probe generazione locale: VAE NanoDiffuser via ONNX (WebGPU se `shader-f16`, altrimenti WASM).
6. Salvataggio risultato in IndexedDB + download file.

## Cosa non fa

- Non tocca `src/`, schema 3, `piano30.state.v1`, backup, piani o dosi.
- Non chiama API cloud di generazione / inferenza.
- Non è montato nell’app Vite principale.
- Non completa ancora CLIP→UNet→VAE end-to-end (tokenizer/binding: sprint successivi).

## Avvio

Serve su localhost (WebGPU richiede secure context):

```bash
# Opzionale: scarica pesi (~382 MiB, gitignored)
./prototypes/local-ai/scripts/download-nanodiffuser.sh

npx --yes serve prototypes/local-ai -p 5188
```

Apri `http://127.0.0.1:5188`.

## Test automatici del prototipo

```bash
node prototypes/local-ai/scripts/run-feasibility-checks.mjs
```

## Risultati misurati (ambiente cloud headless, 2026-11-30)

| Check | Esito |
|-------|--------|
| ORT WASM smoke (`tiny-add`) | PASS (~0.4–0.5 s) |
| NanoDiffuser HEAD sizes | ~378.4 MiB totali |
| WebGPU API + device | presenti |
| `shader-f16` | **assente** su HeadlessChrome cloud |
| VAE probe (EP=wasm, 512×512) | PASS ~4.7 s end-to-end; PNG non banale (~0.7–1 MiB) |
| VAE WebGPU senza f16 | sessione OK ma output nero / shader WGSL invalidi |

## Limiti noti

- T2I fp16 affidabile richiede **WebGPU + shader-f16** (desktop Chrome/Edge tipici; Safari/iPhone: non contare su WebGPU oggi).
- I file `.onnx` usano pesi esterni (`.onnx.data`): caricare con `ArrayBuffer` + `externalData`.
- Pesi NanoDiffuser **non** sono in git (vedi `models/nanodiffuser/.gitignore`).
