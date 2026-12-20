import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Switch } from '@/components/ui/switch'
import { ProviderConfigForm } from './provider-config-form'
import { ModelConfigDialog, type ProviderModel } from './model-config-dialog'
import { apiRequest } from '@/lib/api'
import { useWebSocketContext } from '@/context/web-socket'
import { RefreshCw, Settings2Icon } from 'lucide-react'
import { toast } from 'sonner'

export interface ProviderConfig {
  id: string
  name: string
  label: string
  description?: string
  enabled: boolean
  provider: string
  apiKey?: string
  baseUrl?: string
  orgId?: string
  settings?: Record<string, unknown>
  models?: ProviderModel[]
  createdAt: string
  updatedAt: string
}

export function ProviderConfigList() {
  const [editingProvider, setEditingProvider] = useState<ProviderConfig | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [configuringModel, setConfiguringModel] = useState<ProviderModel | null>(null)
  const queryClient = useQueryClient()
  const { refreshConfig } = useWebSocketContext()

  const { data: providers = [], isLoading } = useQuery({
    queryKey: ['admin', 'providers'],
    queryFn: async () => {
      const res = await apiRequest('/api/admin/providers')
      return res.json() as Promise<ProviderConfig[]>
    },
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiRequest(`/api/admin/providers?id=${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/admin/providers?id=${id}`, {
        method: 'DELETE',
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
    },
  })

  const syncMutation = useMutation({
    mutationFn: async (providerId: string) => {
      const res = await apiRequest(`/api/admin/sync-provider?id=${providerId}`, {
        method: 'POST',
      })
      return res.json()
    },
    onSuccess: (data: { count: number }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
      refreshConfig()
      toast.success(`Synced ${data.count} models`)
    },
    onError: (error: Error) => {
      toast.error(`Sync failed: ${error.message}`)
    },
  })

  const handleToggle = (provider: ProviderConfig) => {
    toggleMutation.mutate({ id: provider.id, enabled: !provider.enabled })
  }

  const handleEdit = (provider: ProviderConfig) => {
    setEditingProvider(provider)
    setIsCreating(false)
  }

  const handleCreate = () => {
    setEditingProvider(null)
    setIsCreating(true)
  }

  const handleFormClose = () => {
    setEditingProvider(null)
    setIsCreating(false)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">LLM Providers</h2>
        <Button onClick={handleCreate}>Add Provider</Button>
      </div>

      {(isCreating || editingProvider) && (
        <ProviderConfigForm
          provider={editingProvider}
          onClose={handleFormClose}
        />
      )}

      <Accordion type="multiple" className="space-y-2">
        {providers.map((provider) => (
          <AccordionItem
            key={provider.id}
            value={provider.id}
            className="border rounded-lg px-4"
          >
            <AccordionTrigger className="hover:no-underline">
              <div className="flex items-center justify-between w-full pr-4">
                <div className="flex items-center gap-4">
                  <Switch
                    checked={provider.enabled}
                    onCheckedChange={() => handleToggle(provider)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="text-left">
                    <h3 className="font-semibold">{provider.label}</h3>
                    <p className="text-sm text-muted-foreground">
                      {provider.provider} • {provider.models?.length || 0} models
                    </p>
                  </div>
                </div>
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => syncMutation.mutate(provider.id)}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshCw className={`h-4 w-4 mr-1 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                    {syncMutation.isPending ? 'Syncing...' : 'Sync'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(provider)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      if (confirm('Are you sure you want to delete this provider?')) {
                        deleteMutation.mutate(provider.id)
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-2 pt-2">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="font-semibold">Name:</span> {provider.name}
                  </div>
                  <div>
                    <span className="font-semibold">Provider:</span> {provider.provider}
                  </div>
                  {provider.baseUrl && (
                    <div className="col-span-2">
                      <span className="font-semibold">Base URL:</span> {provider.baseUrl}
                    </div>
                  )}
                  {provider.description && (
                    <div className="col-span-2">
                      <span className="font-semibold">Description:</span> {provider.description}
                    </div>
                  )}
                </div>
                {provider.models && provider.models.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Models</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                      {provider.models.map((model) => {
                        const disabled = model.config?.enabled === false
                        const contextLength =
                          model.config?.contextLength ?? model.contextLength
                        const customized = Boolean(
                          model.config?.overrideFeatures ||
                            model.config?.contextLength
                        )
                        return (
                          <button
                            type="button"
                            key={model.id}
                            onClick={() => setConfiguringModel(model)}
                            className={`group flex items-center justify-between gap-2 text-left text-sm p-2 bg-muted rounded cursor-pointer hover:bg-accent ${disabled ? 'opacity-50' : ''}`}
                            title="Configure model"
                          >
                            <span className="min-w-0 truncate">
                              {model.label}{' '}
                              <span className="text-muted-foreground">({model.code})</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                              {disabled ? <span>Disabled</span> : null}
                              {customized ? <span>Custom</span> : null}
                              {contextLength ? (
                                <span>{Math.round(contextLength / 1000)}k</span>
                              ) : null}
                              <Settings2Icon className="size-3.5 opacity-60 group-hover:opacity-100" />
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <ModelConfigDialog
        model={configuringModel}
        onClose={() => setConfiguringModel(null)}
      />

      {providers.length === 0 && !isCreating && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              No providers configured yet. Click "Add Provider" to get started.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
