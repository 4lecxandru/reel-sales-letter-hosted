import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { saasPlans } from '../../../db/schema'
import { requirePlatformAdmin } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  monthlyPrice: z.number().int().min(0).max(100_000_000).optional(),
  maxProducts: z.number().int().min(1).max(100_000).optional(),
  maxReels: z.number().int().min(1).max(100_000).optional(),
  stripePriceId: z.string().max(120).nullable().optional(),
  isPublic: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0)
export default defineEventHandler(async (event) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  await requirePlatformAdmin(event, 'admin.plan.update', undefined, { planId: id })
  const [plan] = await getDb().update(saasPlans).set(input).where(eq(saasPlans.id, id)).returning({ id: saasPlans.id })
  if (!plan) throw createError({ statusCode: 404, statusMessage: 'Plan inexistent' })
  return { ok: true }
})
