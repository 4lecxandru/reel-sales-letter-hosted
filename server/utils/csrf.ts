import type { H3Event } from 'h3'

export function assertMutationOrigin(event: H3Event) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(event.method)) return
  const path = getRequestURL(event).pathname
  if (path === '/api/webhooks/stripe') return
  const origin = getHeader(event, 'origin')
  const config = useRuntimeConfig()
  let validOrigin = false
  try {
    validOrigin = Boolean(origin) && new URL(origin!).origin === new URL(config.mutationAppBaseUrl).origin
  } catch {
    validOrigin = false
  }
  if (!validOrigin) {
    throw createError({ statusCode: 403, statusMessage: 'Origine invalidă' })
  }
  if (!getHeader(event, 'content-type')?.toLowerCase().startsWith('application/json')) {
    throw createError({ statusCode: 415, statusMessage: 'Este acceptat doar JSON' })
  }
}
