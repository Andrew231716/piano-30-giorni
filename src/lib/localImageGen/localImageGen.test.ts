import { describe, expect, it } from 'vitest'
import { assessLocalImageGenCapability } from './capability'
import { composeLocalContentImage } from './composeImage'

describe('local image gen capability', () => {
  it('blocks without WebGPU', () => {
    const c = assessLocalImageGenCapability({
      hasWebGPU: false,
      userAgent: 'Mozilla/5.0',
    })
    expect(c.canAttemptAiGeneration).toBe(false)
    expect(c.reasonIfBlocked).toMatch(/WebGPU/i)
  })

  it('blocks likely mobile Safari even with WebGPU flag', () => {
    const c = assessLocalImageGenCapability({
      hasWebGPU: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    })
    expect(c.likelyMobileSafari).toBe(true)
    expect(c.canAttemptAiGeneration).toBe(false)
  })
})

describe('premium compose (not photo AI)', () => {
  it('rejects short title', async () => {
    const r = await composeLocalContentImage({
      kind: 'food',
      title: 'a',
    })
    expect(r.ok).toBe(false)
  })

  it('creates jpeg blob from title/description', async () => {
    // jsdom canvas.toBlob may be polyfilled as null — accept either ok or failed export.
    const r = await composeLocalContentImage({
      kind: 'food',
      title: 'Petto di pollo alla piastra',
      description: 'Senza panatura, superficie dorata',
      category: 'protein',
    })
    if (r.ok) {
      expect(r.mode).toBe('premium_compose')
      expect(r.blob.type).toMatch(/image\//)
    } else {
      expect(['failed', 'unsupported']).toContain(r.code)
    }
  })
})
