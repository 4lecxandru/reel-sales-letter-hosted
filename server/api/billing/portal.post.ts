import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../db'
import { subscriptions } from '../../db/schema'
import { getStripe } from '../../utils/stripe'
import { requireStoreOwner } from '../../utils/tenant'
import { readJson } from '../../utils/validation'

const schema = z.object({}).strict()
export default defineEventHandler(async (event) => {
  const { store } = await requireStoreOwner(event)
  await readJson(event, schema)
  const [subscription] = await getDb().select().from(subscriptions).where(eq(subscriptions.storeId, store.id)).limit(1)
  if (!subscription?.stripeCustomerId) throw createError({ statusCode: 409, statusMessage: 'Nu există un abonament plătit pentru acest magazin' })
  const config = useRuntimeConfig()
  const portal = await getStripe().billingPortal.sessions.create({ customer: subscription.stripeCustomerId, return_url: `${config.appBaseUrl}/dashboard/billing` })
  return { url: portal.url }
})
