/** Solo ID pasti noti (bundle leggero per validazione import). */
export const KNOWN_MEAL_IDS: ReadonlySet<string> = new Set([
  'bf-yogurt-avena',
  'bf-uova-pane',
  'bf-fiocchi-latte',
  'bf-ricotta-fichi',
  'bf-toast-avocado',
  'bf-skyr-frutta',
  'ms-frutto-yogurt',
  'ms-crackers-feta',
  'ms-smoothie',
  'ms-pane-marmellata',
  'lu-riso-pollo',
  'lu-pasta-tonno',
  'lu-couscous-tacchino',
  'lu-riso-salmone',
  'lu-pasta-legumi',
  'lu-insalata-ceci',
  'lu-patate-merluzzo',
  'lu-farro-pollo',
  'lu-weekend-pizza',
  'lu-weekend-pasta',
  'as-skyr',
  'as-frutta-noci',
  'as-cioccolato-yogurt',
  'as-hummus-carote',
  'dn-pesce-patate',
  'dn-omelette-insalata',
  'dn-tacchino-quinoa',
  'dn-zuppa-ceci',
  'dn-pollo-insalata',
  'dn-uova-verdure',
  'dn-salmone-insalata',
  'dn-weekend-gelato',
])

export function isKnownMealId(id: string): boolean {
  return KNOWN_MEAL_IDS.has(id)
}
