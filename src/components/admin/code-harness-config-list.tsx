import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Switch } from '@/components/ui/switch'
import { apiRequest } from '@/lib/api'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useWebSocketContext } from '@/context/web-socket'

interface CodeHarnessModel {
  id: string
  code: string
  label: string
  description?: string
}

interface CodeHarnessConfig {
  id: string
  name: string
  label: string
  description?: string
  enabled: boolean
  models: CodeHarnessModel[]
}

export function CodeHarnessConfigList() {
  const queryClient = useQueryClient()
  const { refreshConfig } = useWebSocketContext()

  const { data: harnesses = [], isLoading } = useQuery({
    queryKey: ['admin', 'code-harnesses'],
    queryFn: async () => {
      const res = await apiRequest('/api/admin/code-harnesses')
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Unknown error' }))
        throw new Error(err.error || 'Failed to fetch code harnesses')
      }
      return res.json() as Promise<CodeHarnessConfig[]>
    },
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiRequest(`/api/admin/code-harnesses?id=${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'code-harnesses'] })
    },
  })

  const handleToggle = (harness: CodeHarnessConfig) => {
    toggleMutation.mutate({ id: harness.id, enabled: !harness.enabled })
  }

  const syncMutation = useMutation({
    mutationFn: async (harnessId: string) => {
      const res = await apiRequest(`/api/admin/sync-code-harness?id=${harnessId}`, {
        method: 'POST',
      })
      const data = (await res.json().catch(() => ({}))) as {
        count?: number
        error?: string
      }
      // apiRequest does not throw on HTTP errors; surface the server's message.
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`)
      }
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'code-harnesses'] })
      refreshConfig()
      toast.success(`Synced ${data.count} models`)
    },
    onError: (error: Error) => {
      toast.error(`Sync failed: ${error.message}`)
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Code Harnesses</h2>

      <Accordion type="multiple" className="space-y-2">
        {harnesses.map((harness) => (
          <AccordionItem
            key={harness.id}
            value={harness.id}
            className="border rounded-lg px-4"
          >
            <AccordionTrigger className="hover:no-underline">
              <div className="flex items-center justify-between w-full pr-4">
                <div className="flex items-center gap-4">
                  <Switch
                    checked={harness.enabled}
                    onCheckedChange={() => handleToggle(harness)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="text-left">
                    <h3 className="font-semibold">{harness.label}</h3>
                    <p className="text-sm text-muted-foreground">
                      {harness.name} &bull; {harness.models?.length || 0} models
                    </p>
                  </div>
                </div>
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => syncMutation.mutate(harness.id)}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshCw className={`h-4 w-4 mr-1 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                    {syncMutation.isPending ? 'Syncing...' : 'Sync'}
                  </Button>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-1 text-sm">
                  {harness.description && (
                    <div className="col-span-2 mb-2">
                      <span className="font-semibold">Description:</span> {harness.description}
                    </div>
                  )}
                </div>
                {harness.models && harness.models.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Models</h4>
                    <div className="grid grid-cols-2 gap-1">
                      {harness.models.map((model) => (
                        <div key={model.id} className="text-sm p-2 bg-muted rounded">
                          {model.label} <span className="text-muted-foreground">({model.code})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(!harness.models || harness.models.length === 0) && (
                  <p className="text-sm text-muted-foreground">No models associated with this harness.</p>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {harnesses.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              No code harnesses configured.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
