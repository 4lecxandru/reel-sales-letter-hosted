import { and, asc, eq, ilike } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../../db'
import { productMedia, products, stores } from '../../../../db/schema'
import { signRead } from '../../../../utils/storage'

export default defineEventHandler(async (event) => {
  const params = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/) }).parse(getRouterParams(event))
  const query = getQuery(event)
  const search = z.string().trim().max(80).optional().parse(query.q)
  const db = getDb()
  const [store] = await db.select({ id: stores.id, slug: stores.slug, name: stores.name, currency: stores.currency, suspendedAt: stores.suspendedAt }).from(stores).where(eq(stores.slug, params.slug)).limit(1)
  if (!store || store.suspendedAt) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const filters = [eq(products.storeId, store.id), eq(products.status, 'active')]
  if (search) filters.push(ilike(products.title, `%${search}%`))
  const rows = await db.select().from(products).where(and(...filters)).orderBy(asc(products.createdAt)).limit(100)
  return { store: { slug: store.slug, name: store.name, currency: store.currency }, products: await Promise.all(rows.map(async (product) => {
    const [image] = await db.select({ objectKey: productMedia.objectKey }).from(productMedia).where(eq(productMedia.productId, product.id)).orderBy(asc(productMedia.sortOrder)).limit(1)
    return { id: product.id, title: product.title, description: product.description, price: product.price, stock: product.stock, imageUrl: image ? await signRead(image.objectKey) : null }
  })) }
})
