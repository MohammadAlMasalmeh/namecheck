import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('generator/verifier boundary', () => {
  it('does not let the verifier import or call the generator', () => {
    const verifierSource = readFileSync(new URL('./verifier.ts', import.meta.url), 'utf8')

    expect(verifierSource).not.toMatch(/from ['"].*generator/)
    expect(verifierSource).not.toContain('generateName(')
  })
})
