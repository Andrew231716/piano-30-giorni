export type { FoodAssistSource, FoodSuggestion, PlateDetection } from './types'
export { searchLocalCatalog, listCatalogSuggestions, matchVisionLabel } from './localCatalog'
export { lookupBarcode, searchOpenFoodFacts } from './openFoodFacts'
export { searchFoodSuggestions } from './searchFoods'
export { analyzePlateImage } from './plateVision'
export {
  detectBarcodeFromFile,
  isBarcodeDetectorAvailable,
  startLiveBarcodeScan,
} from './barcodeScan'
export { inferFoodCategory } from './categoryMap'
