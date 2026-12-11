import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { products } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  price: z.number().int().min(1).max(100_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  status: z.enum(['active', 'archived']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0)

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  const [updated] = await getDb().update(products).set({ ...input, updatedAt: new Date() })
    .where(and(eq(products.id, id), eq(products.storeId, store.id))).returning({ id: products.id })
  if (!updated) throw createError({ statusCode: 404, statusMessage: 'Produs inexistent' })
  return { ok: true }
})
