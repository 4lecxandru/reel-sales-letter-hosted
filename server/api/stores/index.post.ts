import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { memberships, saasPlans, stores, storefrontSettings, subscriptions, users } from '../../db/schema'
import { requireUser } from '../../utils/auth'
import { isAvailableStoreSlug } from '../../utils/store-slug'
import { readJson } from '../../utils/validation'

const inputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/),
  country: z.literal('RO').default('RO'),
  currency: z.literal('RON').default('RON'),
})

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const input = await readJson(event, inputSchema)
  if (!isAvailableStoreSlug(input.slug)) throw createError({ statusCode: 400, statusMessage: 'Această adresă este rezervată.' })
  const db = getDb()
  await db.insert(saasPlans).values({ slug: 'free', name: 'Gratuit', description: 'Planul de bază', monthlyPrice: 0, currency: 'RON', maxProducts: 10, maxReels: 5, isPublic: true }).onConflictDoNothing()
  try {
    const [created] = await db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for('update').limit(1)
      const [existingMembership] = await tx.select({ id: memberships.id }).from(memberships).where(eq(memberships.userId, user.id)).limit(1)
      if (existingMembership) throw createError({ statusCode: 409, statusMessage: 'Acest cont are deja un magazin.' })
      const [store] = await tx.insert(stores).values(input).returning()
      if (!store) throw new Error('Store insert did not return a row')
      await tx.insert(memberships).values({ storeId: store.id, userId: user.id, role: 'store_owner' })
      await tx.insert(storefrontSettings).values({ storeId: store.id })
      const [plan] = await tx.select({ id: saasPlans.id }).from(saasPlans).where(eq(saasPlans.slug, 'free')).limit(1)
      if (!plan) throw new Error('Free plan is missing')
      await tx.insert(subscriptions).values({ storeId: store.id, planId: plan.id, status: 'free' })
      return [store]
    })
    if (!created) throw createError({ statusCode: 500, statusMessage: 'Magazinul nu a putut fi creat' })
    setResponseStatus(event, 201)
    return { store: { id: created.id, name: created.name, slug: created.slug } }
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === '23505') {
      throw createError({ statusCode: 409, statusMessage: 'Slugul este deja folosit.' })
    }
    throw error
  }
})
