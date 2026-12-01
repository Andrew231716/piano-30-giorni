# Sprint 5 — Fase 0 UX Audit

Base: `main` @ `04c2548` (Sprint 1–4.1 presenti).

## Problemi UX attuali

| Area | Issue |
|------|--------|
| Food | Liste testuali senza thumb; layout “admin”; azioni compete col testo su mobile |
| Recipe | Modal lunghissima; completeness in inglese; Anteprima sovrapposta; categoria free-text vs enum alimenti |
| Exercise | Muro di azioni; vincoli come id macchina; detail dice ancora “Sprint 4”; delete = primary |
| Programs | Salvataggio a ogni keystroke; rename con CTA separata; densità Organizza |
| Media | CSS inline con `--pw-sage` inesistente; preview poco integrata nelle liste |
| Tabs | Training usa classi senza stile reale; Nutrition ha 6 pill dense |

## Passaggi inutili

- Ricetta: Pubblica da lista e editor + Anteprima in secondo modal
- Esercizio: Dettaglio poi Modifica; workflow su più tap dalla lista
- Programma: “Salva nome” separato; flash “Giorno aggiornato” a ogni carattere

## Componenti riutilizzabili

`Card`, `Badge`, `EmptyState`, `SectionHeader`, `Button`, `Expandable`, `MediaImage`, `MediaAssetField`, token `--forest/--sage/--ivory`, `.pw-photo-card`, `.pw-exercise-card`

## Miglioramenti proposti (senza toccare logica)

1. Card visuali libreria (thumb asset o placeholder premium)
2. Modal wide + sezioni Expandable negli editor lunghi
3. Editor ricetta a step (Generale → Ingredienti → Preparazione → Media → Pubblica)
4. Status esercizi chiari (eseguibile / in revisione / bozza) senza claim di “sicurezza clinica”
5. Programmi: debounce salvataggio giorno; CTA primarie più chiare
6. MediaAssetField su token reali; thumbs in lista
7. CSS dedicato `pw-library-*` + `modal--wide`
