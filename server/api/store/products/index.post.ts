import { z } from 'zod'
import { getDb } from '../../../db'
import { products } from '../../../db/schema'
import { assertPlanCapacity } from '../../../utils/plan'
import { requireStore } from '../../../utils/tenant'
import { readJson } from '../../../utils/validation'

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(4000).default(''),
  price: z.number().int().min(1).max(100_000_000),
  stock: z.number().int().min(0).max(1_000_000),
}).strict()

export default defineEventHandler(async (event) => {
  const { store } = await requireStore(event)
  const input = await readJson(event, schema)
  await assertPlanCapacity(store.id, 'product')
  const [product] = await getDb().insert(products).values({ ...input, storeId: store.id }).returning()
  setResponseStatus(event, 201)
  return { product }
})
