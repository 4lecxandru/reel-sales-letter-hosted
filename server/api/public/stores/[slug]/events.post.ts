import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { reelEvents, reels, stores } from '../../../../db/schema'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ reelId: z.string().uuid(), type: z.enum(['view', 'click']) }).strict()
export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string() }).parse(getRouterParams(event))
  const { reelId, type } = await readJson(event, schema)
  const db = getDb()
  const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const [reel] = await db.select({ id: reels.id }).from(reels).where(and(eq(reels.id, reelId), eq(reels.storeId, store.id), eq(reels.status, 'published'))).limit(1)
  if (!reel) throw createError({ statusCode: 404, statusMessage: 'Reel inexistent' })
  await db.insert(reelEvents).values({ storeId: store.id, reelId, type })
  return { ok: true }
})
