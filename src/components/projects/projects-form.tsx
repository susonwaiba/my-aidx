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
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ProjectFormSchema, projectFormSchema } from '@/lib/zod/project-schema'
import { ProjectType } from '@/lib/project-type'
import { cn } from '@/lib/utils'

interface ProjectsFormProps {
  onSubmit: (data: ProjectFormSchema) => void
  isPending?: boolean
  formData?: ProjectFormSchema
  onCancel?: () => void
  showButtons?: boolean
  buttonsWrapperClassName?: string
}

export function ProjectsForm({
  onSubmit,
  isPending = false,
  formData,
  onCancel,
  showButtons = true,
  buttonsWrapperClassName,
}: ProjectsFormProps) {
  const form = useForm<ProjectFormSchema>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: formData
      ? {
          ...formData,
          type: formData.type ?? ProjectType.DEFAULT,
          enableFileAgentsMd: formData.enableFileAgentsMd ?? false,
        }
      : {
          name: '',
          projectPath: '',
          description: '',
          systemPrompt: '',
          type: ProjectType.DEFAULT,
          enableFileAgentsMd: false,
        },
  })

  // Watch the type field to use in conditional rendering
  const currentType = form.watch('type') as ProjectType

  return (
    <Form {...form}>
      <form
        id="projects-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-6"
      >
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
                  <SelectTrigger className="w-full">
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
                  <SelectItem value={ProjectType.LOCAL}>
                    Local — System directory path
                  </SelectItem>
                  <SelectItem value={ProjectType.CODE}>
                    Code — System directory path
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Default projects use your system prompt only. Docker projects
                enable the dev container, terminal, and workspace tools. Local
                projects use an absolute path to a system directory.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {(currentType === ProjectType.LOCAL ||
          currentType === ProjectType.CODE) && (
          <FormField
            control={form.control}
            name="projectPath"
            defaultValue={formData?.projectPath ?? ''}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Project path</FormLabel>
                <FormControl>
                  <Input
                    placeholder="/path/to/project"
                    {...field}
                    disabled={isPending}
                  />
                </FormControl>
                <FormDescription>
                  The absolute path to your project directory on the system.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {currentType === ProjectType.LOCAL && (
          <FormField
            control={form.control}
            name="enableFileAgentsMd"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">
                    Enable file AGENTS.md
                  </FormLabel>
                  <FormDescription>
                    When on, the contents of{' '}
                    <code className="text-xs">AGENTS.md</code> at the project
                    path are appended to the model system prompt for this
                    project.
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isPending}
                    aria-label="Enable AGENTS.md in context"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        )}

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

        {showButtons && (
          <div className={cn('flex gap-4', buttonsWrapperClassName)}>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? 'Saving...'
                : formData
                  ? 'Update Project'
                  : 'Create Project'}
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
