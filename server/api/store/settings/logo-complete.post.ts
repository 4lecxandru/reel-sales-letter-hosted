import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { stores } from '../../../db/schema'
import { inspectObject, sniffObjectType } from '../../../utils/storage'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({ objectKey: z.string().min(20).max(500) }).strict()
export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event, 'store_owner')
  const { objectKey } = await readJson(event, schema)
  if (!objectKey.startsWith(`stores/${store.id}/brand/`) || objectKey.includes('..')) throw createError({ statusCode: 400, statusMessage: 'Cheie invalidă' })
  const head = await inspectObject(objectKey)
  const detectedType = await sniffObjectType(objectKey)
  if (!head.ContentLength || head.ContentLength > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(head.ContentType ?? '') || head.ContentType !== detectedType) throw createError({ statusCode: 400, statusMessage: 'Imagine invalidă' })
  await getDb().update(stores).set({ logoKey: objectKey, updatedAt: new Date() }).where(eq(stores.id, store.id))
  return { ok: true }
})
