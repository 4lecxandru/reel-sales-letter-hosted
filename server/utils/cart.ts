import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import { getDb } from '../db'
import { carts, cartItems, products, stores, storefrontSettings } from '../db/schema'
import type { H3Event } from 'h3'

export const cartCookie = 'rsl_cart'
const cookieHash = (token: string) => createHash('sha256').update(token).digest('hex')

export async function findCart(event: H3Event, storeId: string) {
  const token = getCookie(event, cartCookie)
  if (!token) return null
  const [cart] = await getDb().select().from(carts).where(and(eq(carts.tokenHash, cookieHash(token)), eq(carts.storeId, storeId), gt(carts.expiresAt, new Date()))).limit(1)
  return cart ?? null
}

export async function createCart(event: H3Event, storeId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  setCookie(event, cartCookie, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 30 * 24 * 60 * 60 })
  const [cart] = await getDb().insert(carts).values({ storeId, tokenHash: cookieHash(token), expiresAt }).returning()
  if (!cart) throw createError({ statusCode: 500, statusMessage: 'Nu am putut crea coșul' })
  return cart
}

export async function getCartSummary(event: H3Event, store: typeof stores.$inferSelect) {
  const cart = await findCart(event, store.id)
  if (!cart) return { items: [], subtotal: 0, shippingFee: 0, total: 0, currency: store.currency }
  const rows = await getDb().select({ item: cartItems, product: products })
    .from(cartItems).innerJoin(products, and(eq(products.id, cartItems.productId), eq(products.storeId, cartItems.storeId)))
    .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.storeId, store.id), eq(products.status, 'active')))
  const subtotal = rows.reduce((total, row) => total + row.product.price * row.item.quantity, 0)
  const [settings] = await getDb().select().from(storefrontSettings).where(eq(storefrontSettings.storeId, store.id)).limit(1)
  const shippingFee = settings?.shippingMode === 'pickup' ? 0 : (settings?.shippingFee ?? 0)
  return {
    cartId: cart.id,
    items: rows.map(({ item, product }) => ({ productId: product.id, title: product.title, price: product.price, stock: product.stock, quantity: item.quantity, mediaKey: undefined })),
    subtotal, shippingFee, total: subtotal + shippingFee, currency: store.currency,
  }
}
