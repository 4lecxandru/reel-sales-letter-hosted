import { and, desc, eq, ilike, or } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { memberships, paymentAccounts, stores, subscriptions, users } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  await requirePlatformAdmin(event, 'admin.stores.list')
  const searchParsed = z.string().trim().max(80).optional().safeParse(getQuery(event).q)
  if (!searchParsed.success) throw createError({ statusCode: 400, statusMessage: 'Căutare invalidă' })
  const db = getDb()
  const filters = searchParsed.data ? [or(ilike(stores.name, `%${searchParsed.data}%`), ilike(stores.slug, `%${searchParsed.data}%`), ilike(users.email, `%${searchParsed.data}%`))!] : []
  const rows = await db.select({ store: stores, ownerEmail: users.email, ownerName: users.name, subscriptionStatus: subscriptions.status, planId: subscriptions.planId, chargesEnabled: paymentAccounts.chargesEnabled, payoutsEnabled: paymentAccounts.payoutsEnabled })
    .from(stores)
    .leftJoin(memberships, and(eq(memberships.storeId, stores.id), eq(memberships.role, 'store_owner')))
    .leftJoin(users, eq(users.id, memberships.userId))
    .leftJoin(subscriptions, eq(subscriptions.storeId, stores.id))
    .leftJoin(paymentAccounts, eq(paymentAccounts.storeId, stores.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(stores.createdAt)).limit(200)
  return { stores: rows.map((row) => ({
    id: row.store.id, name: row.store.name, slug: row.store.slug, country: row.store.country, currency: row.store.currency,
    suspendedAt: row.store.suspendedAt, createdAt: row.store.createdAt,
    owner: row.ownerEmail ? { email: row.ownerEmail, name: row.ownerName } : null,
    subscription: row.subscriptionStatus ? { status: row.subscriptionStatus, planId: row.planId } : null,
    payments: { chargesEnabled: row.chargesEnabled ?? false, payoutsEnabled: row.payoutsEnabled ?? false },
  })) }
})
