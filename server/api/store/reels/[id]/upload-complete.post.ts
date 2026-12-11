import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { reels } from '../../../../db/schema'
import { inspectObject, sniffObjectType } from '../../../../utils/storage'
import { requireStore } from '../../../../utils/tenant'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ kind: z.enum(['video', 'poster']), objectKey: z.string().min(20).max(500) }).strict()
const mediaTypes = ['video/mp4', 'image/jpeg', 'image/png', 'image/webp']

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const { kind, objectKey } = await readJson(event, schema)
  const prefix = `stores/${store.id}/reels/${id}/${kind}/`
  if (!objectKey.startsWith(prefix) || objectKey.includes('..')) throw createError({ statusCode: 400, statusMessage: 'Cheie invalidă' })
  const head = await inspectObject(objectKey)
  const detectedType = await sniffObjectType(objectKey)
  const max = kind === 'video' ? 250 * 1024 * 1024 : 5 * 1024 * 1024
  if (!head.ContentLength || head.ContentLength > max || !mediaTypes.includes(head.ContentType ?? '') || head.ContentType !== detectedType || (kind === 'video' && head.ContentType !== 'video/mp4') || (kind === 'poster' && head.ContentType?.startsWith('video/'))) {
    throw createError({ statusCode: 400, statusMessage: 'Fișierul încărcat nu este valid' })
  }
  const [updated] = await getDb().update(reels).set({
    ...(kind === 'video' ? { videoKey: objectKey } : { posterKey: objectKey }), updatedAt: new Date(),
  }).where(and(eq(reels.id, id), eq(reels.storeId, store.id))).returning({ id: reels.id })
  if (!updated) throw createError({ statusCode: 404, statusMessage: 'Reel inexistent' })
  return { ok: true }
})
