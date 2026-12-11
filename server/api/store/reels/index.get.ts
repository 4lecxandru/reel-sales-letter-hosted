import { asc, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { reelProducts, reels } from '../../../db/schema'
import { requireStore } from '../../../utils/tenant'
import { signRead } from '../../../utils/storage'

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const db = getDb()
  const rows = await db.select().from(reels).where(eq(reels.storeId, store.id)).orderBy(asc(reels.createdAt))
  return { reels: await Promise.all(rows.map(async (reel) => {
    const [association] = await db.select().from(reelProducts).where(eq(reelProducts.reelId, reel.id)).limit(1)
    return {
      ...reel,
      productId: association?.productId ?? null,
      videoUrl: reel.videoKey ? await signRead(reel.videoKey) : null,
      posterUrl: reel.posterKey ? await signRead(reel.posterKey) : null,
    }
  })) }
})
