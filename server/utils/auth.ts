import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { getDb } from '../db'
import { accounts, sessions, users, verifications } from '../db/schema'
import { authEmailHtml, sendTransactionalEmail } from './email'
import { toWebRequest } from 'h3'
import type { H3Event } from 'h3'

let instance: any | undefined

export function getAuth() {
  if (instance) return instance
  const config = useRuntimeConfig()
  if (!config.authSecret || config.authSecret.length < 32) {
    throw createError({ statusCode: 503, statusMessage: 'BETTER_AUTH_SECRET must contain at least 32 characters' })
  }
  instance = betterAuth({
    appName: 'ReelSalesLetter',
    baseURL: config.appBaseUrl,
    secret: config.authSecret,
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    trustedOrigins: [config.appBaseUrl],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) => {
        await sendTransactionalEmail(user.email, 'Resetează parola ReelSalesLetter', authEmailHtml('Ai solicitat resetarea parolei.', url))
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendTransactionalEmail(user.email, 'Confirmă adresa de email', authEmailHtml('Confirmă adresa pentru a-ți activa contul.', url))
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === 'production',
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  })
  return instance
}

export async function requireUser(event: H3Event) {
  const session = await getAuth().api.getSession({ headers: toWebRequest(event).headers })
  const user = session?.user
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Autentificare necesară' })
  if (!user.emailVerified) throw createError({ statusCode: 403, statusMessage: 'Confirmă adresa de email' })
  return user
}
