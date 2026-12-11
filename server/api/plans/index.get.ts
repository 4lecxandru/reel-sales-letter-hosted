import { eq, asc } from 'drizzle-orm'
import { getDb } from '../../db'
import { saasPlans } from '../../db/schema'

export default defineEventHandler(async () => {
  const rows = await getDb().select({ slug: saasPlans.slug, name: saasPlans.name, description: saasPlans.description, monthlyPrice: saasPlans.monthlyPrice, currency: saasPlans.currency, maxProducts: saasPlans.maxProducts, maxReels: saasPlans.maxReels, stripePriceId: saasPlans.stripePriceId })
    .from(saasPlans).where(eq(saasPlans.isPublic, true)).orderBy(asc(saasPlans.monthlyPrice))
  return { plans: rows.map(({ stripePriceId, ...plan }) => ({ ...plan, checkoutAvailable: Boolean(stripePriceId) })) }
})
