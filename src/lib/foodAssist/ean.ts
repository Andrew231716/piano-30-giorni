/**
 * Validazione EAN-8 / EAN-13 (checksum GS1) e limiti ragionevoli.
 * Nessuna “correzione” silenziosa del codice.
 */

export type EanValidation =
  | { ok: true; digits: string; kind: 'ean-8' | 'ean-13' | 'upc-a' }
  | { ok: false; error: string }

function checksumOk(digits: string): boolean {
  const len = digits.length
  let sum = 0
  for (let i = 0; i < len - 1; i++) {
    const n = digits.charCodeAt(i) - 48
    const fromRight = len - 1 - i
    // Pesi GS1: dalla destra, posizioni dispari ×3, pari ×1 (escluso check digit).
    const weight = fromRight % 2 === 1 ? 3 : 1
    sum += n * weight
  }
  const check = (10 - (sum % 10)) % 10
  return check === digits.charCodeAt(len - 1) - 48
}

/**
 * Accetta solo cifre; UPC-A (12) viene normalizzato a EAN-13 con leading 0
 * solo per il checksum, ma si conserva il digit string inviato se già 13.
 */
export function validateEanCode(raw: string): EanValidation {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, error: 'Inserisci un codice a barre.' }
  }
  if (/\D/.test(trimmed.replace(/\s/g, ''))) {
    // Allow spaces then strip
  }
  const digits = trimmed.replace(/\s/g, '')
  if (!/^\d+$/.test(digits)) {
    return { ok: false, error: 'Il codice a barre deve contenere solo cifre.' }
  }
  if (digits.length < 8 || digits.length > 14) {
    return {
      ok: false,
      error: 'Lunghezza codice non valida (attesi EAN-8, UPC-A o EAN-13).',
    }
  }

  if (digits.length === 8) {
    if (!checksumOk(digits)) {
      return { ok: false, error: 'Checksum EAN-8 non valido.' }
    }
    return { ok: true, digits, kind: 'ean-8' }
  }

  if (digits.length === 12) {
    const as13 = `0${digits}`
    if (!checksumOk(as13)) {
      return { ok: false, error: 'Checksum UPC-A non valido.' }
    }
    return { ok: true, digits, kind: 'upc-a' }
  }

  if (digits.length === 13) {
    if (!checksumOk(digits)) {
      return { ok: false, error: 'Checksum EAN-13 non valido.' }
    }
    return { ok: true, digits, kind: 'ean-13' }
  }

  return {
    ok: false,
    error: 'Formato non supportato. Usa EAN-8, UPC-A (12) o EAN-13.',
  }
}
