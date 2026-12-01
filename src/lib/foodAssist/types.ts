import type { FoodCategory } from '../personalization/types'

/** Provenienza gratuita del suggerimento nutrizionale. */
export type FoodAssistSource =
  | 'local_estimate'
  | 'open_food_facts'
  | 'plate_vision'
  | 'barcode'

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
}

export type PlateDetection = {
  labelEn: string
  labelIt: string
  confidence: number
  suggestion: FoodSuggestion | null
}
