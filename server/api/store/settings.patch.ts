import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { stores, storefrontSettings } from '../../db/schema'
import { requireStore } from '../../utils/tenant'
import { readJson } from '../../utils/validation'

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  shippingMode: z.enum(['fixed', 'pickup', 'both']).optional(),
  shippingFee: z.number().int().min(0).max(5_000_000).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
}).strict().refine((value) => Object.keys(value).length > 0)

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event, 'store_owner')
  const input = await readJson(event, schema)
  await getDb().transaction(async (tx) => {
    const { name, description, ...settings } = input
    if (name !== undefined || description !== undefined) {
      await tx.update(stores).set({ ...(name !== undefined ? { name } : {}), ...(description !== undefined ? { description } : {}), updatedAt: new Date() }).where(eq(stores.id, store.id))
    }
    if (Object.keys(settings).length) {
      await tx.insert(storefrontSettings).values({ storeId: store.id, ...settings })
        .onConflictDoUpdate({ target: storefrontSettings.storeId, set: { ...settings, updatedAt: new Date() } })
    }
  })
  return { ok: true }
})
