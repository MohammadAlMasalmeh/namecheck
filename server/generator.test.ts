import { describe, expect, it, vi } from 'vitest'
import { createNameGenerator } from './generator.js'
import type { CompleteJson } from './llm.js'

describe('LLM name generator', () => {
  it('returns one structured name and passes only the prompt', async () => {
    const completeJson = vi.fn<CompleteJson>().mockResolvedValue({
      name: 'Omar ibn Al Saleh',
    })
    const generateName = createNameGenerator(completeJson)

    await expect(generateName('An Arabic name with ibn and Al')).resolves.toBe(
      'Omar ibn Al Saleh',
    )

    const request = completeJson.mock.calls[0]?.[0]
    expect(JSON.parse(request?.user ?? '{}')).toEqual({
      prompt: 'An Arabic name with ibn and Al',
    })
    expect(request?.schemaName).toBe('generated_name')
  })

  it('rejects malformed multi-line model output', async () => {
    const completeJson = vi.fn<CompleteJson>().mockResolvedValue({
      name: 'First Name\nSecond Name',
    })

    await expect(createNameGenerator(completeJson)('Generate a name')).rejects.toThrow()
  })

  it('rejects names returned in a non-Latin script', async () => {
    const completeJson = vi.fn<CompleteJson>().mockResolvedValue({ name: 'ليلى حسن' })

    await expect(createNameGenerator(completeJson)('Generate an Arabic name')).rejects.toThrow()
  })
})
