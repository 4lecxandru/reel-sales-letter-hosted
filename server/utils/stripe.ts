import Stripe from 'stripe'

let client: Stripe | undefined
export function getStripe() {
  if (client) return client
  const { stripeSecretKey } = useRuntimeConfig()
  if (!stripeSecretKey) throw createError({ statusCode: 503, statusMessage: 'Procesarea plăților nu este configurată' })
  client = new Stripe(stripeSecretKey)
  return client
}
