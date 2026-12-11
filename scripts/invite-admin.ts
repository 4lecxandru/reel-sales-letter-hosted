import 'dotenv/config'
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { eq, count } from 'drizzle-orm'
import { platformAdmins, users } from '../server/db/schema'

const databaseUrl = process.env.MIGRATIONS_DATABASE_URL
const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase()
if (!databaseUrl) throw new Error('MIGRATIONS_DATABASE_URL is required; the web application role must not create administrators.')
if (!email || process.env.INITIAL_ADMIN_SEED_CONFIRM !== 'SEED_INITIAL_PLATFORM_ADMIN') {
  throw new Error('Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_SEED_CONFIRM=SEED_INITIAL_PLATFORM_ADMIN for this one-time operation.')
}
const pool = new pg.Pool({ connectionString: databaseUrl })
const db = drizzle(pool)
try {
  const [existingAdmins] = await db.select({ total: count() }).from(platformAdmins)
  if (existingAdmins.total > 0) throw new Error('A platform administrator already exists. Use the existing audited admin process.')
  const [user] = await db.select({ id: users.id, emailVerified: users.emailVerified }).from(users).where(eq(users.email, email)).limit(1)
  if (!user || !user.emailVerified) throw new Error('The account must exist and have a verified email before it can become the initial platform administrator.')
  await db.insert(platformAdmins).values({ userId: user.id })
  console.info('Initial platform administrator created.')
} finally {
  await pool.end()
}
