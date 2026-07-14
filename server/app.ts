import express, { type NextFunction, type Request, type Response } from 'express'
import { z, ZodError } from 'zod'
import { createNameGenerator } from './generator.js'
import { createOpenAIJsonCompleter, LlmConfigurationError } from './llm.js'
import { createNameVerifier } from './verifier.js'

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

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', (_request, response) => {
    response.json({
      ok: true,
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
    })
  })

  app.post('/api/generate', async (request, response, next) => {
    try {
      const { prompt } = generateRequestSchema.parse(request.body)
      response.json({ name: await generateName(prompt) })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/verify', async (request, response, next) => {
    try {
      const { targetName, candidateName } = verifyRequestSchema.parse(request.body)
      response.json(await verifyName(targetName, candidateName))
    } catch (error) {
      next(error)
    }
  })

  app.use(
    (error: unknown, _request: Request, response: Response, _next: NextFunction) => {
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
    },
  )

  return app
}
