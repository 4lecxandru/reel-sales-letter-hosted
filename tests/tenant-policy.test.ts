import { describe, expect, it } from 'vitest'
import { deriveStoreMembership, hasMinimumStoreRole } from '../server/utils/tenant-policy'

describe('store tenant policy', () => {
  it('derives a private tenant from the authenticated user membership', () => {
    const membership = { userId: 'owner-a', storeId: 'store-a', role: 'store_owner' as const }
    expect(deriveStoreMembership('owner-a', membership).storeId).toBe('store-a')
  })

  it('rejects a membership belonging to another authenticated user', () => {
    const foreignMembership = { userId: 'owner-b', storeId: 'store-b', role: 'store_owner' as const }
    expect(() => deriveStoreMembership('owner-a', foreignMembership)).toThrow()
  })

  it('fails closed when the session has no membership', () => {
    expect(() => deriveStoreMembership('owner-a', null)).toThrow()
  })

  it('allows members to use store-member actions but not owner actions', () => {
    expect(hasMinimumStoreRole('store_member', 'store_member')).toBe(true)
    expect(hasMinimumStoreRole('store_member', 'store_owner')).toBe(false)
  })

  it('lets owners perform member and owner actions', () => {
    expect(hasMinimumStoreRole('store_owner', 'store_member')).toBe(true)
    expect(hasMinimumStoreRole('store_owner', 'store_owner')).toBe(true)
  })
})
