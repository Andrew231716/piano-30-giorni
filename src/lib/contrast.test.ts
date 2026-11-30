import { describe, expect, it } from 'vitest'
import {
  WCAG_AA_LARGE_OR_UI,
  WCAG_AA_NORMAL,
  contrastRatio,
} from './contrast'

/** Token Premium Wellness (allineati a src/styles/tokens.css). */
const TOKENS = {
  forest: '#1b4332',
  sage: '#74a892',
  sageText: '#457060',
  mist: '#e8f0ea',
  ivory: '#f6f3ec',
  ivoryDeep: '#ebe6dc',
  card: '#fffefb',
  ink: '#1a2e28',
  inkSoft: '#3d524b',
  muted: '#5c6b63',
  ok: '#2f6f4e',
  okBg: '#e7f3ec',
  partial: '#8a5f1f',
  partialBg: '#fff6e8',
  danger: '#a63d32',
  dangerBg: '#fceeed',
  info: '#3d6b5c',
  btnLight: '#f4fffb',
} as const

describe('Premium Wellness contrast (WCAG 2.2 AA)', () => {
  it('testo principale e secondario ≥ 4.5:1', () => {
    expect(contrastRatio(TOKENS.ink, TOKENS.ivory)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.ink, TOKENS.card)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.inkSoft, TOKENS.ivory)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.muted, TOKENS.ivory)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.muted, TOKENS.card)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(
      contrastRatio(TOKENS.muted, TOKENS.ivoryDeep),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
  })

  it('sage decorativo resta sotto AA come testo; sage-text lo supera', () => {
    expect(contrastRatio(TOKENS.sage, TOKENS.ivory)).toBeLessThan(WCAG_AA_NORMAL)
    expect(
      contrastRatio(TOKENS.sageText, TOKENS.ivory),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
    expect(
      contrastRatio(TOKENS.sageText, TOKENS.card),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
    expect(
      contrastRatio(TOKENS.sageText, TOKENS.mist),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
  })

  it('badge e stati ≥ 4.5:1 sui rispettivi fondi', () => {
    expect(contrastRatio(TOKENS.forest, TOKENS.mist)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.ok, TOKENS.okBg)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(
      contrastRatio(TOKENS.partial, TOKENS.partialBg),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
    expect(contrastRatio(TOKENS.danger, TOKENS.dangerBg)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
    expect(contrastRatio(TOKENS.info, TOKENS.ivory)).toBeGreaterThanOrEqual(
      WCAG_AA_NORMAL,
    )
  })

  it('focus ring sage-text ≥ 3:1 su ivory/card', () => {
    expect(
      contrastRatio(TOKENS.sageText, TOKENS.ivory),
    ).toBeGreaterThanOrEqual(WCAG_AA_LARGE_OR_UI)
    expect(
      contrastRatio(TOKENS.sageText, TOKENS.card),
    ).toBeGreaterThanOrEqual(WCAG_AA_LARGE_OR_UI)
  })

  it('pulsante primario chiaro su forest ≥ 4.5:1', () => {
    expect(
      contrastRatio(TOKENS.btnLight, TOKENS.forest),
    ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL)
  })
})
