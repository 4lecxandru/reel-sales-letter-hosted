import type { ZodType } from 'zod'
import type { H3Event } from 'h3'

export async function readJson<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const raw = await readBody<unknown>(event)
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: 'Date invalide', data: result.error.flatten() })
  }
  return result.data
}
