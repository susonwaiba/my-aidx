import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Edit, Trash2, Trash2Icon, Plus } from 'lucide-react'
import { useState } from 'react'
import { PromptsForm } from './prompts-form'
import { PromptFormSchema } from '@/lib/zod/prompt-schema'

interface Prompt {
  id: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
}

interface PromptsListProps {
  prompts: Prompt[]
  onEdit: (id: string, data: PromptFormSchema) => void
  onDelete: (id: string) => void
  onCreate: (data: PromptFormSchema) => void
  isPending?: boolean
}

export function PromptsList({
  prompts,
  onEdit,
  onDelete,
  onCreate,
  isPending = false,
}: PromptsListProps) {
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [deletingPrompt, setDeletingPrompt] = useState<Prompt | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  const handleEdit = (data: PromptFormSchema) => {
    if (editingPrompt) {
      onEdit(editingPrompt.id, data)
      setEditingPrompt(null)
    }
  }

  const handleCreate = (data: PromptFormSchema) => {
    onCreate(data)
    setShowCreateDialog(false)
  }

  const handleDelete = () => {
    if (deletingPrompt) {
      onDelete(deletingPrompt.id)
      setDeletingPrompt(null)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString()
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Prompts</h2>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Create Prompt
        </Button>
      </div>

      {prompts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground mb-4">No prompts found</p>
            <Button onClick={() => setShowCreateDialog(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create your first prompt
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {prompts.map((prompt) => (
            <Card key={prompt.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{prompt.title}</CardTitle>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary">
                        Created: {formatDate(prompt.createdAt)}
                      </Badge>
                      {prompt.updatedAt !== prompt.createdAt && (
                        <Badge variant="outline">
                          Updated: {formatDate(prompt.updatedAt)}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingPrompt(prompt)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeletingPrompt(prompt)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap line-clamp-7">
                  {prompt.content}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0">
          <DialogHeader className="px-6 py-4">
            <DialogTitle>Create New Prompt</DialogTitle>
            <DialogDescription>
              Add a new prompt template to your collection.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="px-6 pb-6">
              <PromptsForm
                onSubmit={handleCreate}
                isPending={isPending}
                showButtons={false}
              />
            </div>
          </ScrollArea>
          <DialogFooter className="mx-0 mb-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" form="prompts-form" disabled={isPending}>
              {isPending ? 'Saving...' : 'Create Prompt'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editingPrompt}
        onOpenChange={() => setEditingPrompt(null)}
      >
        <DialogContent className="sm:max-w-2xl p-0 gap-0">
          <DialogHeader className="px-6 py-4">
            <DialogTitle>Edit Prompt</DialogTitle>
            <DialogDescription>
              Make changes to your prompt template.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="px-6 pb-6">
              {editingPrompt && (
                <PromptsForm
                  onSubmit={handleEdit}
                  isPending={isPending}
                  formData={{
                    title: editingPrompt.title,
                    content: editingPrompt.content,
                  }}
                  showButtons={false}
                />
              )}
            </div>
          </ScrollArea>
          <DialogFooter className="mx-0 mb-0">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" form="prompts-form" disabled={isPending}>
              {isPending ? 'Saving...' : 'Update Prompt'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deletingPrompt}
        onOpenChange={() => setDeletingPrompt(null)}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
              <Trash2Icon />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete prompt?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deletingPrompt?.title}". This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline">Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

