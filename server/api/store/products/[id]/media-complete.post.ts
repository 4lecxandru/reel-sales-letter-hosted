import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { productMedia, products } from '../../../../db/schema'
import { inspectObject, sniffObjectType } from '../../../../utils/storage'
import { requireStore } from '../../../../utils/tenant'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ objectKey: z.string().min(20).max(500) }).strict()
const imageTypes = ['image/jpeg', 'image/png', 'image/webp']

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const { objectKey } = await readJson(event, schema)
  const prefix = `stores/${store.id}/products/${id}/`
  if (!objectKey.startsWith(prefix) || objectKey.includes('..')) throw createError({ statusCode: 400, statusMessage: 'Cheie invalidă' })
  const [product] = await getDb().select({ id: products.id }).from(products).where(and(eq(products.id, id), eq(products.storeId, store.id))).limit(1)
  if (!product) throw createError({ statusCode: 404, statusMessage: 'Produs inexistent' })
  const head = await inspectObject(objectKey)
  const detectedType = await sniffObjectType(objectKey)
  if (!head.ContentLength || head.ContentLength > 5 * 1024 * 1024 || !imageTypes.includes(head.ContentType ?? '') || head.ContentType !== detectedType) {
    throw createError({ statusCode: 400, statusMessage: 'Fișierul încărcat nu este o imagine acceptată' })
  }
  const [media] = await getDb().insert(productMedia).values({ storeId: store.id, productId: id, objectKey, contentType: head.ContentType! }).returning({ id: productMedia.id })
  if (!media) throw createError({ statusCode: 500, statusMessage: 'Nu am putut salva fișierul' })
  setResponseStatus(event, 201)
  return { mediaId: media.id }
})
