# PULZ

Web app personale (italiano, mobile-first) per un percorso di 30 giorni su alimentazione, abitudini, peso e girovita.

## Stack

- Vite + React + TypeScript
- Persistenza locale (`localStorage`) con schema versionato
- Recharts per i grafici, Lucide per le icone
- Vitest per i test

## Avvio

```bash
npm install
npm run dev
```

## Script

- `npm run build` — typecheck + build produzione
- `npm test` — test unitari
- `npm run lint` — lint

## Privacy

Il diario è locale. Il collegamento facoltativo con Comandi Rapidi conserva nel progetto Supabase privato i riepiloghi inviati dal telefono. Le due chiavi personali sono separate nel Vault. Export/import JSON e cancellazione disponibili nel Profilo.

## Nota

Strumento di organizzazione e auto-monitoraggio, non un dispositivo medico. I target nutrizionali sono stime modificabili. L’attività fisica è subordinata all’autorizzazione clinica dell’utente.

## PULZ per iPhone

Su macOS con Xcode 26 o successivo e Node 24, eseguire `npm ci`, `npm run ios:sync` e `npm run ios:open`. In Signing & Capabilities selezionare il team Apple e un identificativo app disponibile con HealthKit abilitato. Installare su un iPhone dal progetto App. Per TestFlight occorrono la firma di distribuzione e l’accesso ad App Store Connect.

Nel Profilo scegliere **Collega Apple Salute**. La versione iOS legge gli ultimi 90 giorni su autorizzazione, all’apertura e in risposta agli aggiornamenti consegnati da iOS. I campioni letti restano in memoria sul dispositivo. Scollega interrompe gli osservatori. Per cambiare i permessi di lettura usare le impostazioni di Salute. La web app continua a supportare ZIP e XML. Per trasferire il diario già presente in Safari usare il backup JSON dal Profilo e ripristinarlo nell’app installata.
