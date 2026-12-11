import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { cartItems, products, stores } from '../../../../db/schema'
import { createCart, findCart, getCartSummary } from '../../../../utils/cart'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(50) }).strict()
export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/) }).parse(getRouterParams(event))
  const { productId, quantity } = await readJson(event, schema)
  const db = getDb()
  const [store] = await db.select().from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store || store.suspendedAt) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const [product] = await db.select().from(products).where(and(eq(products.id, productId), eq(products.storeId, store.id), eq(products.status, 'active'))).limit(1)
  if (!product || product.stock < 1) throw createError({ statusCode: 409, statusMessage: 'Produs indisponibil' })
  const cart = await findCart(event, store.id) ?? await createCart(event, store.id)
  const [existing] = await db.select().from(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.productId, product.id))).limit(1)
  if ((existing?.quantity ?? 0) + quantity > Math.min(product.stock, 50)) throw createError({ statusCode: 409, statusMessage: 'Cantitatea depășește stocul disponibil' })
  await db.insert(cartItems).values({ cartId: cart.id, storeId: store.id, productId: product.id, quantity })
    .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.productId], set: { quantity: sql`${cartItems.quantity} + ${quantity}`, updatedAt: new Date() } })
  return getCartSummary(event, store)
})
