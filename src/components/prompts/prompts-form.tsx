import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import { PromptFormSchema, promptFormSchema } from '@/lib/zod/prompt-schema'

interface PromptsFormProps {
  onSubmit: (data: PromptFormSchema) => void
  isPending?: boolean
  formData?: PromptFormSchema
  onCancel?: () => void
  showButtons?: boolean
}

export function PromptsForm({
  onSubmit,
  isPending = false,
  formData,
  onCancel,
  showButtons = true,
}: PromptsFormProps) {
  const form = useForm<PromptFormSchema>({
    resolver: zodResolver(promptFormSchema),
    defaultValues: formData || {
      title: '',
      content: '',
    },
  })

  return (
    <Form {...form}>
      <form
        id="prompts-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-6"
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter prompt title"
                  {...field}
                  disabled={isPending}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Content</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Enter prompt content"
                  className="min-h-[200px]"
                  {...field}
                  disabled={isPending}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {showButtons && (
          <div className="flex gap-4">
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : formData ? 'Update Prompt' : 'Create Prompt'}
            </Button>
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </form>
    </Form>
  )
} 