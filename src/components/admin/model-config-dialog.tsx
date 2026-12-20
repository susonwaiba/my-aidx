import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { apiRequest } from '@/lib/api'
import { useWebSocketContext } from '@/context/web-socket'
import {
  CONFIGURABLE_MODEL_FEATURES,
  MODEL_FEATURE_LABELS,
  isConfigurableModelFeature,
} from '@/lib/model-features'

export interface ProviderModelConfig {
  enabled: boolean
  overrideFeatures: boolean
  features: string[]
  contextLength: number | null
}

export interface ProviderModel {
  id: string
  code: string
  label: string
  features: string[]
  contextLength: number | null
  metadataSource?: string | null
  config: ProviderModelConfig | null
}

const METADATA_SOURCE_LABELS: Record<string, string> = {
  provider: "the provider's API",
  manual: 'the manual model list in provider settings',
  'models.dev': 'models.dev',
  guess: 'a guess from the model name',
}

function metadataSourceLabel(source?: string | null): string {
  return (
    (source && METADATA_SOURCE_LABELS[source]) ?? 'a guess from the model name'
  )
}

const formSchema = z.object({
  enabled: z.boolean(),
  overrideFeatures: z.boolean(),
  features: z.array(z.enum(CONFIGURABLE_MODEL_FEATURES)),
  contextLength: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[1-9]\d*$/.test(v), {
      message: 'Enter a whole number of tokens, or leave empty',
    }),
})

type FormValues = z.infer<typeof formSchema>

function defaultValues(model: ProviderModel): FormValues {
  const config = model.config
  const features = config?.overrideFeatures ? config.features : model.features
  return {
    enabled: config?.enabled ?? true,
    overrideFeatures: config?.overrideFeatures ?? false,
    features: features.filter(isConfigurableModelFeature),
    contextLength: config?.contextLength ? String(config.contextLength) : '',
  }
}

interface ModelConfigDialogProps {
  model: ProviderModel | null
  onClose: () => void
}

export function ModelConfigDialog({ model, onClose }: ModelConfigDialogProps) {
  const queryClient = useQueryClient()
  const { refreshConfig } = useWebSocketContext()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: model ? defaultValues(model) : undefined,
  })
  const overrideFeatures = useWatch({
    control: form.control,
    name: 'overrideFeatures',
  })

  useEffect(() => {
    if (model) {
      form.reset(defaultValues(model))
    }
  }, [model, form])

  const onSaved = (message: string) => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] })
    refreshConfig()
    toast.success(message)
    onClose()
  }

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!model) {
        return
      }
      const res = await apiRequest('/api/admin/model-configs', {
        method: 'PUT',
        body: JSON.stringify({
          modelId: model.id,
          enabled: values.enabled,
          overrideFeatures: values.overrideFeatures,
          features: values.features,
          contextLength: values.contextLength
            ? Number(values.contextLength)
            : null,
        }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `Request failed (${res.status})`)
      }
    },
    onSuccess: () => onSaved('Model config saved'),
    onError: (error: Error) => toast.error(`Save failed: ${error.message}`),
  })

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!model) {
        return
      }
      const res = await apiRequest(
        `/api/admin/model-configs?modelId=${encodeURIComponent(model.id)}`,
        { method: 'DELETE' }
      )
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`)
      }
    },
    onSuccess: () => onSaved('Model reset to synced values'),
    onError: (error: Error) => toast.error(`Reset failed: ${error.message}`),
  })

  const isPending = saveMutation.isPending || resetMutation.isPending

  return (
    <Dialog open={model !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{model?.label}</DialogTitle>
          <DialogDescription className="font-mono text-xs">
            {model?.code}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              saveMutation.mutate(values)
            )}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <FormLabel>Enabled</FormLabel>
                    <FormDescription>
                      Disabled models are hidden from the model picker.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contextLength"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Context length (tokens)</FormLabel>
                  <FormControl>
                    <Input
                      inputMode="numeric"
                      placeholder={
                        model?.contextLength
                          ? `${model.contextLength} (synced)`
                          : 'Synced value'
                      }
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Leave empty to use the synced value (from{' '}
                    {metadataSourceLabel(model?.metadataSource)}). A value set
                    here is sent to Ollama as num_ctx; informational for other
                    providers.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
              <FormField
                control={form.control}
                name="overrideFeatures"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <FormLabel>Override features</FormLabel>
                      <FormDescription>
                        Off: use the features from sync, which came from{' '}
                        {metadataSourceLabel(model?.metadataSource)}.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="features"
                render={({ field }) => (
                  <FormItem>
                    <div className="grid grid-cols-2 gap-2">
                      {CONFIGURABLE_MODEL_FEATURES.map((feature) => {
                        const checked = field.value.includes(feature)
                        return (
                          <label
                            key={feature}
                            className="flex items-center gap-2 text-sm aria-disabled:opacity-50"
                            aria-disabled={!overrideFeatures}
                          >
                            <Checkbox
                              checked={checked}
                              disabled={!overrideFeatures}
                              onCheckedChange={(next) =>
                                field.onChange(
                                  next === true
                                    ? [...field.value, feature]
                                    : field.value.filter((f) => f !== feature)
                                )
                              }
                            />
                            {MODEL_FEATURE_LABELS[feature]}
                          </label>
                        )
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                disabled={isPending || !model?.config}
                onClick={() => resetMutation.mutate()}
              >
                Reset to synced
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {saveMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
