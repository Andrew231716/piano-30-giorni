# Media locali — Premium Wellness

Asset statici serviti da Vite sotto `/media/`.

## Cartelle

| Path | Uso |
|------|-----|
| `recipes/` | Fotografie ricette (Sprint 2) |
| `exercises/` | Illustrazioni esercizi (Sprint 3) |
| `decor/` | Eventuali decorazioni leggere |

## Convenzioni

- Formati preferiti: `webp` (poi `jpg`/`png`/`svg`).
- Nome file = id stabile contenuto (`mealId`, `exerciseId`), sanificato.
- Nessuna API esterna a runtime.
- Registrare gli asset esistenti in `src/lib/media.ts` → `MEDIA_REGISTRY`.
- Finché un id non è nel registry, i componenti `MediaImage` / `PhotoCard` / `ExerciseCard` mostrano un fallback testuale.

## Sprint 1

Cartelle preparate senza immagini placeholder generiche.
