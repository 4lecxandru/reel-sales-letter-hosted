import { assertMutationOrigin } from '../utils/csrf'

export default defineEventHandler((event) => {
  if (getRequestURL(event).pathname.startsWith('/api/')) assertMutationOrigin(event)
})
