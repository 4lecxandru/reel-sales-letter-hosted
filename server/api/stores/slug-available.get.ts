import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { stores } from '../../db/schema'
import { isAvailableStoreSlug } from '../../utils/store-slug'

const slugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/)
export default defineEventHandler(async (event) => {
  const parsed = slugSchema.safeParse(getQuery(event).slug)
  if (!parsed.success || !isAvailableStoreSlug(parsed.data)) return { available: false }
  const [match] = await getDb().select({ id: stores.id }).from(stores).where(eq(stores.slug, parsed.data)).limit(1)
  return { available: !match }
})
