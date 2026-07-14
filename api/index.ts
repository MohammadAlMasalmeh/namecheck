import type { VercelRequest, VercelResponse } from '@vercel/node'
import { ZodError } from 'zod'
import { createNameGenerator } from '../server/generator.js'
import { createOpenAIJsonCompleter, LlmConfigurationError } from '../server/llm.js'
import { createNameVerifier } from '../server/verifier.js'
import { z } from 'zod'

const completeJson = createOpenAIJsonCompleter(
  process.env.OPENAI_API_KEY,
  process.env.OPENAI_MODEL,
)
const generateName = createNameGenerator(completeJson)
const verifyName = createNameVerifier(completeJson)

const generateRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(4_000),
})

const verifyRequestSchema = z.object({
  targetName: z.string().trim().min(1).max(200).nullable().optional(),
  candidateName: z.string().max(200),
})

function sendError(response: VercelResponse, error: unknown) {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: 'INVALID_REQUEST',
      message: error.issues[0]?.message ?? 'The request is invalid.',
    })
    return
  }

  if (error instanceof LlmConfigurationError) {
    response.status(503).json({
      error: 'OPENAI_NOT_CONFIGURED',
      message: error.message,
    })
    return
  }

  console.error(error)
  response.status(502).json({
    error: 'UPSTREAM_ERROR',
    message: 'The language model request could not be completed.',
  })
}

export default async function handler(request: VercelRequest, response: VercelResponse) {
  const path = request.url?.split('?')[0] ?? ''

  try {
    if (request.method === 'GET' && path.endsWith('/health')) {
      response.status(200).json({
        ok: true,
        openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      })
      return
    }

    if (request.method === 'POST' && path.endsWith('/generate')) {
      const { prompt } = generateRequestSchema.parse(request.body)
      response.status(200).json({ name: await generateName(prompt) })
      return
    }

    if (request.method === 'POST' && path.endsWith('/verify')) {
      const { targetName, candidateName } = verifyRequestSchema.parse(request.body)
      response.status(200).json(await verifyName(targetName, candidateName))
      return
    }

    response.status(404).json({
      error: 'NOT_FOUND',
      message: 'Unknown API route.',
    })
  } catch (error) {
    sendError(response, error)
  }
}
