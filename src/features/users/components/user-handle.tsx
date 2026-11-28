import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { useUserRef } from '@/features/users/hooks/use-user-ref'
import { shortId } from '@/features/users/lib/short-id'

type UserHandleProps = {
  id: string
  /** Links to the Người dùng page (`/users/{id}`). */
  link?: boolean
  className?: string
}

/** `@username` resolved from an id; a skeleton while loading, `#1a2b3c4d` when the lookup fails. */
export function UserHandle({ id, link = false, className }: UserHandleProps) {
  const { data, isPending, isError } = useUserRef(id)

  // A span, not <Skeleton> (a div): the handle sits inside <p> and table cells, where a div is invalid markup.
  if (isPending) return <span aria-hidden className={cn('inline-block h-4 w-20 animate-pulse rounded-lg bg-card align-middle', className)} />
  const text = isError || !data ? shortId(id) : `@${data.username}`

  return link ? (
    <Link
      to={`/users/${encodeURIComponent(id)}`}
      className={cn('text-primary hover:underline', className)}
      onClick={(e) => e.stopPropagation()}
    >
      {text}
    </Link>
  ) : (
    <span className={className}>{text}</span>
  )
}
