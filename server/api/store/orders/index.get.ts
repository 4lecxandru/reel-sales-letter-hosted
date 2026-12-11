import { desc, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { orders } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const rows = await getDb().select().from(orders).where(eq(orders.storeId, store.id)).orderBy(desc(orders.createdAt)).limit(200)
  return { orders: rows }
})
