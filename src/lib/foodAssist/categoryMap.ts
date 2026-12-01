import type { FoodCategory } from '../personalization/types'

const RULES: Array<{ category: FoodCategory; needles: string[] }> = [
  {
    category: 'protein',
    needles: [
      'meat',
      'chicken',
      'beef',
      'pork',
      'turkey',
      'fish',
      'salmon',
      'tuna',
      'egg',
      'tofu',
      'legume',
      'pollo',
      'carne',
      'pesce',
      'uova',
      'prosciutto',
      'bresaola',
    ],
  },
  {
    category: 'dairy',
    needles: [
      'dairy',
      'milk',
      'yogurt',
      'yoghurt',
      'cheese',
      'latte',
      'formaggio',
      'mozzarella',
      'ricotta',
    ],
  },
  {
    category: 'fruit',
    needles: ['fruit', 'frutta', 'apple', 'banana', 'orange', 'berry', 'mela'],
  },
  {
    category: 'vegetable',
    needles: [
      'vegetable',
      'verdura',
      'salad',
      'tomato',
      'broccoli',
      'spinach',
      'carrot',
      'pepper',
      'zucchini',
    ],
  },
  {
    category: 'carb',
    needles: [
      'pasta',
      'rice',
      'bread',
      'cereal',
      'potato',
      'grain',
      'riso',
      'pane',
      'patat',
      'cereal',
      'oat',
    ],
  },
  {
    category: 'fat',
    needles: [
      'oil',
      'butter',
      'nut',
      'seed',
      'avocado',
      'olio',
      'burro',
      'noci',
      'mandorl',
    ],
  },
]

/** Mappa testo categorie OFF / etichette → FoodCategory app. */
export function inferFoodCategory(
  text: string | undefined | null,
): FoodCategory {
  if (!text) return 'other'
  const hay = text.toLowerCase()
  for (const rule of RULES) {
    if (rule.needles.some((n) => hay.includes(n))) return rule.category
  }
  return 'other'
}
