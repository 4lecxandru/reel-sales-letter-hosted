import { and, count, eq } from 'drizzle-orm'
import { getDb } from '../db'
import { products, reels, saasPlans, subscriptions } from '../db/schema'

export async function assertPlanCapacity(storeId: string, type: 'product' | 'reel') {
  const db = getDb()
  const [row] = await db.select({ plan: saasPlans, subscriptionStatus: subscriptions.status })
    .from(subscriptions).innerJoin(saasPlans, eq(saasPlans.id, subscriptions.planId))
    .where(eq(subscriptions.storeId, storeId)).limit(1)
  if (!row) throw createError({ statusCode: 503, statusMessage: 'Planul magazinului nu este configurat' })
  const paidIsActive = ['active', 'trialing'].includes(row.subscriptionStatus)
  const limit = type === 'product' ? row.plan.maxProducts : row.plan.maxReels
  if (!paidIsActive && row.plan.slug !== 'free') {
    const [free] = await db.select().from(saasPlans).where(eq(saasPlans.slug, 'free')).limit(1)
    if (!free) throw createError({ statusCode: 503, statusMessage: 'Planul gratuit nu este configurat' })
    const freeLimit = type === 'product' ? free.maxProducts : free.maxReels
    const [usage] = await (type === 'product'
      ? db.select({ total: count() }).from(products).where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
      : db.select({ total: count() }).from(reels).where(and(eq(reels.storeId, storeId), eq(reels.status, 'published'))))
    if ((usage?.total ?? 0) >= freeLimit) throw createError({ statusCode: 402, statusMessage: `Limita planului gratuit pentru ${type === 'product' ? 'produse' : 'reels'} a fost atinsă` })
    return
  }
  const [usage] = await (type === 'product'
    ? db.select({ total: count() }).from(products).where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
    : db.select({ total: count() }).from(reels).where(and(eq(reels.storeId, storeId), eq(reels.status, 'published'))))
  if ((usage?.total ?? 0) >= limit) throw createError({ statusCode: 402, statusMessage: 'Limita planului a fost atinsă' })
}
