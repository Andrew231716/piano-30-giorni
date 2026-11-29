import type { Exercise } from './programTypes'

export const EXERCISE_CATALOG: Exercise[] = [
  {
    "id": "walk-easy",
    "name": "Camminata tranquilla",
    "description": "Camminata a passo confortevole, senza corsa né salti.",
    "instructions": [
      "Mantieni un ritmo in cui riesci a parlare.",
      "Evita salite ripide se aumentano i sintomi.",
      "Interrompi se compare dolore irradiato nuovo."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non è un esercizio terapeutico prescritto.",
      "Interrompi in caso di dolore, formicolii nuovi o malessere."
    ],
    "status": "active"
  },
  {
    "id": "wall-push",
    "name": "Piegetti alla parete",
    "description": "Spinte leggere contro la parete, senza carichi.",
    "instructions": [
      "Mani sulla parete a larghezza spalle.",
      "Piega i gomiti avvicinando il petto.",
      "Spingi via senza trattenere il respiro."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Evita se provoca dolore alla schiena o alle spalle."
    ],
    "status": "active",
    "defaultSets": 2,
    "defaultReps": "8-10",
    "defaultRestSeconds": 45,
    "alternativeId": "shoulder-rolls"
  },
  {
    "id": "glute-bridge",
    "name": "Ponte glutei a terra",
    "description": "Sollevamento del bacino da sdraiati, senza carico.",
    "instructions": [
      "Sdraiati supino, ginocchia piegate.",
      "Solleva il bacino senza inarcare eccessivamente.",
      "Scendi lentamente."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non spingere in apnea.",
      "Riduci il range se avverti fastidio lombare.",
      "In attesa di conferma del medico o fisioterapista: non proposto come esercizio da eseguire."
    ],
    "status": "pending_review",
    "defaultSets": 2,
    "defaultReps": "8-12",
    "defaultRestSeconds": 45
  },
  {
    "id": "bird-dog",
    "name": "Bird dog controllato",
    "description": "Estensione opposta braccio-gamba senza rotazioni.",
    "instructions": [
      "In quadrupedia, schiena neutra.",
      "Estendi un braccio e la gamba opposta.",
      "Mantieni il bacino stabile, senza torcere."
    ],
    "difficulty": "moderato",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Se non riesci a mantenere stabilità, resta in alternativa più semplice.",
      "In attesa di conferma del medico o fisioterapista: non proposto come esercizio da eseguire."
    ],
    "status": "pending_review",
    "defaultSets": 2,
    "defaultReps": "6 per lato",
    "defaultRestSeconds": 45,
    "alternativeId": "heel-slides"
  },
  {
    "id": "dead-bug",
    "name": "Dead bug delicato",
    "description": "Controllo del tronco senza crunch né torsioni.",
    "instructions": [
      "Supino, braccia verso l’alto e ginocchia a 90°.",
      "Allunga un braccio e la gamba opposta senza archiare la schiena.",
      "Torna al centro e alterna."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non alzare la testa né fare crunch.",
      "In attesa di conferma del medico o fisioterapista: non proposto come esercizio da eseguire."
    ],
    "status": "pending_review",
    "defaultSets": 2,
    "defaultReps": "6 per lato",
    "defaultRestSeconds": 40
  },
  {
    "id": "heel-slides",
    "name": "Scivolamenti del tallone",
    "description": "Mobilità delicata degli arti inferiori.",
    "instructions": [
      "Supino, scivola un tallone allontanando e avvicinando.",
      "Movimento lento e controllato."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Utile nei giorni di recupero attivo."
    ],
    "status": "active",
    "defaultSets": 2,
    "defaultReps": "10 per lato",
    "defaultRestSeconds": 30
  },
  {
    "id": "chair-sit",
    "name": "Alzarsi e sedersi dalla sedia",
    "description": "Squat assistito sulla sedia, senza salti né pesi.",
    "instructions": [
      "Piedi a larghezza bacino.",
      "Scendi verso la sedia e rialzati senza rimbalzare.",
      "Usa i braccioli solo se serve."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Riduci il range se compare dolore."
    ],
    "status": "active",
    "defaultSets": 2,
    "defaultReps": "8-10",
    "defaultRestSeconds": 50
  },
  {
    "id": "wall-sit",
    "name": "Isometria alla parete",
    "description": "Posizione seduta alla parete a basso sforzo.",
    "instructions": [
      "Schiena alla parete, scendi a un angolo comodo.",
      "Respira normalmente.",
      "Non scendere oltre la soglia di comfort."
    ],
    "difficulty": "moderato",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Fermati subito se aumenta il dolore irradiato.",
      "In attesa di conferma del medico o fisioterapista: non proposto come esercizio da eseguire."
    ],
    "status": "pending_review",
    "defaultSets": 2,
    "defaultReps": "20-30 secondi",
    "defaultRestSeconds": 60
  },
  {
    "id": "shoulder-rolls",
    "name": "Circonduzioni spalle",
    "description": "Mobilità scapolo-omerale senza carico.",
    "instructions": [
      "In piedi o seduto.",
      "Ruota lentamente le spalle avanti e indietro."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Movimento ampio ma indolore."
    ],
    "status": "active",
    "defaultSets": 2,
    "defaultReps": "10 avanti + 10 indietro",
    "defaultRestSeconds": 20
  },
  {
    "id": "diaphragm-breath",
    "name": "Respirazione diaframmatica",
    "description": "Respiro lento senza trattenere l’aria.",
    "instructions": [
      "Una mano sul ventre.",
      "Inspira dal naso facendo espandere l’addome.",
      "Espira lentamente dalla bocca."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non forzare né trattenere il respiro."
    ],
    "status": "active",
    "defaultSets": 1,
    "defaultReps": "8 respiri",
    "defaultRestSeconds": 0
  },
  {
    "id": "march-spot",
    "name": "Marcia sul posto",
    "description": "Marcia lenta senza saltelli.",
    "instructions": [
      "Solleva un ginocchio per volta.",
      "Mantieni il tronco stabile.",
      "Niente rimbalzi."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Alternativa alla camminata indoor."
    ],
    "status": "active",
    "defaultSets": 2,
    "defaultReps": "30-45 secondi",
    "defaultRestSeconds": 40
  },
  {
    "id": "pelvic-tilt",
    "name": "Inclinazione pelvica supina",
    "description": "Piccolo controllo del bacino a terra.",
    "instructions": [
      "Supino, ginocchia piegate.",
      "Appoggia la zona lombare al pavimento delicatamente.",
      "Rilascia."
    ],
    "difficulty": "facile",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Movimento minimo, senza spinte.",
      "In attesa di conferma del medico o fisioterapista: non proposto come esercizio da eseguire."
    ],
    "status": "pending_review",
    "defaultSets": 2,
    "defaultReps": "8-10",
    "defaultRestSeconds": 30
  },
  {
    "id": "pending-hip-hinge",
    "name": "Hip hinge a corpo libero",
    "description": "Insegnamento dell’inclinazione del busto; da confermare individualmente.",
    "instructions": [
      "Da confermare con il professionista."
    ],
    "difficulty": "moderato",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non attivo nel programma finché non verificato."
    ],
    "status": "pending_review"
  },
  {
    "id": "pending-side-plank",
    "name": "Side plank modificato",
    "description": "Variante laterale; può non essere adatta a tutti.",
    "instructions": [
      "In attesa di conferma."
    ],
    "difficulty": "moderato",
    "constraintsRespected": [
      "no-jump",
      "no-load",
      "no-twist",
      "no-crunch",
      "no-run",
      "bodyweight-only"
    ],
    "safetyNotes": [
      "Non proposto come esercizio da eseguire."
    ],
    "status": "pending_review"
  }
]

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(
  EXERCISE_CATALOG.map((e) => [e.id, e]),
)

export function getActiveExercises(): Exercise[] {
  return EXERCISE_CATALOG.filter((e) => e.status === 'active')
}

export function getPendingExercises(): Exercise[] {
  return EXERCISE_CATALOG.filter((e) => e.status === 'pending_review')
}
