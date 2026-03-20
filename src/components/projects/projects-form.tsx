import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ProjectFormSchema, projectFormSchema } from '@/lib/zod/project-schema'
import { ProjectType } from '@/lib/project-type'
import { useEffect } from 'react'

interface ProjectsFormProps {
  onSubmit: (data: ProjectFormSchema) => void
  isPending?: boolean
  formData?: ProjectFormSchema
  onCancel?: () => void
}

export function ProjectsForm({
  onSubmit,
  isPending = false,
  formData,
  onCancel,
}: ProjectsFormProps) {
  const form = useForm<ProjectFormSchema>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: formData
      ? {
          ...formData,
          type: formData.type ?? ProjectType.DEFAULT,
        }
      : {
          name: '',
          description: '',
          systemPrompt: '',
          type: ProjectType.DEFAULT,
        },
  })

  // Reset form when formData changes (for edit mode)
  useEffect(() => {
    if (formData) {
      form.reset({
        ...formData,
        type: formData.type ?? ProjectType.DEFAULT,
      })
    } else {
      // Reset to empty values for create mode
      form.reset({
        name: '',
        description: '',
        systemPrompt: '',
        type: ProjectType.DEFAULT,
      })
    }
  }, [formData, form])

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Enter project name"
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
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Project type</FormLabel>
              <Select
                value={field.value ?? ProjectType.DEFAULT}
                onValueChange={field.onChange}
                disabled={isPending}
              >
                <FormControl>
                  <SelectTrigger className="w-full max-w-md">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={ProjectType.DEFAULT}>
                    Default (system prompt only)
                  </SelectItem>
                  <SelectItem value={ProjectType.DOCKER_CONTAINER_NEXTJS}>
                    Docker — Next.js container
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Default projects use your system prompt only. Docker projects
                enable the dev container, terminal, and workspace tools.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Enter project description (optional)"
                  className="min-h-[100px]"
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
          name="systemPrompt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>System Prompt</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Enter system prompt (optional)"
                  className="min-h-[200px]"
                  {...field}
                  disabled={isPending}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-4">
          <Button type="submit" disabled={isPending}>
            {isPending ? 'Saving...' : formData ? 'Update Project' : 'Create Project'}
          </Button>
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Form>
  )
} 