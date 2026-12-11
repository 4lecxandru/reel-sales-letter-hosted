import { count, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db'
import { orders, paymentAccounts, stores, subscriptions, users } from '../../db/schema'
import { requirePlatformAdmin } from '../../utils/tenant'

export default defineEventHandler(async (event) => {
  await requirePlatformAdmin(event, 'admin.overview.view')
  const db = getDb()
  const [userCount] = await db.select({ total: count() }).from(users)
  const [storeCount] = await db.select({ total: count() }).from(stores)
  const [subscriptionCount] = await db.select({ total: count() }).from(subscriptions).where(eq(subscriptions.status, 'active'))
  const [orderCount] = await db.select({ total: count() }).from(orders)
  const [paymentCount] = await db.select({ total: count() }).from(paymentAccounts).where(eq(paymentAccounts.chargesEnabled, true))
  const [revenue] = await db.select({ total: sql<number>`coalesce(sum(${orders.total}), 0)` }).from(orders).where(sql`${orders.status} IN ('paid','processing','shipped','complete')`)
  return { users: userCount?.total ?? 0, stores: storeCount?.total ?? 0, activeSubscriptions: subscriptionCount?.total ?? 0, orders: orderCount?.total ?? 0, connectedStores: paymentCount?.total ?? 0, paidOrderVolumeBani: Number(revenue?.total ?? 0) }
})
