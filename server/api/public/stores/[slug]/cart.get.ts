import { eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { stores } from '../../../../db/schema'
import { getCartSummary } from '../../../../utils/cart'
import { z } from 'zod'

export default defineEventHandler(async (event) => {
  const { slug } = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/) }).parse(getRouterParams(event))
  const [store] = await getDb().select().from(stores).where(eq(stores.slug, slug)).limit(1)
  if (!store || store.suspendedAt) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  return getCartSummary(event, store)
})
