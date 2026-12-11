import { asc } from 'drizzle-orm'
import { getDb } from '../../../db'
import { saasPlans } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  await requirePlatformAdmin(event, 'admin.plans.list')
  const plans = await getDb().select().from(saasPlans).orderBy(asc(saasPlans.monthlyPrice))
  return { plans: plans.map(({ stripePriceId, ...plan }) => ({ ...plan, stripePriceId })) }
})
