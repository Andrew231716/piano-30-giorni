export type {
  FoodAssistSource,
  FoodSuggestion,
  PlateDetection,
  StagedFoodDraft,
  NutritionBasis,
} from './types'
export { searchLocalCatalog, listCatalogSuggestions, matchVisionLabel } from './localCatalog'
export { lookupBarcode, searchOpenFoodFacts, OFF_REQUEST_TIMEOUT_MS } from './openFoodFacts'
export { searchFoodSuggestions } from './searchFoods'
export { analyzePlateImage } from './plateVision'
export {
  detectBarcodeFromFile,
  isBarcodeDetectorAvailable,
  startLiveBarcodeScan,
} from './barcodeScan'
export { inferFoodCategory } from './categoryMap'
export { validateEanCode } from './ean'
export {
  mergeStagedFoods,
  resolveStagedAgainstLibrary,
  suggestionToStaged,
} from './recipeStaging'
