import OpenAI from 'openai'

export type JsonCompletionOptions = {
  system: string
  user: string
  schemaName: string
  schema: Record<string, unknown>
  temperature?: number
}

export type CompleteJson = (options: JsonCompletionOptions) => Promise<unknown>

export class LlmConfigurationError extends Error {
  constructor() {
    super('OPENAI_API_KEY is not configured on the server.')
    this.name = 'LlmConfigurationError'
  }
}

export function createOpenAIJsonCompleter(
  apiKey: string | undefined,
  model = 'gpt-4.1-mini',
): CompleteJson {
  if (!apiKey) {
    return async () => {
      throw new LlmConfigurationError()
    }
  }

  const client = new OpenAI({ apiKey })

  return async ({ system, user, schemaName, schema, temperature = 0 }) => {
    const completion = await client.chat.completions.create({
      model,
      temperature,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: schemaName,
          strict: true,
          schema,
        },
      },
    })

    const content = completion.choices[0]?.message.content
    if (!content) {
      throw new Error('The language model returned an empty response.')
    }

    return JSON.parse(content) as unknown
  }
}
