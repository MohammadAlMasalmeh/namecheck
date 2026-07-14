import { describe, expect, it, vi } from 'vitest'
import type { CompleteJson } from './llm.js'
import { createNameVerifier } from './verifier.js'

describe('hybrid name verifier', () => {
  it('keeps high-confidence generic normalization deterministic', async () => {
    const completeJson = vi.fn<CompleteJson>()
    const verifyName = createNameVerifier(completeJson)

    await expect(verifyName("Ana-Maria D'Costa", 'ana maria dcosta')).resolves.toMatchObject({
      match: true,
      source: 'deterministic',
    })
    expect(completeJson).not.toHaveBeenCalled()
  })

  it('sends only the target, candidate, and derived evidence for adjudication', async () => {
    const completeJson = vi.fn<CompleteJson>().mockResolvedValue({
      match: true,
      confidence: 0.88,
      reason: 'The names are consistent phonetic and transliteration variants.',
    })
    const verifyName = createNameVerifier(completeJson)

    await expect(
      verifyName('Nikolai Tsvetkov', 'Nicolai Zvetkoff'),
    ).resolves.toMatchObject({
      match: true,
      confidence: 0.88,
      source: 'llm',
    })

    const request = completeJson.mock.calls[0]?.[0]
    const userPayload = JSON.parse(request?.user ?? '{}') as Record<string, unknown>
    expect(Object.keys(userPayload).sort()).toEqual([
      'candidateName',
      'deterministicEvidence',
      'targetName',
    ])
    expect(userPayload).not.toHaveProperty('prompt')
    expect(userPayload).not.toHaveProperty('history')
    expect(request?.temperature).toBe(0)
  })

  it('rejects model output outside the structured contract', async () => {
    const completeJson = vi.fn<CompleteJson>().mockResolvedValue({
      match: 'probably',
      confidence: 5,
      reason: '',
    })

    await expect(
      createNameVerifier(completeJson)('Nikolai Tsvetkov', 'Nicolai Zvetkoff'),
    ).rejects.toThrow()
  })
})
