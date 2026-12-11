import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { orderItems, orders } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const db = getDb()
  const [order] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.storeId, store.id))).limit(1)
  if (!order) throw createError({ statusCode: 404, statusMessage: 'Comandă inexistentă' })
  const items = await db.select().from(orderItems).where(and(eq(orderItems.orderId, id), eq(orderItems.storeId, store.id)))
  return { order, items }
})
