import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../../db'
import { memberships, paymentAccounts, paymentRecords, saasPlans, stores, subscriptions, users } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'

export default defineEventHandler(async (event) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  await requirePlatformAdmin(event, 'admin.store.view', id)
  const db = getDb()
  const [row] = await db.select({ store: stores, ownerEmail: users.email, ownerName: users.name, plan: saasPlans, subscription: subscriptions, payments: paymentAccounts })
    .from(stores).leftJoin(memberships, and(eq(memberships.storeId, stores.id), eq(memberships.role, 'store_owner')))
    .leftJoin(users, eq(users.id, memberships.userId)).leftJoin(subscriptions, eq(subscriptions.storeId, stores.id))
    .leftJoin(saasPlans, eq(saasPlans.id, subscriptions.planId)).leftJoin(paymentAccounts, eq(paymentAccounts.storeId, stores.id))
    .where(eq(stores.id, id)).limit(1)
  if (!row) throw createError({ statusCode: 404, statusMessage: 'Magazin inexistent' })
  const failedPayments = await db.select({ processor: paymentRecords.processor, externalId: paymentRecords.externalId, amount: paymentRecords.amount, currency: paymentRecords.currency, failureReason: paymentRecords.failureReason, createdAt: paymentRecords.createdAt })
    .from(paymentRecords).where(and(eq(paymentRecords.storeId, id), eq(paymentRecords.status, 'failed'))).limit(20)
  return {
    store: { id: row.store.id, name: row.store.name, slug: row.store.slug, description: row.store.description, suspendedAt: row.store.suspendedAt, createdAt: row.store.createdAt },
    owner: row.ownerEmail ? { name: row.ownerName, email: row.ownerEmail } : null,
    subscription: row.subscription ? { status: row.subscription.status, currentPeriodEnd: row.subscription.currentPeriodEnd, cancelAtPeriodEnd: row.subscription.cancelAtPeriodEnd, plan: row.plan?.name } : null,
    payments: row.payments ? { chargesEnabled: row.payments.chargesEnabled, payoutsEnabled: row.payments.payoutsEnabled, requirementsDue: row.payments.requirementsDue } : { chargesEnabled: false, payoutsEnabled: false, requirementsDue: [] },
    failedPayments,
  }
})
