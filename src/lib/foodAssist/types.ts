import type { FoodCategory } from '../personalization/types'

/** Provenienza gratuita del suggerimento nutrizionale. */
export type FoodAssistSource =
  | 'local_estimate'
  | 'open_food_facts'
  | 'plate_vision'
  | 'barcode'

/** Base nutrizionale dichiarata dalla fonte (mai inventata). */
export type NutritionBasis = 'per_100g' | 'per_100ml' | 'unknown'

export type FoodSuggestion = {
  /** Id stabile per UI (non è FoodItem.id). */
  key: string
  name: string
  category: FoodCategory
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  source: FoodAssistSource
  /** Testo da mettere in description al salvataggio. */
  provenanceNote: string
  /** Barcode OFF se disponibile. */
  barcode?: string
  /** Confidence 0–1 se da vision/search. */
  confidence?: number
  /** Brand / prodotti OFF. */
  brand?: string
  /** 100 g vs 100 ml — non convertire arbitrariamente. */
  nutritionBasis?: NutritionBasis
  /** True se i valori sono tipici di catalogo, non etichetta. */
  isEstimate?: boolean
  /** File foto piatto (solo flusso vision; non upload esterno). */
  plateImageFile?: File
}

export type PlateDetection = {
  labelEn: string
  labelIt: string
  confidence: number
  suggestion: FoodSuggestion | null
}

/** Ingrediente stagato in ricetta prima del salvataggio definitivo. */
export type StagedFoodDraft = {
  stagingKey: string
  name: string
  category: FoodCategory
  description: string
  caloriesPer100g: number
  proteinPer100g: number
  carbsPer100g: number
  fatPer100g: number
  amount: string
  plateImageFile?: File
  /** Se già collegato a un FoodItem esistente. */
  existingFoodItemId?: string
}
