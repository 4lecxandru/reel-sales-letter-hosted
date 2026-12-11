import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { saasPlans, subscriptions } from '../../db/schema'
import { getStripe } from '../../utils/stripe'
import { requireStoreOwner } from '../../utils/tenant'
import { readJson } from '../../utils/validation'

const schema = z.object({ planSlug: z.string().min(1).max(40) }).strict()
export default defineEventHandler(async (event) => {
  const { user, store } = await requireStoreOwner(event)
  const { planSlug } = await readJson(event, schema)
  const db = getDb()
  const [plan] = await db.select().from(saasPlans).where(and(eq(saasPlans.slug, planSlug), eq(saasPlans.isPublic, true))).limit(1)
  if (!plan || plan.slug === 'free' || !plan.stripePriceId) throw createError({ statusCode: 400, statusMessage: 'Planul ales nu are un preț Stripe activ' })
  const stripePriceId = plan.stripePriceId
  const stripe = getStripe()
  const config = useRuntimeConfig()
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(subscriptions).where(eq(subscriptions.storeId, store.id)).for('update').limit(1)
    if (!current) throw createError({ statusCode: 409, statusMessage: 'Abonamentul magazinului lipsește' })
    if (current.stripeSubscriptionId && current.status !== 'canceled') {
      throw createError({ statusCode: 409, statusMessage: 'Există deja un abonament Stripe. Folosește portalul de facturare.' })
    }
    if (current.checkoutSessionId) {
      const previous = await stripe.checkout.sessions.retrieve(current.checkoutSessionId)
      if (previous.status === 'open' && previous.url && previous.metadata?.planId === plan.id) return { url: previous.url }
      if (previous.status === 'open') throw createError({ statusCode: 409, statusMessage: 'Finalizează sau anulează sesiunea Stripe deja deschisă.' })
      if (previous.status === 'complete') throw createError({ statusCode: 409, statusMessage: 'Plata este în curs de confirmare. Reîncarcă pagina în câteva momente.' })
      const refreshedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1))
      await tx.update(subscriptions).set({ checkoutSessionId: null, updatedAt: refreshedAt }).where(eq(subscriptions.id, current.id))
      current.updatedAt = refreshedAt
    }
    const customer = current.stripeCustomerId
      ? current.stripeCustomerId
      : (await stripe.customers.create({ email: user.email, name: store.name, metadata: { storeId: store.id, ownerUserId: user.id } }, { idempotencyKey: `saas-customer-${store.id}` })).id
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription', customer, line_items: [{ price: stripePriceId, quantity: 1 }],
      success_url: `${config.appBaseUrl}/dashboard/billing?checkout=success`,
      cancel_url: `${config.appBaseUrl}/dashboard/billing?checkout=cancelled`,
      client_reference_id: store.id,
      metadata: { kind: 'saas_subscription', storeId: store.id, planId: plan.id, userId: user.id },
      subscription_data: { metadata: { kind: 'saas_subscription', storeId: store.id, planId: plan.id, userId: user.id } },
    }, { idempotencyKey: `saas-checkout-${store.id}-${plan.id}-${current.updatedAt.getTime()}` })
    if (!session.url) throw createError({ statusCode: 502, statusMessage: 'Stripe nu a returnat adresa de checkout' })
    await tx.update(subscriptions).set({ stripeCustomerId: customer, checkoutSessionId: session.id, updatedAt: new Date() }).where(eq(subscriptions.id, current.id))
    return { url: session.url }
  })
})
