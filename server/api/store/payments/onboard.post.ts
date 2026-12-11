import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../db'
import { paymentAccounts } from '../../../db/schema'
import { requireStoreOwner } from '../../../utils/tenant'
import { getStripe } from '../../../utils/stripe'

export default defineEventHandler(async (event) => {
  const { user, store } = await requireStoreOwner(event)
  const db = getDb()
  const stripe = getStripe()
  const config = useRuntimeConfig()
  let [account] = await db.select().from(paymentAccounts).where(eq(paymentAccounts.storeId, store.id)).limit(1)
  if (!account) {
    const remote = await stripe.accounts.create({
      type: 'express',
      country: store.country,
      email: user.email,
      capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
      metadata: { storeId: store.id },
    }, { idempotencyKey: `connect-account-${store.id}` })
    ;[account] = await db.insert(paymentAccounts).values({ storeId: store.id, stripeAccountId: remote.id }).returning()
  }
  if (!account) throw createError({ statusCode: 500, statusMessage: 'Nu am putut salva contul Stripe' })
  const link = await stripe.accountLinks.create({
    account: account.stripeAccountId,
    refresh_url: `${config.appBaseUrl}/dashboard/settings?payments=refresh`,
    return_url: `${config.appBaseUrl}/dashboard/settings?payments=return`,
    type: 'account_onboarding',
  })
  return { url: link.url, expiresAt: link.expires_at }
})
