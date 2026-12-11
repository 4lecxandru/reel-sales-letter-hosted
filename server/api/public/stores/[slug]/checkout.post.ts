import { z } from 'zod'
import { and, eq, gt, sql } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { cartItems, carts, orderItems, orders, paymentAccounts, products, stores, storefrontSettings } from '../../../../db/schema'
import { findCart } from '../../../../utils/cart'
import { getStripe } from '../../../../utils/stripe'
import { readJson } from '../../../../utils/validation'

const schema = z.object({
  buyerEmail: z.string().trim().email().max(320),
  buyerName: z.string().trim().min(2).max(160),
  deliveryMethod: z.enum(['shipping', 'pickup']),
  address: z.object({ line1: z.string().trim().min(2).max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().min(2).max(120), postalCode: z.string().trim().min(3).max(20), country: z.literal('RO') }).strict().nullable(),
}).strict()

export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/) }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  const db = getDb()
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store || store.suspendedAt) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const [settings] = await db.select().from(storefrontSettings).where(eq(storefrontSettings.storeId, store.id)).limit(1)
  const delivery = settings?.shippingMode ?? 'fixed'
  if ((delivery === 'fixed' && input.deliveryMethod !== 'shipping') || (delivery === 'pickup' && input.deliveryMethod !== 'pickup') || (delivery === 'both' && !['shipping', 'pickup'].includes(input.deliveryMethod))) {
    throw createError({ statusCode: 400, statusMessage: 'Metoda de livrare nu este disponibilă' })
  }
  if ((input.deliveryMethod === 'shipping') !== Boolean(input.address)) throw createError({ statusCode: 400, statusMessage: 'Completează datele de livrare' })
  const [account] = await db.select().from(paymentAccounts).where(eq(paymentAccounts.storeId, store.id)).limit(1)
  if (!account?.chargesEnabled || !account.payoutsEnabled) throw createError({ statusCode: 503, statusMessage: 'Magazinul nu a activat încă plățile online' })
  const stripe = getStripe()
  const cart = await findCart(event, store.id)
  if (!cart) throw createError({ statusCode: 409, statusMessage: 'Coșul este gol sau a expirat' })

  const order = await db.transaction(async (tx) => {
    const [lockedCart] = await tx.select().from(carts).where(and(eq(carts.id, cart.id), eq(carts.storeId, store.id), gt(carts.expiresAt, new Date()))).for('update').limit(1)
    if (!lockedCart) throw createError({ statusCode: 409, statusMessage: 'Coșul a expirat' })
    const [pending] = await tx.select().from(orders).where(and(eq(orders.cartId, cart.id), eq(orders.status, 'pending_payment'))).limit(1)
    if (pending) {
      if (pending.stripeCheckoutSessionId) return pending
      throw createError({ statusCode: 409, statusMessage: 'Checkout-ul este deja în curs de procesare' })
    }
    const items = await tx.select({ item: cartItems, product: products })
      .from(cartItems).innerJoin(products, and(eq(products.id, cartItems.productId), eq(products.storeId, cartItems.storeId)))
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.storeId, store.id), eq(products.status, 'active')))
      .for('update')
    if (!items.length) throw createError({ statusCode: 409, statusMessage: 'Coșul este gol' })
    let subtotal = 0
    for (const { item, product } of items) {
      const [reserved] = await tx.update(products).set({ stock: sql`${products.stock} - ${item.quantity}`, updatedAt: new Date() })
        .where(and(eq(products.id, product.id), eq(products.storeId, store.id), eq(products.status, 'active'), gt(products.stock, item.quantity - 1)))
        .returning({ id: products.id })
      if (!reserved) throw createError({ statusCode: 409, statusMessage: `Stoc insuficient pentru ${product.title}` })
      subtotal += product.price * item.quantity
    }
    const shippingFee = input.deliveryMethod === 'pickup' ? 0 : (settings?.shippingFee ?? 0)
    const [created] = await tx.insert(orders).values({
      storeId: store.id, cartId: cart.id, buyerEmail: input.buyerEmail, buyerName: input.buyerName,
      shippingAddress: input.address, deliveryMethod: input.deliveryMethod === 'pickup' ? 'pickup' : 'fixed',
      subtotal, shippingFee, total: subtotal + shippingFee, currency: store.currency, status: 'pending_payment',
    }).returning()
    if (!created) throw createError({ statusCode: 500, statusMessage: 'Nu am putut crea comanda' })
    await tx.insert(orderItems).values(items.map(({ item, product }) => ({
      orderId: created.id, storeId: store.id, productId: product.id, productTitle: product.title, unitPrice: product.price, quantity: item.quantity,
    })))
    return created
  })
  if (!order) throw createError({ statusCode: 500, statusMessage: 'Comanda nu a putut fi pregătită' })

  if (order.stripeCheckoutSessionId) {
    const existing = await stripe.checkout.sessions.retrieve(order.stripeCheckoutSessionId, { stripeAccount: account.stripeAccountId })
    if (existing.status === 'open' && existing.url) return { url: existing.url, orderId: order.id }
    throw createError({ statusCode: 409, statusMessage: 'Checkout-ul existent se închide. Reîncarcă coșul în câteva momente.' })
  }
  const lineItems = await db.select({ item: orderItems }).from(orderItems).where(eq(orderItems.orderId, order.id))
  const config = useRuntimeConfig()
  let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>> | undefined
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: input.buyerEmail,
      client_reference_id: order.id,
      line_items: [
        ...lineItems.map(({ item }) => ({ price_data: { currency: store.currency.toLowerCase(), unit_amount: item.unitPrice, product_data: { name: item.productTitle } }, quantity: item.quantity })),
        ...(order.shippingFee > 0 ? [{ price_data: { currency: store.currency.toLowerCase(), unit_amount: order.shippingFee, product_data: { name: 'Livrare' } }, quantity: 1 }] : []),
      ],
      success_url: `${config.appBaseUrl}/${store.slug}?payment=success`,
      cancel_url: `${config.appBaseUrl}/${store.slug}/cart?payment=cancelled`,
      metadata: { kind: 'store_order', orderId: order.id, storeId: store.id },
      payment_intent_data: { metadata: { kind: 'store_order', orderId: order.id, storeId: store.id } },
    }, { stripeAccount: account.stripeAccountId, idempotencyKey: `store-order-${order.id}` })
    if (!session.url) throw new Error('Stripe Checkout did not return a URL')
    await db.update(orders).set({ stripeCheckoutSessionId: session.id, updatedAt: new Date() }).where(eq(orders.id, order.id))
    return { url: session.url, orderId: order.id }
  } catch (error) {
    let safeToRelease = !session?.id
    if (session?.id) {
      try {
        await stripe.checkout.sessions.expire(session.id, {}, { stripeAccount: account.stripeAccountId })
        safeToRelease = true
      } catch { /* Keep stock reserved if Stripe cannot confirm the session has expired. */ }
    }
    if (safeToRelease) await db.transaction(async (tx) => {
      const [pending] = await tx.select().from(orders).where(and(eq(orders.id, order.id), eq(orders.status, 'pending_payment'))).for('update').limit(1)
      if (!pending) return
      const reservedItems = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id))
      for (const item of reservedItems) await tx.update(products).set({ stock: sql`${products.stock} + ${item.quantity}`, updatedAt: new Date() }).where(and(eq(products.id, item.productId), eq(products.storeId, store.id)))
      await tx.update(orders).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(orders.id, order.id))
    })
    throw error
  }
})
