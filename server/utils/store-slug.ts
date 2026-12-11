const reservedStoreSlugs = new Set([
  'api', 'assets', 'dashboard', 'forgot-password', 'health', 'login', 'onboarding',
  'platform-admin', 'reset-password', 'robots-txt', 'signup', 's', 'verify-email',
])

export function isAvailableStoreSlug(slug: string) {
  return !reservedStoreSlugs.has(slug)
}
