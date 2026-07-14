export type VerificationResult = {
  match: boolean
  confidence: number
  reason: string
  source?: 'deterministic' | 'llm'
  error?: 'NO_TARGET' | 'EMPTY_CANDIDATE' | 'SERVICE_ERROR'
}

export type VerificationAssessment =
  | { kind: 'decided'; result: VerificationResult }
  | {
      kind: 'ambiguous'
      evidence: {
        normalizedTarget: string
        normalizedCandidate: string
        characterSimilarity: number
        targetTokenCount: number
        candidateTokenCount: number
        summary: string
      }
    }

function words(value: string): string[] {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’.-]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function levenshteinDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex]
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1
      current[rightIndex] = Math.min(
        (current[rightIndex - 1] ?? 0) + 1,
        (previous[rightIndex] ?? 0) + 1,
        (previous[rightIndex - 1] ?? 0) + substitutionCost,
      )
    }
    previous.splice(0, previous.length, ...current)
  }

  return previous[right.length] ?? 0
}

function characterSimilarity(left: string, right: string): number {
  const longestLength = Math.max(left.length, right.length)
  if (longestLength === 0) return 1
  return Number((1 - levenshteinDistance(left, right) / longestLength).toFixed(3))
}

function isSingleAdjacentTransposition(left: string, right: string): boolean {
  if (left.length !== right.length || left === right) return false

  const differences: number[] = []
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) differences.push(index)
  }

  return (
    differences.length === 2 &&
    differences[1] === differences[0] + 1 &&
    left[differences[0]] === right[differences[1]] &&
    left[differences[1]] === right[differences[0]]
  )
}

function differsOnlyByTranspositions(target: string, candidate: string): boolean {
  const targetWords = words(target)
  const candidateWords = words(candidate)
  if (targetWords.length !== candidateWords.length) return false

  let foundTransposition = false
  const compatible = targetWords.every((word, index) => {
    const candidateWord = candidateWords[index]
    if (word === candidateWord) return true
    if (candidateWord && isSingleAdjacentTransposition(word, candidateWord)) {
      foundTransposition = true
      return true
    }
    return false
  })

  return compatible && foundTransposition
}

function hasChangedTokenOrder(target: string, candidate: string): boolean {
  const targetWords = words(target)
  const candidateWords = words(candidate)
  if (targetWords.length !== candidateWords.length || targetWords.length < 2) return false
  if (targetWords.every((word, index) => word === candidateWords[index])) return false

  return [...targetWords].sort().join('|') === [...candidateWords].sort().join('|')
}

function deterministicResult(
  match: boolean,
  confidence: number,
  reason: string,
): VerificationResult {
  return { match, confidence, reason, source: 'deterministic' }
}

export function assessCandidate(
  targetName: string | null | undefined,
  candidateName: string,
): VerificationAssessment {
  if (!targetName?.trim()) {
    return {
      kind: 'decided',
      result: {
        ...deterministicResult(false, 0, 'Generate a target name before running verification.'),
        error: 'NO_TARGET',
      },
    }
  }

  if (!candidateName.trim()) {
    return {
      kind: 'decided',
      result: {
        ...deterministicResult(false, 0, 'Enter a candidate name to verify.'),
        error: 'EMPTY_CANDIDATE',
      },
    }
  }

  const targetWords = words(targetName)
  const candidateWords = words(candidateName)
  const normalizedTarget = targetWords.join('')
  const normalizedCandidate = candidateWords.join('')

  if (normalizedTarget === normalizedCandidate) {
    return {
      kind: 'decided',
      result: deterministicResult(
        true,
        1,
        'The names are identical after normalizing case, spacing, and punctuation.',
      ),
    }
  }

  if (differsOnlyByTranspositions(targetName, candidateName)) {
    return {
      kind: 'decided',
      result: deterministicResult(
        true,
        0.86,
        'The names differ only by minor adjacent-letter transpositions.',
      ),
    }
  }

  if (hasChangedTokenOrder(targetName, candidateName)) {
    return {
      kind: 'decided',
      result: deterministicResult(
        false,
        0.99,
        'The same name tokens appear in a different order, which changes the identity.',
      ),
    }
  }

  return {
    kind: 'ambiguous',
    evidence: {
      normalizedTarget,
      normalizedCandidate,
      characterSimilarity: characterSimilarity(normalizedTarget, normalizedCandidate),
      targetTokenCount: targetWords.length,
      candidateTokenCount: candidateWords.length,
      summary:
        'Generic normalization, adjacent transposition detection, and token-order analysis were inconclusive.',
    },
  }
}

/**
 * Synchronous compatibility API for deterministic and offline callers.
 * The server uses assessCandidate and sends only ambiguous cases to its own LLM.
 */
export function verifyCandidate(
  targetName: string | null | undefined,
  candidateName: string,
): VerificationResult {
  const assessment = assessCandidate(targetName, candidateName)
  if (assessment.kind === 'decided') return assessment.result

  return deterministicResult(
    false,
    0.5,
    'This pair requires independent linguistic adjudication.',
  )
}
