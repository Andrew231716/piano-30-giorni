import { matchVisionLabel } from './localCatalog'
import type { PlateDetection } from './types'

/** Solo classi ImageNet ragionevolmente alimentari (niente cup/plate/ear). */
const FOODISH_LABELS = new Set(
  [
    'pizza',
    'pizza pie',
    'broccoli',
    'cauliflower',
    'cucumber',
    'bell pepper',
    'head cabbage',
    'mushroom',
    'agaric',
    'orange',
    'lemon',
    'banana',
    'pineapple',
    'strawberry',
    'granny smith',
    'corn',
    'zucchini',
    'artichoke',
    'guacamole',
    'ice cream',
    'french loaf',
    'bagel',
    'pretzel',
    'cheeseburger',
    'hotdog',
    'mashed potato',
    'carbonara',
    'meat loaf',
    'potpie',
    'burrito',
  ].map((s) => s.toLowerCase()),
)

const LABEL_IT: Record<string, string> = {
  pizza: 'Pizza',
  'pizza pie': 'Pizza',
  broccoli: 'Broccoli',
  cauliflower: 'Cavolfiore',
  cucumber: 'Cetriolo',
  'bell pepper': 'Peperone',
  'head cabbage': 'Insalata / cavolo',
  mushroom: 'Funghi',
  agaric: 'Funghi',
  orange: 'Arancia',
  banana: 'Banana',
  strawberry: 'Fragole',
  'granny smith': 'Mela',
  'mashed potato': 'Patate',
  'french loaf': 'Pane',
  bagel: 'Pane',
  cheeseburger: 'Panino carne',
  burrito: 'Wrap',
  corn: 'Mais',
  zucchini: 'Zucchine',
}

type MobileNetModel = {
  classify: (
    img: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
    topk?: number,
  ) => Promise<Array<{ className: string; probability: number }>>
}

let modelPromise: Promise<MobileNetModel> | null = null

async function loadModel(): Promise<MobileNetModel> {
  if (!modelPromise) {
    modelPromise = (async () => {
      const mobilenet = await import('@tensorflow-models/mobilenet')
      await import('@tensorflow/tfjs')
      return mobilenet.load({ version: 2, alpha: 0.5 })
    })()
  }
  return modelPromise
}

function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Impossibile leggere l’immagine del piatto.'))
    }
    img.src = url
  })
}

/**
 * Classificazione on-device (MobileNet ImageNet).
 * Non stima nutrizione né porzioni: solo etichette candidate da confermare.
 */
export async function analyzePlateImage(
  file: File,
): Promise<
  | { ok: true; detections: PlateDetection[] }
  | { ok: false; error: string }
> {
  try {
    const [model, img] = await Promise.all([loadModel(), fileToImage(file)])
    const preds = await model.classify(img, 8)
    const detections: PlateDetection[] = []
    const seen = new Set<string>()
    for (const p of preds) {
      const labelEn = p.className.split(',')[0]?.trim() ?? p.className
      const key = labelEn.toLowerCase()
      if (!FOODISH_LABELS.has(key)) continue
      if (seen.has(key)) continue
      seen.add(key)
      const suggestion = matchVisionLabel(labelEn)
      detections.push({
        labelEn,
        labelIt: LABEL_IT[key] ?? suggestion?.name ?? labelEn,
        confidence: p.probability,
        suggestion: suggestion
          ? {
              ...suggestion,
              confidence: p.probability,
              source: 'plate_vision',
              plateImageFile: file,
            }
          : null,
      })
    }
    return { ok: true, detections }
  } catch (e) {
    modelPromise = null
    return {
      ok: false,
      error:
        e instanceof Error
          ? e.message
          : 'Analisi piatto non riuscita. Seleziona i candidati dal catalogo.',
    }
  }
}

export function __resetPlateModelForTests() {
  modelPromise = null
}
