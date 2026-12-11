import 'dotenv/config'
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { saasPlans } from '../server/db/schema'

const databaseUrl = process.env.MIGRATIONS_DATABASE_URL ?? process.env.DATABASE_URL
if (!databaseUrl) throw new Error('Set MIGRATIONS_DATABASE_URL to the migration-owner database connection.')
const pool = new pg.Pool({ connectionString: databaseUrl })
const db = drizzle(pool)

try {
  const growthPrice = Number(process.env.SAAS_GROWTH_PRICE_BANI ?? 9900)
  if (!Number.isSafeInteger(growthPrice) || growthPrice < 1) throw new Error('SAAS_GROWTH_PRICE_BANI must be a positive integer.')
  const configuredStripePrice = process.env.STRIPE_SAAS_PRICE_MONTHLY || null
  await db.insert(saasPlans).values({ slug: 'free', name: 'Gratuit', description: 'Începe să vinzi prin video.', monthlyPrice: 0, currency: 'RON', maxProducts: 10, maxReels: 5, isPublic: true })
    .onConflictDoUpdate({ target: saasPlans.slug, set: { name: 'Gratuit', description: 'Începe să vinzi prin video.', monthlyPrice: 0, maxProducts: 10, maxReels: 5, isPublic: true } })
  await db.insert(saasPlans).values({ slug: 'growth', name: 'Creștere', description: 'Mai mult spațiu pentru catalog și reels.', monthlyPrice: growthPrice, currency: 'RON', stripePriceId: configuredStripePrice, maxProducts: 250, maxReels: 100, isPublic: true })
    .onConflictDoUpdate({ target: saasPlans.slug, set: { name: 'Creștere', description: 'Mai mult spațiu pentru catalog și reels.', monthlyPrice: growthPrice, maxProducts: 250, maxReels: 100, isPublic: true, ...(configuredStripePrice ? { stripePriceId: configuredStripePrice } : {}) } })
  console.info('SaaS plans are ready. Configure Stripe Price IDs in the platform admin if needed.')
} finally {
  await pool.end()
}
