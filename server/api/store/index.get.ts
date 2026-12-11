import { and, count, eq, gte, sql, sum } from 'drizzle-orm'
import { getDb } from '../../db'
import { orders, products, reelEvents, reels, saasPlans, subscriptions, storefrontSettings } from '../../db/schema'
import { requireStore } from '../../utils/tenant'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const db = getDb()
  const [settings] = await db.select().from(storefrontSettings).where(eq(storefrontSettings.storeId, store.id)).limit(1)
  const [plan] = await db.select({ plan: saasPlans, status: subscriptions.status, currentPeriodEnd: subscriptions.currentPeriodEnd, cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd })
    .from(subscriptions).innerJoin(saasPlans, eq(saasPlans.id, subscriptions.planId)).where(eq(subscriptions.storeId, store.id)).limit(1)
  const [productCount] = await db.select({ total: count() }).from(products).where(and(eq(products.storeId, store.id), eq(products.status, 'active')))
  const [reelCount] = await db.select({ total: count() }).from(reels).where(and(eq(reels.storeId, store.id), eq(reels.status, 'published')))
  const [orderStats] = await db.select({
    totalOrders: count(),
    paidRevenue: sum(sql`CASE WHEN ${orders.status} IN ('paid','processing','shipped','complete') THEN ${orders.total} ELSE 0 END`),
  }).from(orders).where(eq(orders.storeId, store.id))
  const [views] = await db.select({ total: count() }).from(reelEvents).where(and(eq(reelEvents.storeId, store.id), eq(reelEvents.type, 'view'), gte(reelEvents.createdAt, sql`now() - interval '30 days'`)))
  const [clicks] = await db.select({ total: count() }).from(reelEvents).where(and(eq(reelEvents.storeId, store.id), eq(reelEvents.type, 'click'), gte(reelEvents.createdAt, sql`now() - interval '30 days'`)))
  return {
    store: { id: store.id, name: store.name, slug: store.slug, country: store.country, currency: store.currency, description: store.description },
    settings,
    subscription: plan ? { name: plan.plan.name, status: plan.status, monthlyPrice: plan.plan.monthlyPrice, currency: plan.plan.currency, currentPeriodEnd: plan.currentPeriodEnd, cancelAtPeriodEnd: plan.cancelAtPeriodEnd } : null,
    metrics: { views30d: views?.total ?? 0, clicks30d: clicks?.total ?? 0, activeProducts: productCount?.total ?? 0, publishedReels: reelCount?.total ?? 0, orders: orderStats?.totalOrders ?? 0, revenueBani: Number(orderStats?.paidRevenue ?? 0) },
  }
})
