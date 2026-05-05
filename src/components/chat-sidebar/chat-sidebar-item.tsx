import type { Chat } from '@prisma/client'
import { Link, useLocation } from '@tanstack/react-router'
import {
  ArchiveIcon,
  DotIcon,
  DownloadIcon,
  EllipsisIcon,
  PencilIcon,
  TrashIcon,
} from 'lucide-react'
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui'
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { formatShortestDate } from '@/lib/formatters'
import { Spinner } from '@/components/ui/spinner'
import { useWebSocketContext } from '@/context/web-socket'
import { useState } from 'react'

interface ChatSidebarItemProps {
  chat: Chat
  /** When set, links to `/p/{id}/c/{chat}`; otherwise `/c/{chat}` (no project). */
  linkProjectId?: string
  onSelect: (chat: Chat) => void
  setIsGenerating: (value: boolean) => void
}

export function ChatSidebarItem({
  chat,
  linkProjectId,
  onSelect,
  setIsGenerating,
}: ChatSidebarItemProps) {
  const location = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editTitle, setEditTitle] = useState(chat.title)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const { editChatTitle, deleteChat } = useWebSocketContext()

  const isActive =
    location.pathname === `/c/${chat.id}` ||
    (linkProjectId !== undefined &&
      location.pathname === `/p/${linkProjectId}/c/${chat.id}`)

  const handleEditSubmit = () => {
    if (editTitle.trim() && editTitle !== chat.title) {
      editChatTitle({ chatId: chat.id, title: editTitle.trim() })
    }
    setIsEditDialogOpen(false)
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild>
        <div
          className={`group/sidebar-chat-item !py-0 !pr-0 !gap-1 ${isActive || isMenuOpen ? 'bg-accent' : ''}`}
        >
          {chat.isGenerating ? (
            <Spinner className="size-4 text-muted-foreground" />
          ) : (
            <DotIcon className="size-4 text-muted-foreground stroke-4" />
          )}
          <Link
            className="grow py-1"
            to={
              linkProjectId !== undefined
                ? `/p/${linkProjectId}/c/${chat.id}`
                : `/c/${chat.id}`
            }
            onClick={() => {
              onSelect(chat)
              setIsGenerating(!!chat.isGenerating)
            }}
          >
            <span className="text-xs line-clamp-1">{chat.title}</span>
          </Link>
          <div className="pr-2">
            <div>
              <DropdownMenu
                open={isMenuOpen}
                onOpenChange={setIsMenuOpen}
                modal={false}
              >
                <DropdownMenuTrigger asChild>
                  <button
                    className="border-none bg-transparent dark:bg-transparent cursor-pointer size-6 flex items-center outline-0"
                    title="More"
                  >
                    {isActive ? (
                      <>
                        <div className="px-1">
                          <EllipsisIcon className="size-4" />
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          className={`flex items-center justify-center size-6 ${isMenuOpen ? 'hidden' : 'group-hover/sidebar-chat-item:hidden group-focus/sidebar-chat-item:hidden group-active/sidebar-chat-item:hidden'}`}
                        >
                          <span className="text-xs text-foreground/50">
                            {formatShortestDate(chat.updatedAt)}
                          </span>
                        </div>
                        <div
                          className={`${isMenuOpen ? 'block' : 'hidden group-hover/sidebar-chat-item:block group-focus/sidebar-chat-item:block group-active/sidebar-chat-item:block'} px-1`}
                        >
                          <EllipsisIcon className="size-4" />
                        </div>
                      </>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuPrimitive.Content
                  className="w-40 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                  align="start"
                  sideOffset={4}
                  data-slot="dropdown-menu-content"
                >
                  <DropdownMenuGroup>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <DownloadIcon />
                        Download
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent>
                          <DropdownMenuItem>
                            Export chat (.json)
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            Export text (.txt)
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>
                    <DropdownMenuItem
                      onSelect={(e) => {
                        e.preventDefault()
                        setEditTitle(chat.title)
                        setIsEditDialogOpen(true)
                        setIsMenuOpen(false)
                      }}
                    >
                      <PencilIcon />
                      <span>Edit</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <ArchiveIcon />
                      <span>Archive</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={(e) => {
                        e.preventDefault()
                        setIsDeleteDialogOpen(true)
                        setIsMenuOpen(false)
                      }}
                    >
                      <TrashIcon />
                      <span>Delete</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuPrimitive.Content>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </SidebarMenuButton>
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleEditSubmit()
          }}
        >
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit chat title</DialogTitle>
              <DialogDescription>
                Make changes to your chat title here. Click save when you&apos;re
                done.
              </DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <Label htmlFor="chat-title">Title</Label>
                <Input
                  id="chat-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Chat title"
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button
                type="submit"
                disabled={!editTitle.trim() || editTitle === chat.title}
              >
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </form>
      </Dialog>
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete chat</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{chat.title}&quot;? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                deleteChat(chat.id)
                setIsDeleteDialogOpen(false)
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SidebarMenuItem>
  )
}
