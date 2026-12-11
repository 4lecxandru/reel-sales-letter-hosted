import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { orders } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({ status: z.enum(['processing', 'shipped', 'complete']) }).strict()
const allowed: Record<string, string[]> = {
  paid: ['processing'], processing: ['shipped', 'complete'], shipped: ['complete'],
}
export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const { status } = await readJson(event, schema)
  const db = getDb()
  const [current] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.storeId, store.id))).limit(1)
  if (!current) throw createError({ statusCode: 404, statusMessage: 'Comandă inexistentă' })
  if (!allowed[current.status]?.includes(status)) throw createError({ statusCode: 409, statusMessage: 'Schimbare de stare invalidă' })
  await db.update(orders).set({ status, updatedAt: new Date() }).where(and(eq(orders.id, id), eq(orders.storeId, store.id)))
  return { ok: true }
})
