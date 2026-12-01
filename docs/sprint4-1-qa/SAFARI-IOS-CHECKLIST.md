# Checklist manuale Safari iOS (Sprint 4.1)

**Stato automatizzato:** non eseguita su iPhone fisico in questo ambiente.  
Le prove sotto restano **obbligatorie** prima di dare per chiusa la compatibilità Safari iOS.

## Ambiente consigliato

- iPhone aggiornato (Safari recente)
- Connessione stabile
- Spazio libero ≥ 200 MB
- Preferibilmente due dispositivi (A export → B import)

## Passi

1. Aprire Piano 30 Giorni su Safari iOS.
2. Completare onboarding (o usare profilo già onboarded).
3. Caricare una foto da **Foto** su un alimento personale (JPEG/HEIC convertito dal sistema se applicabile; l’app accetta JPEG/PNG/WebP).
4. Caricare una foto su una ricetta personale.
5. Caricare un’illustrazione su un esercizio personale (draft).
6. Chiudere Safari (swipe away) e riaprirlo.
7. Verificare che le tre immagini siano ancora presenti dopo reload.
8. Profilo → **Esporta con immagini**; salvare il file (Files / AirDrop / iCloud).
9. Su un secondo dispositivo (o dopo “Cancella tutti i dati” + profilo vuoto): **Importa backup**.
10. Verificare nomi entità + anteprime immagini dopo import e dopo un ulteriore reload.
11. (Opzionale) Riempire lo storage del telefono e riprovare un upload: deve comparire un messaggio chiaro sullo spazio, **senza** cancellare asset esistenti in automatico.
12. Verificare che un backup JSON classico V4 (senza media) resti importabile.

## Note WebP / HEIC

- Encode WebP via canvas: verificare su Safari iOS reale (fallback JPEG previsto).
- HEIC da Fotocamera: Safari può esporre un tipo diverso; se il MIME non è JPEG/PNG/WebP l’upload deve fallire con messaggio chiaro (comportamento atteso).

## Persistence

- Controllare se Safari chiede “Aggiungi a Home Screen” / storage persistente.
- Dopo background prolungato, riaprire e verificare IndexedDB ancora leggibile.
