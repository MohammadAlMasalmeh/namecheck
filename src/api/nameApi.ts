import type { VerificationResult } from '../verifier/nameVerifier'

type ErrorPayload = {
  message?: string
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const payload = (await response.json().catch(() => ({}))) as T & ErrorPayload
  if (!response.ok) {
    throw new Error(payload.message ?? 'The request could not be completed.')
  }

  return payload
}

export async function generateTargetName(prompt: string): Promise<string> {
  const result = await postJson<{ name: string }>('/api/generate', { prompt })
  return result.name
}

export function verifyCandidateName(
  targetName: string | null,
  candidateName: string,
): Promise<VerificationResult> {
  return postJson<VerificationResult>('/api/verify', {
    targetName,
    candidateName,
  })
}
