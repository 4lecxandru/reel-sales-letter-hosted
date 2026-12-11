import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../../db'
import { reels } from '../../../../db/schema'
import { signUpload } from '../../../../utils/storage'
import { requireStore } from '../../../../utils/tenant'
import { readJson } from '../../../../utils/validation'

const schema = z.object({ kind: z.enum(['video', 'poster']), contentType: z.string(), size: z.number().int().min(1) }).strict()

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const { id } = z.object({ id: z.string().uuid() }).parse(getRouterParams(event))
  const input = await readJson(event, schema)
  const maxBytes = input.kind === 'video' ? 250 * 1024 * 1024 : 5 * 1024 * 1024
  const allowed = input.kind === 'video' ? ['video/mp4'] : ['image/jpeg', 'image/png', 'image/webp']
  if (input.size > maxBytes || !allowed.includes(input.contentType)) throw createError({ statusCode: 400, statusMessage: 'Tipul sau dimensiunea fișierului nu este acceptată' })
  const [reel] = await getDb().select({ id: reels.id }).from(reels).where(and(eq(reels.id, id), eq(reels.storeId, store.id))).limit(1)
  if (!reel) throw createError({ statusCode: 404, statusMessage: 'Reel inexistent' })
  const key = `stores/${store.id}/reels/${id}/${input.kind}/${randomUUID()}`
  const signed = await signUpload(key, input.contentType, input.size)
  return { ...signed, objectKey: key, expiresIn: 300, maxBytes }
})
