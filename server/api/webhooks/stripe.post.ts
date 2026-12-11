import Stripe from 'stripe'
import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '../../db'
import {
  cartItems, notificationJobs, orderItems, orders, paymentAccounts, paymentRecords,
  products, saasPlans, stores, subscriptions, webhookEvents,
} from '../../db/schema'
import { sendTransactionalEmail } from '../../utils/email'
import { getStripe } from '../../utils/stripe'

const htmlEscape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

async function deliverOrderReceipts() {
  const db = getDb()
  const pending = await db.select({ job: notificationJobs, order: orders, store: stores })
    .from(notificationJobs).innerJoin(orders, eq(orders.id, notificationJobs.orderId))
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(and(eq(notificationJobs.kind, 'buyer_receipt'), eq(notificationJobs.status, 'pending'), eq(orders.status, 'paid'))).limit(25)
  for (const { job, order, store } of pending) {
    try {
      const lineItems = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
      const list = lineItems.map((item) => `<li>${htmlEscape(item.productTitle)} × ${item.quantity} — ${(item.unitPrice * item.quantity / 100).toFixed(2)} ${htmlEscape(order.currency)}</li>`).join('')
      const address = order.shippingAddress
        ? `<p>Livrare la: ${htmlEscape(order.shippingAddress.line1)}, ${htmlEscape(order.shippingAddress.city)}, ${htmlEscape(order.shippingAddress.postalCode)}</p>`
        : '<p>Ridicare din magazin</p>'
      await sendTransactionalEmail(order.buyerEmail, `Comanda ta la ${store.name} a fost confirmată`, `<main><h1>Plata a fost confirmată</h1><p>Comanda pentru ${htmlEscape(store.name)} este înregistrată.</p><ul>${list}</ul>${address}<p>Total: ${(order.total / 100).toFixed(2)} ${htmlEscape(order.currency)}</p></main>`)
      await db.update(notificationJobs).set({ status: 'sent', attempts: sql`${notificationJobs.attempts} + 1`, sentAt: new Date() }).where(eq(notificationJobs.id, job.id))
    } catch (error) {
      await db.update(notificationJobs).set({ attempts: sql`${notificationJobs.attempts} + 1` }).where(eq(notificationJobs.id, job.id))
      throw error
    }
  }
}

async function updateSaasSubscription(tx: any, event: Stripe.Event) {
  const sub = event.data.object as Stripe.Subscription
  const metadataStoreId = sub.metadata.storeId
  const [existing] = await tx.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, sub.id)).limit(1)
  const storeId = existing?.storeId ?? metadataStoreId
  if (!storeId) return
  if (existing && sub.customer && existing.stripeCustomerId && String(sub.customer) !== existing.stripeCustomerId) return
  const priceId = sub.items.data[0]?.price.id
  const [plan] = priceId ? await tx.select().from(saasPlans).where(eq(saasPlans.stripePriceId, priceId)).limit(1) : []
  const [free] = await tx.select().from(saasPlans).where(eq(saasPlans.slug, 'free')).limit(1)
  const status = sub.status === 'active' ? 'active'
    : sub.status === 'trialing' ? 'trialing'
      : sub.status === 'past_due' ? 'past_due'
        : sub.status === 'canceled' ? 'canceled'
          : sub.status === 'unpaid' || sub.status === 'incomplete_expired' ? 'unpaid' : 'incomplete'
  const planId = status === 'canceled' || status === 'unpaid' ? free?.id : plan?.id
  if (!planId) return
  await tx.update(subscriptions).set({
    planId,
    stripeCustomerId: String(sub.customer),
    stripeSubscriptionId: sub.id,
    status,
    currentPeriodEnd: sub.items.data[0]?.current_period_end ? new Date(sub.items.data[0].current_period_end * 1000) : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    updatedAt: new Date(),
  }).where(eq(subscriptions.storeId, storeId))
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  if (!config.stripeWebhookSecret) throw createError({ statusCode: 503, statusMessage: 'Stripe webhook nu este configurat' })
  const signature = getHeader(event, 'stripe-signature')
  if (!signature) throw createError({ statusCode: 400, statusMessage: 'Lipsește semnătura Stripe' })
  const rawBody = await readRawBody(event, false)
  if (!rawBody) throw createError({ statusCode: 400, statusMessage: 'Body webhook gol' })
  let stripeEvent: Stripe.Event
  try { stripeEvent = getStripe().webhooks.constructEvent(rawBody, signature, config.stripeWebhookSecret) }
  catch { throw createError({ statusCode: 400, statusMessage: 'Semnătură Stripe invalidă' }) }
  const db = getDb()
  const connectedAccountId = stripeEvent.account ?? null
  const accepted = await db.transaction(async (tx) => {
    const [inserted] = await tx.insert(webhookEvents).values({ processor: 'stripe', eventId: stripeEvent.id, eventType: stripeEvent.type }).onConflictDoNothing().returning({ eventId: webhookEvents.eventId })
    if (!inserted) return false

    if (stripeEvent.type === 'account.updated') {
      const account = stripeEvent.data.object as Stripe.Account
      await tx.update(paymentAccounts).set({
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        requirementsDue: account.requirements?.currently_due ?? [],
        updatedAt: new Date(),
      }).where(eq(paymentAccounts.stripeAccountId, account.id))
    }

    if (stripeEvent.type === 'checkout.session.completed') {
      const session = stripeEvent.data.object as Stripe.Checkout.Session
      const storeId = session.metadata?.storeId
      const orderId = session.metadata?.orderId
      if (session.mode === 'payment' && session.payment_status === 'paid' && session.metadata?.kind === 'store_order' && connectedAccountId && storeId && orderId) {
        const [account] = await tx.select().from(paymentAccounts).where(and(eq(paymentAccounts.stripeAccountId, connectedAccountId), eq(paymentAccounts.storeId, storeId))).limit(1)
        const [order] = await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.storeId, storeId))).for('update').limit(1)
        if (account && order && order.status === 'pending_payment' && (!order.stripeCheckoutSessionId || order.stripeCheckoutSessionId === session.id) && session.amount_total === order.total && session.currency?.toUpperCase() === order.currency) {
          const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
          if (!paymentIntentId) throw new Error('Stripe Checkout session has no PaymentIntent')
      await tx.insert(paymentRecords).values({ storeId: order.storeId, orderId: order.id, processor: 'stripe_connect', externalId: paymentIntentId, amount: order.total, currency: order.currency, status: 'succeeded' }).onConflictDoUpdate({ target: paymentRecords.externalId, set: { status: 'succeeded', failureReason: null, updatedAt: new Date() } })
          await tx.update(orders).set({ status: 'paid', stripeCheckoutSessionId: session.id, updatedAt: new Date() }).where(eq(orders.id, order.id))
          await tx.delete(cartItems).where(and(eq(cartItems.cartId, order.cartId), eq(cartItems.storeId, order.storeId)))
          await tx.insert(notificationJobs).values({ orderId: order.id, kind: 'buyer_receipt', status: 'pending' }).onConflictDoNothing()
        }
      }
      if (session.mode === 'subscription' && session.metadata?.kind === 'saas_subscription' && session.metadata.storeId) {
        await tx.update(subscriptions).set({ checkoutSessionId: null, updatedAt: new Date() }).where(and(eq(subscriptions.storeId, session.metadata.storeId), eq(subscriptions.checkoutSessionId, session.id)))
      }
    }

    if ((stripeEvent.type === 'checkout.session.expired' || stripeEvent.type === 'checkout.session.async_payment_failed') && connectedAccountId) {
      const session = stripeEvent.data.object as Stripe.Checkout.Session
      const orderId = session.metadata?.orderId
      const storeId = session.metadata?.storeId
      if (session.metadata?.kind === 'store_order' && orderId && storeId) {
        const [account] = await tx.select({ storeId: paymentAccounts.storeId }).from(paymentAccounts)
          .where(and(eq(paymentAccounts.stripeAccountId, connectedAccountId), eq(paymentAccounts.storeId, storeId))).limit(1)
        const [order] = account ? await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.storeId, storeId), eq(orders.status, 'pending_payment'))).for('update').limit(1) : []
        if (order) {
          const items = await tx.select().from(orderItems).where(and(eq(orderItems.orderId, order.id), eq(orderItems.storeId, storeId)))
          for (const item of items) await tx.update(products).set({ stock: sql`${products.stock} + ${item.quantity}`, updatedAt: new Date() }).where(and(eq(products.id, item.productId), eq(products.storeId, storeId)))
          await tx.update(orders).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(orders.id, order.id))
        }
      }
    }

    if (stripeEvent.type.startsWith('customer.subscription.')) await updateSaasSubscription(tx, stripeEvent)
    if (stripeEvent.type === 'checkout.session.expired') {
      const session = stripeEvent.data.object as Stripe.Checkout.Session
      if (session.mode === 'subscription' && session.metadata?.storeId) {
        await tx.update(subscriptions).set({ checkoutSessionId: null, updatedAt: new Date() }).where(and(eq(subscriptions.storeId, session.metadata.storeId), eq(subscriptions.checkoutSessionId, session.id)))
      }
    }
    if (stripeEvent.type === 'invoice.payment_failed') {
      const invoice = stripeEvent.data.object as Stripe.Invoice
      const subscriptionId = typeof invoice.parent?.subscription_details?.subscription === 'string' ? invoice.parent.subscription_details.subscription : invoice.parent?.subscription_details?.subscription?.id
      if (subscriptionId) {
        const [subscription] = await tx.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, subscriptionId)).limit(1)
        if (subscription && subscription.storeId && invoice.id && invoice.currency) {
          await tx.update(subscriptions).set({ status: 'past_due', updatedAt: new Date() }).where(eq(subscriptions.id, subscription.id))
          await tx.insert(paymentRecords).values({ storeId: subscription.storeId, processor: 'stripe_saas', externalId: invoice.id, amount: invoice.amount_due, currency: invoice.currency.toUpperCase(), status: 'failed', failureReason: 'Plata facturii de abonament a eșuat' }).onConflictDoUpdate({ target: paymentRecords.externalId, set: { status: 'failed', failureReason: 'Plata facturii de abonament a eșuat', updatedAt: new Date() } })
        }
      }
    }
    if (stripeEvent.type === 'invoice.paid') {
      const invoice = stripeEvent.data.object as Stripe.Invoice
      const subscriptionId = typeof invoice.parent?.subscription_details?.subscription === 'string' ? invoice.parent.subscription_details.subscription : invoice.parent?.subscription_details?.subscription?.id
      if (subscriptionId) {
        const [subscription] = await tx.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, subscriptionId)).limit(1)
        if (subscription && subscription.storeId && invoice.id && invoice.currency) await tx.insert(paymentRecords).values({ storeId: subscription.storeId, processor: 'stripe_saas', externalId: invoice.id, amount: invoice.amount_paid, currency: invoice.currency.toUpperCase(), status: 'succeeded' }).onConflictDoUpdate({ target: paymentRecords.externalId, set: { status: 'succeeded', failureReason: null, updatedAt: new Date() } })
      }
    }
    if (stripeEvent.type === 'charge.refunded' && connectedAccountId) {
      const charge = stripeEvent.data.object as Stripe.Charge
      const paymentIntentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id
      if (paymentIntentId) {
        const [account] = await tx.select().from(paymentAccounts).where(eq(paymentAccounts.stripeAccountId, connectedAccountId)).limit(1)
        const [payment] = account ? await tx.select().from(paymentRecords).where(and(eq(paymentRecords.externalId, paymentIntentId), eq(paymentRecords.storeId, account.storeId))).limit(1) : []
        if (payment?.orderId) {
          const fullyRefunded = charge.amount_refunded >= charge.amount
          const status = fullyRefunded ? 'refunded' : 'partially_refunded'
          await tx.update(paymentRecords).set({ status, updatedAt: new Date() }).where(eq(paymentRecords.id, payment.id))
          await tx.update(orders).set({ status, updatedAt: new Date() }).where(and(eq(orders.id, payment.orderId), eq(orders.storeId, account!.storeId)))
        }
      }
    }
    if (stripeEvent.type === 'payment_intent.payment_failed' && connectedAccountId) {
      const intent = stripeEvent.data.object as Stripe.PaymentIntent
      const [account] = await tx.select().from(paymentAccounts).where(eq(paymentAccounts.stripeAccountId, connectedAccountId)).limit(1)
      const orderId = intent.metadata.orderId
      const [order] = account && orderId ? await tx.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.storeId, account.storeId))).limit(1) : []
      if (account && order) {
        await tx.insert(paymentRecords).values({ storeId: order.storeId, orderId: order.id, processor: 'stripe_connect', externalId: intent.id, amount: intent.amount, currency: intent.currency.toUpperCase(), status: 'failed', failureReason: intent.last_payment_error?.message ?? intent.last_payment_error?.code ?? 'Plata a fost refuzată' })
          .onConflictDoUpdate({ target: paymentRecords.externalId, set: { status: 'failed', failureReason: intent.last_payment_error?.message ?? intent.last_payment_error?.code ?? 'Plata a fost refuzată', updatedAt: new Date() } })
      }
    }
    return true
  })
  if (accepted || stripeEvent.type === 'checkout.session.completed') await deliverOrderReceipts()
  return { received: true, duplicate: !accepted }
})
