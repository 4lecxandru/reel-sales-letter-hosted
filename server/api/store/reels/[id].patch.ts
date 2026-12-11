import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { products, reelProducts, reels } from '../../../db/schema'
import { assertPlanCapacity } from '../../../utils/plan'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(4000).optional(),
  ctaLabel: z.string().trim().min(2).max(48).optional(),
  productId: z.string().uuid().nullable().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
}).strict().refine((value) => Object.keys(value).length > 0)

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  const db = getDb()
  const [current] = await db.select().from(reels).where(and(eq(reels.id, id), eq(reels.storeId, store.id))).limit(1)
  if (!current) throw createError({ statusCode: 404, statusMessage: 'Reel inexistent' })
  let productId = input.productId
  if (productId === undefined) {
    const [association] = await db.select({ productId: reelProducts.productId }).from(reelProducts).where(eq(reelProducts.reelId, id)).limit(1)
    productId = association?.productId ?? null
  }
  if (productId) {
    const [product] = await db.select({ id: products.id }).from(products)
      .where(and(eq(products.id, productId), eq(products.storeId, store.id), eq(products.status, 'active'))).limit(1)
    if (!product) throw createError({ statusCode: 400, statusMessage: 'Selectează un produs activ din acest magazin' })
  }
  const nextStatus = input.status ?? current.status
  if (nextStatus === 'published') {
    if (!current.videoKey) throw createError({ statusCode: 400, statusMessage: 'Încarcă mai întâi clipul MP4' })
    if (!productId) throw createError({ statusCode: 400, statusMessage: 'Asociază un produs înainte de publicare' })
    if (current.status !== 'published') await assertPlanCapacity(store.id, 'reel')
  }
  await db.transaction(async (tx) => {
    await tx.update(reels).set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.ctaLabel !== undefined ? { ctaLabel: input.ctaLabel } : {}),
      ...(input.status !== undefined ? { status: input.status, publishedAt: input.status === 'published' ? current.publishedAt ?? new Date() : current.publishedAt } : {}),
      updatedAt: new Date(),
    }).where(and(eq(reels.id, id), eq(reels.storeId, store.id)))
    if (input.productId !== undefined) {
      await tx.delete(reelProducts).where(and(eq(reelProducts.reelId, id), eq(reelProducts.storeId, store.id)))
      if (input.productId) await tx.insert(reelProducts).values({ storeId: store.id, reelId: id, productId: input.productId, isPrimary: true })
    }
  })
  return { ok: true }
})
