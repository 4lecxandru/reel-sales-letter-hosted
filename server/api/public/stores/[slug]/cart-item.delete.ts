import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../../db'
import { cartItems, stores } from '../../../../db/schema'
import { findCart, getCartSummary } from '../../../../utils/cart'

export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string() }).parse(getRouterParams(event))
  const { productId } = z.object({ productId: z.string().uuid() }).parse(getQuery(event))
  const db = getDb()
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store || store.suspendedAt) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const cart = await findCart(event, store.id)
  if (!cart) return getCartSummary(event, store)
  await db.delete(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.storeId, store.id), eq(cartItems.productId, productId)))
  return getCartSummary(event, store)
})
