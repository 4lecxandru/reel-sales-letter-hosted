import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { products } from '../../../../db/schema'
import { signUpload } from '../../../../utils/storage'
import { requireStore } from '../../../../utils/tenant'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']), size: z.number().int().min(1).max(5 * 1024 * 1024) }).strict()

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  const [product] = await getDb().select({ id: products.id }).from(products)
    .where(and(eq(products.id, id), eq(products.storeId, store.id))).limit(1)
  if (!product) throw createError({ statusCode: 404, statusMessage: 'Produs inexistent' })
  const key = `stores/${store.id}/products/${id}/${randomUUID()}`
  const signed = await signUpload(key, input.contentType, input.size)
  return { ...signed, objectKey: key, expiresIn: 300, maxBytes: input.size }
})
