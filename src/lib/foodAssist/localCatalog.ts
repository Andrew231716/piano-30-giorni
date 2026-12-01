import type { FoodCategory } from '../personalization/types'
import type { FoodSuggestion } from './types'

type LocalFood = {
  name: string
  aliases: string[]
  category: FoodCategory
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  /** Etichette ImageNet / Food-101 correlate (EN). */
  visionLabels?: string[]
}

/**
 * Valori tipici per 100 g (stime orientative, non etichetta).
 * Fonte: medie alimentari comuni / tabelle generiche.
 */
export const LOCAL_FOOD_CATALOG: readonly LocalFood[] = [
  { name: 'Petto di pollo', aliases: ['pollo', 'chicken', 'chicken breast'], category: 'protein', caloriesPer100g: 110, proteinPer100g: 23, carbsPer100g: 0, fatPer100g: 1.2, visionLabels: ['hen', 'cock'] },
  { name: 'Coscia di pollo', aliases: ['pollo coscia'], category: 'protein', caloriesPer100g: 177, proteinPer100g: 19, carbsPer100g: 0, fatPer100g: 11 },
  { name: 'Tacchino', aliases: ['turkey'], category: 'protein', caloriesPer100g: 104, proteinPer100g: 22, carbsPer100g: 0, fatPer100g: 1 },
  { name: 'Manzo magro', aliases: ['beef', 'carne bovina'], category: 'protein', caloriesPer100g: 137, proteinPer100g: 21, carbsPer100g: 0, fatPer100g: 6 },
  { name: 'Vitello', aliases: ['veal'], category: 'protein', caloriesPer100g: 110, proteinPer100g: 20, carbsPer100g: 0, fatPer100g: 3 },
  { name: 'Maiale magro', aliases: ['pork'], category: 'protein', caloriesPer100g: 143, proteinPer100g: 21, carbsPer100g: 0, fatPer100g: 6.5 },
  { name: 'Salmone', aliases: ['salmon'], category: 'protein', caloriesPer100g: 208, proteinPer100g: 20, carbsPer100g: 0, fatPer100g: 13 },
  { name: 'Tonno al naturale', aliases: ['tuna', 'tonno'], category: 'protein', caloriesPer100g: 116, proteinPer100g: 26, carbsPer100g: 0, fatPer100g: 1 },
  { name: 'Merluzzo', aliases: ['cod'], category: 'protein', caloriesPer100g: 82, proteinPer100g: 18, carbsPer100g: 0, fatPer100g: 0.7 },
  { name: 'Uovo intero', aliases: ['uova', 'egg', 'eggs'], category: 'protein', caloriesPer100g: 143, proteinPer100g: 13, carbsPer100g: 0.7, fatPer100g: 9.5 },
  { name: 'Albume', aliases: ['egg white'], category: 'protein', caloriesPer100g: 52, proteinPer100g: 11, carbsPer100g: 0.7, fatPer100g: 0.2 },
  { name: 'Tofu', aliases: ['tofu'], category: 'protein', caloriesPer100g: 76, proteinPer100g: 8, carbsPer100g: 1.9, fatPer100g: 4.8 },
  { name: 'Lenticchie cotte', aliases: ['lentils', 'lenticchie'], category: 'protein', caloriesPer100g: 116, proteinPer100g: 9, carbsPer100g: 20, fatPer100g: 0.4 },
  { name: 'Ceci cotti', aliases: ['chickpeas', 'ceci'], category: 'protein', caloriesPer100g: 164, proteinPer100g: 8.9, carbsPer100g: 27, fatPer100g: 2.6 },
  { name: 'Fagioli cotti', aliases: ['beans', 'fagioli'], category: 'protein', caloriesPer100g: 127, proteinPer100g: 8.7, carbsPer100g: 23, fatPer100g: 0.5 },
  { name: 'Riso bianco cotto', aliases: ['rice', 'riso'], category: 'carb', caloriesPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 },
  { name: 'Riso integrale cotto', aliases: ['brown rice'], category: 'carb', caloriesPer100g: 111, proteinPer100g: 2.6, carbsPer100g: 23, fatPer100g: 0.9 },
  { name: 'Pasta cotta', aliases: ['pasta', 'spaghetti', 'penne'], category: 'carb', caloriesPer100g: 131, proteinPer100g: 5, carbsPer100g: 25, fatPer100g: 1.1 },
  { name: 'Patata lessa', aliases: ['potato', 'patate', 'baked potato'], category: 'carb', caloriesPer100g: 87, proteinPer100g: 1.9, carbsPer100g: 20, fatPer100g: 0.1 },
  { name: 'Patata dolce', aliases: ['sweet potato'], category: 'carb', caloriesPer100g: 86, proteinPer100g: 1.6, carbsPer100g: 20, fatPer100g: 0.1 },
  { name: 'Pane integrale', aliases: ['bread', 'pane'], category: 'carb', caloriesPer100g: 247, proteinPer100g: 9, carbsPer100g: 41, fatPer100g: 4.2 },
  { name: 'Avena', aliases: ['oats', 'fiocchi avena'], category: 'carb', caloriesPer100g: 389, proteinPer100g: 17, carbsPer100g: 66, fatPer100g: 7 },
  { name: 'Quinoa cotta', aliases: ['quinoa'], category: 'carb', caloriesPer100g: 120, proteinPer100g: 4.4, carbsPer100g: 21, fatPer100g: 1.9 },
  { name: 'Cous cous cotto', aliases: ['couscous'], category: 'carb', caloriesPer100g: 112, proteinPer100g: 3.8, carbsPer100g: 23, fatPer100g: 0.2 },
  { name: 'Broccoli', aliases: ['broccoli'], category: 'vegetable', caloriesPer100g: 34, proteinPer100g: 2.8, carbsPer100g: 7, fatPer100g: 0.4, visionLabels: ['broccoli', 'head cabbage'] },
  { name: 'Zucchine', aliases: ['zucchini', 'courgette'], category: 'vegetable', caloriesPer100g: 17, proteinPer100g: 1.2, carbsPer100g: 3.1, fatPer100g: 0.3 },
  { name: 'Spinaci', aliases: ['spinach'], category: 'vegetable', caloriesPer100g: 23, proteinPer100g: 2.9, carbsPer100g: 3.6, fatPer100g: 0.4 },
  { name: 'Insalata mista', aliases: ['salad', 'lettuce', 'verdure', 'verdure miste'], category: 'vegetable', caloriesPer100g: 15, proteinPer100g: 1.2, carbsPer100g: 2.9, fatPer100g: 0.2, visionLabels: ['head cabbage', 'cucumber'] },
  { name: 'Pomodoro', aliases: ['tomato', 'pomodori'], category: 'vegetable', caloriesPer100g: 18, proteinPer100g: 0.9, carbsPer100g: 3.9, fatPer100g: 0.2 },
  { name: 'Carota', aliases: ['carrot', 'carote'], category: 'vegetable', caloriesPer100g: 41, proteinPer100g: 0.9, carbsPer100g: 10, fatPer100g: 0.2 },
  { name: 'Peperoni', aliases: ['bell pepper', 'pepper'], category: 'vegetable', caloriesPer100g: 31, proteinPer100g: 1, carbsPer100g: 6, fatPer100g: 0.3 },
  { name: 'Melanzana', aliases: ['eggplant', 'aubergine'], category: 'vegetable', caloriesPer100g: 25, proteinPer100g: 1, carbsPer100g: 6, fatPer100g: 0.2 },
  { name: 'Cavolfiore', aliases: ['cauliflower'], category: 'vegetable', caloriesPer100g: 25, proteinPer100g: 1.9, carbsPer100g: 5, fatPer100g: 0.3 },
  { name: 'Funghi', aliases: ['mushroom', 'mushrooms'], category: 'vegetable', caloriesPer100g: 22, proteinPer100g: 3.1, carbsPer100g: 3.3, fatPer100g: 0.3, visionLabels: ['mushroom', 'agaric'] },
  { name: 'Cipolla', aliases: ['onion'], category: 'vegetable', caloriesPer100g: 40, proteinPer100g: 1.1, carbsPer100g: 9.3, fatPer100g: 0.1 },
  { name: 'Aglio', aliases: ['garlic'], category: 'vegetable', caloriesPer100g: 149, proteinPer100g: 6.4, carbsPer100g: 33, fatPer100g: 0.5 },
  { name: 'Verdure grigliate miste', aliases: ['grilled vegetables', 'verdure grigliate', 'verdure miste grigliate'], category: 'vegetable', caloriesPer100g: 45, proteinPer100g: 1.5, carbsPer100g: 6, fatPer100g: 2 },
  { name: 'Mela', aliases: ['apple'], category: 'fruit', caloriesPer100g: 52, proteinPer100g: 0.3, carbsPer100g: 14, fatPer100g: 0.2, visionLabels: ['granny smith', 'orange'] },
  { name: 'Banana', aliases: ['banana'], category: 'fruit', caloriesPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 23, fatPer100g: 0.3, visionLabels: ['banana'] },
  { name: 'Arancia', aliases: ['orange'], category: 'fruit', caloriesPer100g: 47, proteinPer100g: 0.9, carbsPer100g: 12, fatPer100g: 0.1, visionLabels: ['orange'] },
  { name: 'Fragole', aliases: ['strawberry', 'strawberries'], category: 'fruit', caloriesPer100g: 32, proteinPer100g: 0.7, carbsPer100g: 7.7, fatPer100g: 0.3, visionLabels: ['strawberry'] },
  { name: 'Mirtilli', aliases: ['blueberry'], category: 'fruit', caloriesPer100g: 57, proteinPer100g: 0.7, carbsPer100g: 14, fatPer100g: 0.3 },
  { name: 'Pera', aliases: ['pear'], category: 'fruit', caloriesPer100g: 57, proteinPer100g: 0.4, carbsPer100g: 15, fatPer100g: 0.1 },
  { name: 'Kiwi', aliases: ['kiwi'], category: 'fruit', caloriesPer100g: 61, proteinPer100g: 1.1, carbsPer100g: 15, fatPer100g: 0.5 },
  { name: 'Uva', aliases: ['grape', 'grapes'], category: 'fruit', caloriesPer100g: 69, proteinPer100g: 0.7, carbsPer100g: 18, fatPer100g: 0.2 },
  { name: 'Yogurt bianco magro', aliases: ['yogurt', 'yoghurt'], category: 'dairy', caloriesPer100g: 56, proteinPer100g: 5.7, carbsPer100g: 7.7, fatPer100g: 0.2 },
  { name: 'Yogurt greco', aliases: ['greek yogurt'], category: 'dairy', caloriesPer100g: 97, proteinPer100g: 9, carbsPer100g: 3.6, fatPer100g: 5 },
  { name: 'Latte parzialmente scremato', aliases: ['milk', 'latte'], category: 'dairy', caloriesPer100g: 46, proteinPer100g: 3.3, carbsPer100g: 4.9, fatPer100g: 1.6 },
  { name: 'Mozzarella', aliases: ['mozzarella'], category: 'dairy', caloriesPer100g: 280, proteinPer100g: 18, carbsPer100g: 3.1, fatPer100g: 22 },
  { name: 'Parmigiano', aliases: ['parmesan', 'parmigiano'], category: 'dairy', caloriesPer100g: 392, proteinPer100g: 33, carbsPer100g: 3.2, fatPer100g: 26 },
  { name: 'Ricotta', aliases: ['ricotta'], category: 'dairy', caloriesPer100g: 174, proteinPer100g: 11, carbsPer100g: 3, fatPer100g: 13 },
  { name: 'Olio extravergine di oliva', aliases: ['olive oil', 'olio'], category: 'fat', caloriesPer100g: 884, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 100 },
  { name: 'Avocado', aliases: ['avocado'], category: 'fat', caloriesPer100g: 160, proteinPer100g: 2, carbsPer100g: 9, fatPer100g: 15 },
  { name: 'Mandorle', aliases: ['almond', 'almonds'], category: 'fat', caloriesPer100g: 579, proteinPer100g: 21, carbsPer100g: 22, fatPer100g: 50 },
  { name: 'Noci', aliases: ['walnut', 'walnuts'], category: 'fat', caloriesPer100g: 654, proteinPer100g: 15, carbsPer100g: 14, fatPer100g: 65 },
  { name: 'Burro di arachidi', aliases: ['peanut butter'], category: 'fat', caloriesPer100g: 588, proteinPer100g: 25, carbsPer100g: 20, fatPer100g: 50 },
  { name: 'Pizza margherita', aliases: ['pizza'], category: 'other', caloriesPer100g: 270, proteinPer100g: 11, carbsPer100g: 33, fatPer100g: 10, visionLabels: ['pizza', 'pizza pie'] },
  { name: 'Hummus', aliases: ['hummus'], category: 'other', caloriesPer100g: 166, proteinPer100g: 8, carbsPer100g: 14, fatPer100g: 10 },
] as const

function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function toSuggestion(food: LocalFood, confidence?: number): FoodSuggestion {
  return {
    key: `local:${slug(food.name)}`,
    name: food.name,
    category: food.category,
    caloriesPer100g: food.caloriesPer100g,
    proteinPer100g: food.proteinPer100g,
    carbsPer100g: food.carbsPer100g,
    fatPer100g: food.fatPer100g,
    source: 'local_estimate',
    confidence,
    provenanceNote:
      'Fonte: stima catalogo locale (valori tipici per 100 g). Non è un’etichetta verificata: controlla prima di usare.',
  }
}

function haystack(food: LocalFood): string {
  return [food.name, ...food.aliases].join(' ').toLowerCase()
}

/** Ricerca locale per nome / alias (gratis, offline). */
export function searchLocalCatalog(
  query: string,
  limit = 8,
): FoodSuggestion[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const scored = LOCAL_FOOD_CATALOG.map((food) => {
    const h = haystack(food)
    let score = 0
    if (food.name.toLowerCase() === q) score = 100
    else if (food.name.toLowerCase().startsWith(q)) score = 80
    else if (food.aliases.some((a) => a.toLowerCase() === q)) score = 75
    else if (h.includes(q)) score = 50
    else {
      const parts = q.split(/\s+/).filter(Boolean)
      const hit = parts.filter((p) => h.includes(p)).length
      if (hit === 0) score = 0
      else score = 20 + hit * 10
    }
    return { food, score }
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'it'))
  return scored.slice(0, limit).map((x) => toSuggestion(x.food, x.score / 100))
}

/** Match etichetta vision (EN) → suggerimento locale. */
export function matchVisionLabel(labelEn: string): FoodSuggestion | null {
  const needle = labelEn.toLowerCase().replace(/_/g, ' ')
  for (const food of LOCAL_FOOD_CATALOG) {
    if (food.visionLabels?.some((v) => needle.includes(v) || v.includes(needle))) {
      return {
        ...toSuggestion(food, 0.6),
        source: 'plate_vision',
        provenanceNote:
          'Fonte: riconoscimento piatto on-device (stima) + catalogo locale. Verifica porzioni e valori.',
      }
    }
    if (food.aliases.some((a) => needle.includes(a.toLowerCase()))) {
      return {
        ...toSuggestion(food, 0.55),
        source: 'plate_vision',
        provenanceNote:
          'Fonte: riconoscimento piatto on-device (stima) + catalogo locale. Verifica porzioni e valori.',
      }
    }
    if (needle.includes(food.name.toLowerCase())) {
      return {
        ...toSuggestion(food, 0.5),
        source: 'plate_vision',
        provenanceNote:
          'Fonte: riconoscimento piatto on-device (stima) + catalogo locale. Verifica porzioni e valori.',
      }
    }
  }
  return null
}

export function listCatalogSuggestions(limit = 24): FoodSuggestion[] {
  return LOCAL_FOOD_CATALOG.slice(0, limit).map((f) => toSuggestion(f))
}
