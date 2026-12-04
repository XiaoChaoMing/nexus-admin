import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { MasterDetail } from '@/components/admin/page-layout'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ApplicationDetail } from '@/features/applications/components/application-detail'
import { ApplicationsTable } from '@/features/applications/components/applications-table'
import { useApplicationList } from '@/features/applications/hooks/use-applications'
import { parseStatusFilter, STATUS_FILTERS, type StatusFilter } from '@/features/applications/types'
import { useErrorMessage } from '@/features/session/hooks/use-error-message'

/**
 * /creator-applications[/:id]?status=… — the selected id and the filter live in the URL,
 * so a detail is linkable and Back closes it.
 */
export function CreatorApplicationsPage() {
  const { t } = useTranslation('applications')
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const errorMessage = useErrorMessage()
  const status = parseStatusFilter(params.get('status'))
  const list = useApplicationList(status)
  const items = list.data?.pages.flatMap((p) => p.items) ?? []

  const go = (nextId: string | undefined, nextStatus: StatusFilter = status) => {
    const search = nextStatus === 'PENDING' ? '' : `?status=${nextStatus}`
    navigate(`/creator-applications${nextId ? `/${encodeURIComponent(nextId)}` : ''}${search}`)
  }

  useEffect(() => {
    document.title = `${t('title')} · NexusLive Admin`
  }, [t])

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-6 py-6">
      <header>
        <h1 className="text-headline-lg text-foreground">{t('title')}</h1>
        <p className="mt-1 text-body-md text-muted-foreground">{t('subtitle')}</p>
      </header>

      <Tabs value={status} onValueChange={(v) => go(undefined, v as StatusFilter)}>
        <TabsList aria-label={t('filter.label')}>
          {STATUS_FILTERS.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t(`filter.${s}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={status} className="pt-3">
          <MasterDetail
            table={
              <ApplicationsTable
                items={items}
                status={status}
                selectedId={id}
                loading={list.isPending}
                error={list.error ? errorMessage(list.error) || t('table.loadError') : null}
                hasMore={list.hasNextPage}
                loadingMore={list.isFetchingNextPage}
                onSelect={(next) => go(next)}
                onLoadMore={() => void list.fetchNextPage()}
                onRetry={() => void list.refetch()}
              />
            }
            detail={id ? <ApplicationDetail key={id} id={id} onClose={() => go(undefined)} /> : null}
            onClose={() => go(undefined)}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
