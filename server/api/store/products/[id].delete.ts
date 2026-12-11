import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { products } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const [updated] = await getDb().update(products).set({ status: 'archived', updatedAt: new Date() })
    .where(and(eq(products.id, id), eq(products.storeId, store.id))).returning({ id: products.id })
  if (!updated) throw createError({ statusCode: 404, statusMessage: 'Produs inexistent' })
  return { ok: true }
})
