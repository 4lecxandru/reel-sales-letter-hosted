import { and, desc, eq, sql } from 'drizzle-orm'
import { getDb } from '../db'
import { auditLogs, memberships, platformAdmins, stores } from '../db/schema'
import { requireUser } from './auth'
import { deriveStoreMembership, hasMinimumStoreRole, type StoreRole } from './tenant-policy'
import type { H3Event } from 'h3'


export async function requireStore(event: H3Event, minimumRole: StoreRole = 'store_member') {
  const user = await requireUser(event)
  const db = getDb()
  // The tenant is resolved from the authenticated user’s membership. Browser-supplied tenant IDs are ignored.
  const [context] = await db.select({ store: stores, role: memberships.role, userId: memberships.userId })
    .from(memberships)
    .innerJoin(stores, eq(stores.id, memberships.storeId))
    .where(eq(memberships.userId, user.id))
    .orderBy(sql`case when ${memberships.role} = 'store_owner' then 0 else 1 end`, desc(memberships.createdAt))
    .limit(1)
  if (!context) throw createError({ statusCode: 409, statusMessage: 'Finalizează crearea magazinului' })
  const membership = deriveStoreMembership(user.id, { userId: context.userId, storeId: context.store.id, role: context.role })
  if (!hasMinimumStoreRole(membership.role, minimumRole)) throw createError({ statusCode: 403, statusMessage: 'Permisiune insuficientă' })
  if (context.store.suspendedAt) throw createError({ statusCode: 423, statusMessage: 'Magazin suspendat' })
  return { user, store: context.store, role: membership.role }
}

export async function requirePlatformAdmin(event: H3Event, action: string, targetStoreId?: string, details: Record<string, string | number | boolean | null> = {}) {
  const user = await requireUser(event)
  const db = getDb()
  const [admin] = await db.select({ userId: platformAdmins.userId })
    .from(platformAdmins).where(eq(platformAdmins.userId, user.id)).limit(1)
  if (!admin) throw createError({ statusCode: 403, statusMessage: 'Acces rezervat administratorilor platformei' })
  await db.insert(auditLogs).values({
    actorUserId: user.id,
    targetStoreId: targetStoreId ?? null,
    action,
    details: { path: getRequestURL(event).pathname, ...details },
  })
  return user
}

export async function requireStoreOwner(event: H3Event) {
  return requireStore(event, 'store_owner')
}
