import { requireUser } from '../utils/auth'
import { getDb } from '../db'
import { memberships, platformAdmins, stores } from '../db/schema'
import { eq, desc, sql } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const [admin] = await getDb().select({ userId: platformAdmins.userId }).from(platformAdmins).where(eq(platformAdmins.userId, user.id)).limit(1)
  const [context] = await getDb().select({ id: stores.id, name: stores.name, slug: stores.slug, role: memberships.role })
    .from(memberships).innerJoin(stores, eq(stores.id, memberships.storeId))
    .where(eq(memberships.userId, user.id)).orderBy(sql`case when ${memberships.role} = 'store_owner' then 0 else 1 end`, desc(memberships.createdAt)).limit(1)
  return { user: { id: user.id, name: user.name, email: user.email }, store: context ?? null, isPlatformAdmin: Boolean(admin) }
})
