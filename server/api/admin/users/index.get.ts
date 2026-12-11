import { desc, eq, ilike } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { memberships, stores, users } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  await requirePlatformAdmin(event, 'admin.users.list')
  const parsed = z.string().trim().max(80).optional().safeParse(getQuery(event).q)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Căutare invalidă' })
  const db = getDb()
  const rows = await db.select({ user: users, storeName: stores.name, storeSlug: stores.slug, role: memberships.role })
    .from(users).leftJoin(memberships, eq(memberships.userId, users.id))
    .leftJoin(stores, eq(stores.id, memberships.storeId))
    .where(parsed.data ? ilike(users.email, `%${parsed.data}%`) : undefined).orderBy(desc(users.createdAt)).limit(200)
  return { users: rows.map(({ user, storeName, storeSlug, role }) => ({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, createdAt: user.createdAt, store: storeName ? { name: storeName, slug: storeSlug, role } : null })) }
})
