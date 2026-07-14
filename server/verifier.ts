import { z } from 'zod'
import { assessCandidate, type VerificationResult } from '../src/verifier/nameVerifier.js'
import type { CompleteJson } from './llm.js'

const llmVerificationSchema = z
  .object({
    match: z.boolean(),
    confidence: z.number().min(0).max(1),
    reason: z.string().trim().min(1).max(320),
  })
  .strict()

const llmVerificationJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['match', 'confidence', 'reason'],
  properties: {
    match: { type: 'boolean' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    reason: {
      type: 'string',
      description:
        'A specific evidence-based explanation that quotes the differing name parts and names the linguistic phenomenon for each difference.',
    },
  },
} as const

export function createNameVerifier(completeJson: CompleteJson) {
  return async function verifyName(
    targetName: string | null | undefined,
    candidateName: string,
  ): Promise<VerificationResult> {
    const assessment = assessCandidate(targetName, candidateName)
    if (assessment.kind === 'decided') return assessment.result

    const response = await completeJson({
      schemaName: 'name_verification',
      schema: llmVerificationJsonSchema,
      temperature: 0,
      system: [
        'You are an independent name-identity verifier.',
        'You have no access to name generation and must reason only from the two supplied name strings.',
        'Evaluate orthographic, phonetic, transliteration, and conventional short-form evidence.',
        'Respect the order and semantic role of each name component.',
        'Treat a short form as equivalent only when it is an unambiguous traditional nickname.',
        'Modern standalone names remain distinct even when one is historically derived from, contained in, or etymologically related to the other.',
        'If a shorter given name is formed simply by dropping a leading segment from the longer given name, classify the names as distinct.',
        'Similar appearance or one shared component is not sufficient evidence of the same identity.',
        'Confidence measures certainty in your match or no-match decision.',
        'Write a concrete reason: quote each differing token pair (for example, "X" vs "Y"), state the exact phenomenon (transliteration, nickname, spacing, hyphenation, phonetic spelling, distinct given name, token-order reversal, surname-root change), and say why that supports match or no-match.',
        'Do not use vague phrases such as "similar", "closely related", "minor differences", or "likely the same person" without naming the concrete evidence.',
        'Keep the reason under 320 characters.',
      ].join(' '),
      user: JSON.stringify({
        targetName,
        candidateName,
        deterministicEvidence: assessment.evidence,
      }),
    })

    const parsed = llmVerificationSchema.parse(response)
    return { ...parsed, source: 'llm' }
  }
}
