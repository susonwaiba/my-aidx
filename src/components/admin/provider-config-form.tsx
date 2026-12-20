import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { useMutation } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api'
import { manualModels, stringSetting } from '@/lib/model-settings'
import type { ProviderConfig } from './provider-config-list'
import { Info } from 'lucide-react'

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI', description: 'GPT-4, GPT-4o, GPT-4o mini', fields: ['apiKey', 'baseUrl', 'orgId'] },
  { value: 'anthropic', label: 'Anthropic', description: 'Claude 3.5, Claude 3', fields: ['apiKey', 'orgId'] },
  { value: 'ollama', label: 'Ollama (Local)', description: 'Local LLM server', fields: ['baseUrl'] },
  { value: 'ollama-remote', label: 'Ollama Remote', description: 'Remote Ollama with Bearer Token', fields: ['baseUrl', 'bearerToken'] },
  { value: 'nvidia', label: 'NVIDIA', description: 'NVIDIA NIM endpoints', fields: ['apiKey', 'baseUrl'] },
  { value: 'gemini', label: 'Google Gemini', description: 'Gemini models', fields: ['apiKey', 'baseUrl'] },
  { value: 'mistral', label: 'Mistral', description: 'Mistral AI models', fields: ['apiKey', 'baseUrl'] },
  { value: 'groq', label: 'Groq', description: 'Groq fast inference', fields: ['apiKey', 'baseUrl'] },
  { value: 'openrouter', label: 'OpenRouter', description: 'Unified API for many LLMs', fields: ['apiKey', 'baseUrl'] },
  { value: 'azure', label: 'Azure OpenAI', description: 'Microsoft Azure OpenAI', fields: ['apiKey', 'baseUrl', 'apiVersion'] },
  { value: 'openai-compatible', label: 'Custom OpenAI-compatible', description: 'Any OpenAI-compatible endpoint', fields: ['apiKey', 'baseUrl'] },
] satisfies ReadonlyArray<{
  value: string
  label: string
  description: string
  fields: readonly string[]
}>

const formSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  label: z.string().min(1, 'Label is required'),
  description: z.string().optional(),
  provider: z.string().min(1, 'Provider is required'),
  apiKey: z.string().optional(),
  bearerToken: z.string().optional(),
  baseUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
  orgId: z.string().optional(),
  apiVersion: z.string().optional(),
  modelsJson: z.string().optional(),
})

export function ProviderConfigForm({
  provider,
  onClose,
}: {
  provider?: ProviderConfig | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const isEditing = !!provider

  const [selectedProvider, setSelectedProvider] = useState<string>(provider?.provider || '')

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: provider?.name || '',
      label: provider?.label || '',
      description: provider?.description || '',
      provider: provider?.provider || '',
      apiKey: '',
      bearerToken: '',
      baseUrl: provider?.baseUrl || '',
      orgId: provider?.orgId || '',
      apiVersion: stringSetting(provider?.settings ?? {}, 'apiVersion'),
      modelsJson: JSON.stringify(manualModels(provider?.settings ?? {}), null, 2),
    },
  })

  useEffect(() => {
    if (selectedProvider) {
      form.setValue('provider', selectedProvider)
    }
  }, [selectedProvider, form])

  const selectedProviderConfig = PROVIDERS.find(p => p.value === selectedProvider)

  const mutation = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema>) => {
      const body: Record<string, unknown> = { ...values }
      delete body.modelsJson
      delete body.apiVersion
      if (!body.apiKey) {
        delete body.apiKey
      }
      if (!body.bearerToken) {
        delete body.bearerToken
      }
      if (!body.baseUrl) {
        delete body.baseUrl
      }
      if (!body.orgId) {
        delete body.orgId
      }

      let models: unknown[] = []
      if (values.modelsJson?.trim()) {
        try {
          const parsed: unknown = JSON.parse(values.modelsJson)
          if (!Array.isArray(parsed)) {
            throw new Error('Models must be a JSON array')
          }
          models = parsed
        } catch {
          throw new Error('Models must be a JSON array of { code, label, contextLength }')
        }
      }

      const settings: Record<string, unknown> = { ...(provider?.settings ?? {}) }
      if (values.apiVersion?.trim()) {
        settings.apiVersion = values.apiVersion.trim()
      } else {
        delete settings.apiVersion
      }
      if (models.length > 0) {
        settings.models = models
      } else {
        delete settings.models
      }
      body.settings = settings

      if (isEditing && provider) {
        await apiRequest(`/api/admin/providers?id=${provider.id}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        })
      } else {
        await apiRequest('/api/admin/providers', {
          method: 'POST',
          body: JSON.stringify(body),
        })
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
      onClose()
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    mutation.mutate(values)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isEditing ? 'Edit Provider' : 'Add New Provider'}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Config Name</FormLabel>
                    <FormControl>
                      <Input placeholder="openai-prod" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="label"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Display Label</FormLabel>
                    <FormControl>
                      <Input placeholder="OpenAI Production" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Provider</FormLabel>
                  <Select
                    onValueChange={(value) => {
                      field.onChange(value)
                      setSelectedProvider(value)
                    }}
                    defaultValue={field.value}
                    value={selectedProvider}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a provider" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PROVIDERS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          <div className="flex flex-col">
                            <span>{p.label}</span>
                            <span className="text-xs text-muted-foreground">{p.description}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Brief description of this provider config" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedProvider && (
              <>
                <Separator />
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Info className="h-4 w-4" />
                    Configuration for {selectedProviderConfig?.label}
                  </div>

                  {selectedProviderConfig?.fields.includes('apiKey') && (
                    <FormField
                      control={form.control}
                      name="apiKey"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            API Key
                            {isEditing && <span className="text-muted-foreground font-normal ml-2">(leave blank to keep current)</span>}
                          </FormLabel>
                          <FormControl>
                            <Input type="password" placeholder={isEditing ? '••••••••' : 'sk-...'} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {selectedProviderConfig?.fields.includes('baseUrl') && (
                    <FormField
                      control={form.control}
                      name="baseUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Base URL
                            {selectedProvider === 'ollama' && <span className="text-red-500 ml-1">*</span>}
                          </FormLabel>
                          <FormControl>
                            <Input 
                              placeholder={
                                selectedProvider === 'ollama' 
                                  ? 'http://localhost:11434' 
                                  : selectedProvider === 'ollama-remote'
                                  ? 'https://your-ollama-server.com'
                                  : selectedProvider === 'azure'
                                  ? 'https://your-resource.openai.azure.com'
                                  : 'https://api.openai.com/v1'
                              } 
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {selectedProviderConfig?.fields.includes('bearerToken') && (
                    <FormField
                      control={form.control}
                      name="bearerToken"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Bearer Token
                            {isEditing && <span className="text-muted-foreground font-normal ml-2">(leave blank to keep current)</span>}
                          </FormLabel>
                          <FormControl>
                            <Input type="password" placeholder={isEditing ? '••••••••' : 'Enter bearer token'} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {selectedProviderConfig?.fields.includes('orgId') && (
                    <FormField
                      control={form.control}
                      name="orgId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organization ID (optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="org-..." {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  {selectedProviderConfig?.fields.includes('apiVersion') && (
                    <FormField
                      control={form.control}
                      name="apiVersion"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>API Version</FormLabel>
                          <FormControl>
                            <Input placeholder="2024-02-15-preview" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="modelsJson"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Model catalog (optional JSON)</FormLabel>
                        <FormControl>
                          <Textarea
                            rows={5}
                            placeholder={
                              '[{"code":"gpt-4o","label":"GPT-4o","contextLength":128000}]'
                            }
                            {...field}
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Leave empty to fetch models from the provider API. Use this for
                          Azure OpenAI or custom endpoints without a listing API.
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </>
            )}

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={mutation.isPending || !selectedProvider}>
                {mutation.isPending ? 'Saving...' : isEditing ? 'Update Provider' : 'Add Provider'}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}