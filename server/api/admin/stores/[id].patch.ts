import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { stores } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({ suspended: z.boolean(), reason: z.string().trim().min(5).max(500) }).strict()
export default defineEventHandler(async (event) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const { suspended, reason } = await readJson(event, schema)
  await requirePlatformAdmin(event, suspended ? 'admin.store.suspend' : 'admin.store.reactivate', id, { reason, suspended })
  const [updated] = await getDb().update(stores).set({ suspendedAt: suspended ? new Date() : null, updatedAt: new Date() }).where(eq(stores.id, id)).returning({ id: stores.id })
  if (!updated) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  return { ok: true }
})
