import { sql } from 'drizzle-orm'
import { getDb } from '../db'

export default defineEventHandler(async () => {
  await getDb().execute(sql`select 1`)
  return { status: 'ok' }
})
