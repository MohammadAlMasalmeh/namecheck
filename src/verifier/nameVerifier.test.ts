import { describe, expect, it } from 'vitest'
import { assessCandidate, verifyCandidate } from './nameVerifier'

describe('generic deterministic name assessment', () => {
  it('normalizes casing, punctuation, and spacing without a name-specific rule', () => {
    expect(verifyCandidate("Ana-Maria D'Costa", 'ana maria dcosta')).toMatchObject({
      match: true,
      source: 'deterministic',
    })
  })

  it('detects adjacent letter transpositions generically', () => {
    expect(verifyCandidate('Mira Loden', 'Mria Loden')).toMatchObject({
      match: true,
      source: 'deterministic',
    })
  })

  it('rejects token-order changes generically', () => {
    expect(verifyCandidate('Noor Kareem', 'Kareem Noor')).toMatchObject({
      match: false,
      confidence: 0.99,
      source: 'deterministic',
    })
  })

  it('routes unresolved linguistic differences to independent adjudication', () => {
    expect(assessCandidate('Nikolai Tsvetkov', 'Nicolai Zvetkoff')).toMatchObject({
      kind: 'ambiguous',
    })
  })

  it('returns a clear error when no target exists', () => {
    expect(verifyCandidate(null, 'Any Name')).toMatchObject({
      match: false,
      confidence: 0,
      error: 'NO_TARGET',
    })
  })

  it('returns a clear error for an empty candidate', () => {
    expect(verifyCandidate('Target Name', '  ')).toMatchObject({
      match: false,
      confidence: 0,
      error: 'EMPTY_CANDIDATE',
    })
  })
})
