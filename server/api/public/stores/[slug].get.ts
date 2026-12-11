import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { paymentAccounts, productMedia, products, reelProducts, reels, stores, storefrontSettings } from '../../../db/schema'
import { signRead } from '../../../utils/storage'

export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/) }).parse(getRouterParams(event))
  const db = getDb()
  const [store] = await db.select({ id: stores.id, name: stores.name, slug: stores.slug, description: stores.description, logoKey: stores.logoKey, currency: stores.currency, suspendedAt: stores.suspendedAt })
    .from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  if (store.suspendedAt) return { store: { name: store.name, slug: store.slug }, closed: true, products: [], reels: [] }
  const [settings] = await db.select().from(storefrontSettings).where(eq(storefrontSettings.storeId, store.id)).limit(1)
  const account = await db.select({ chargesEnabled: paymentAccounts.chargesEnabled, payoutsEnabled: paymentAccounts.payoutsEnabled })
    .from(paymentAccounts).where(eq(paymentAccounts.storeId, store.id)).limit(1)
  const productRows = await db.select().from(products).where(and(eq(products.storeId, store.id), eq(products.status, 'active'))).orderBy(asc(products.createdAt)).limit(100)
  const publicProducts = await Promise.all(productRows.map(async (product) => {
    const media = await db.select({ objectKey: productMedia.objectKey }).from(productMedia).where(eq(productMedia.productId, product.id)).orderBy(asc(productMedia.sortOrder))
    return { id: product.id, title: product.title, description: product.description, price: product.price, stock: product.stock, imageUrl: media[0] ? await signRead(media[0].objectKey) : null }
  }))
  const reelRows = await db.select({ reel: reels, productId: reelProducts.productId })
    .from(reels).innerJoin(reelProducts, and(eq(reelProducts.reelId, reels.id), eq(reelProducts.storeId, reels.storeId), eq(reelProducts.isPrimary, true)))
    .where(and(eq(reels.storeId, store.id), eq(reels.status, 'published')))
  const productMap = new Map(publicProducts.map((item) => [item.id, item]))
  const publicReels = await Promise.all(reelRows.map(async ({ reel, productId }) => ({
    id: reel.id, title: reel.title, description: reel.description, ctaLabel: reel.ctaLabel,
    videoUrl: reel.videoKey ? await signRead(reel.videoKey) : null,
    posterUrl: reel.posterKey ? await signRead(reel.posterKey) : null,
    product: productMap.get(productId) ?? null,
  })))
  return {
    store: { name: store.name, slug: store.slug, description: store.description, logoUrl: store.logoKey ? await signRead(store.logoKey) : null, currency: store.currency },
    settings: settings ? { shippingMode: settings.shippingMode, shippingFee: settings.shippingFee, accentColor: settings.accentColor } : null,
    checkoutAvailable: Boolean(account[0]?.chargesEnabled && account[0]?.payoutsEnabled),
    closed: false,
    products: publicProducts,
    reels: publicReels,
  }
})
