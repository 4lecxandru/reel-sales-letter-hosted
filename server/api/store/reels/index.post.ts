import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { products, reelProducts, reels } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).default(''),
  ctaLabel: z.string().trim().min(2).max(48).default('Cumpără acum'),
  productId: z.string().uuid().nullable().default(null),
}).strict()

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const input = await readJson(event, schema)
  if (input.productId) {
    const [product] = await getDb().select({ id: products.id }).from(products)
      .where(and(eq(products.id, input.productId), eq(products.storeId, store.id), eq(products.status, 'active'))).limit(1)
    if (!product) throw createError({ statusCode: 404, statusMessage: 'Produs inexistent' })
  }
  const [reel] = await getDb().insert(reels).values({ storeId: store.id, title: input.title, description: input.description, ctaLabel: input.ctaLabel }).returning()
  if (!reel) throw createError({ statusCode: 500, statusMessage: 'Nu am putut crea reel-ul' })
  if (input.productId) await getDb().insert(reelProducts).values({ storeId: store.id, reelId: reel.id, productId: input.productId, isPrimary: true })
  setResponseStatus(event, 201)
  return { reel }
})
