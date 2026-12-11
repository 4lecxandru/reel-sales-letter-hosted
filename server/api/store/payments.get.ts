import { eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { paymentAccounts } from '../../db/schema'
import { requireStoreOwner } from '../../utils/tenant'
import { getStripe } from '../../utils/stripe'

export default defineEventHandler(async (event) => {
  const { store } = await requireStoreOwner(event)
  const [account] = await getDb().select().from(paymentAccounts).where(eq(paymentAccounts.storeId, store.id)).limit(1)
  if (!account) return { connected: false, chargesEnabled: false, payoutsEnabled: false, requirementsDue: [] }
  try {
    const stripe = getStripe()
    const remote = await stripe.accounts.retrieve(account.stripeAccountId)
    const requirementsDue = remote.requirements?.currently_due ?? []
    await getDb().update(paymentAccounts).set({
      chargesEnabled: remote.charges_enabled,
      payoutsEnabled: remote.payouts_enabled,
      detailsSubmitted: remote.details_submitted,
      requirementsDue,
      updatedAt: new Date(),
    }).where(eq(paymentAccounts.id, account.id))
    return { connected: true, chargesEnabled: remote.charges_enabled, payoutsEnabled: remote.payouts_enabled, detailsSubmitted: remote.details_submitted, requirementsDue }
  } catch (error) {
    if (typeof error === 'object' && error && 'statusCode' in error) throw error
    throw createError({ statusCode: 502, statusMessage: 'Nu am putut verifica starea contului Stripe' })
  }
})
