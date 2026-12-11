import { asc, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { productMedia, products } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'
import { signRead } from '../../../utils/storage'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const db = getDb()
  const rows = await db.select().from(products).where(eq(products.storeId, store.id)).orderBy(asc(products.createdAt))
  const data = await Promise.all(rows.map(async (product) => {
    const media = await db.select().from(productMedia).where(eq(productMedia.productId, product.id)).orderBy(asc(productMedia.sortOrder))
    return { ...product, media: await Promise.all(media.map(async (item) => ({ id: item.id, url: await signRead(item.objectKey), contentType: item.contentType }))) }
  }))
  return { products: data }
})
