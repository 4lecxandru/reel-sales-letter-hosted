export type StoreRole = 'store_owner' | 'store_member'
export type MembershipCandidate = { userId: string; storeId: string; role: StoreRole }

export function deriveStoreMembership(authenticatedUserId: string, membership: MembershipCandidate | null | undefined) {
  if (!membership || membership.userId !== authenticatedUserId) {
    throw createError({ statusCode: 403, statusMessage: 'Nu există apartenență la acest magazin' })
  }
  return membership
}

export function hasMinimumStoreRole(actual: StoreRole, required: StoreRole) {
  return actual === 'store_owner' || required === 'store_member'
}
