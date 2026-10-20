import { useQuery } from '@tanstack/react-query'
import { usersApi } from '@/features/users/api/users-api'
import { userKeys } from '@/features/users/hooks/use-users'

/** Usernames hardly change: one identity lookup per id is kept for 10 minutes and never polled. */
const USER_REF_STALE_MS = 10 * 60_000

/**
 * `@username` of an id from another service (billing sends only ids, TSD GĐ6 §5.1): `GET /v1/admin/users/{id}`,
 * cached per id on the admin side.
 */
export function useUserRef(id: string | null | undefined) {
  return useQuery({
    queryKey: [...userKeys.all, 'ref', id ?? ''] as const,
    queryFn: ({ signal }) => usersApi.get(id!, signal),
    enabled: Boolean(id),
    staleTime: USER_REF_STALE_MS,
    gcTime: USER_REF_STALE_MS,
    select: (user) => ({ id: user.id, username: user.username, displayName: user.displayName }),
  })
}
