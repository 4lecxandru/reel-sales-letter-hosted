import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import * as schema from './schema'

const { Pool } = pg
const globalForDb = globalThis as typeof globalThis & { __rslPool?: pg.Pool }

export function getDb() {
  const config = useRuntimeConfig()
  if (!config.databaseUrl) throw createError({ statusCode: 503, statusMessage: 'Database is not configured' })
  if (!globalForDb.__rslPool) globalForDb.__rslPool = new Pool({ connectionString: config.databaseUrl, max: 10 })
  return drizzle(globalForDb.__rslPool, { schema })
}
