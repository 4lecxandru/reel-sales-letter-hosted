import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'
import { signUpload } from '../../../utils/storage'

const schema = z.object({ contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']), size: z.number().int().min(1).max(5 * 1024 * 1024) }).strict()
export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event, 'store_owner')
  const { contentType, size } = await readJson(event, schema)
  const objectKey = `stores/${store.id}/brand/${randomUUID()}`
  return { ...await signUpload(objectKey, contentType, size), objectKey, expiresIn: 300 }
})
