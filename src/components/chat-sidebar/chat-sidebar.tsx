import type { Chat } from '@generated/prisma'
import {
  FolderIcon,
  SearchIcon,
  MessageCirclePlusIcon,
  MessageCircleIcon,
  WrenchIcon,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { Link, useLocation } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useChatSidebarContext } from '@/context/chat-sidebar'
import { useChatSessionContext } from '@/context/chat-session'
import { useWebSocketContext } from '@/context/web-socket'
import { mergeSnapshotWithExtras } from '@/lib/chat-sidebar-utils'
import { useSidebarChats } from '@/lib/query-hooks'
import {
  SIDEBAR_LOAD_MORE_PAGE_SIZE,
  type ChatSidebarSnapshot,
} from '@/types/chat-sidebar'
import { ChatSidebarItem } from './chat-sidebar-item'

const NO_PROJECT_KEY = '__no_project__'

export function ChatSidebar() {
  const { data } = useSidebarChats()
  const {
    isLoading,
    selectedProject,
    setSelectedChat,
    sidebarExtras: extras,
  } = useChatSidebarContext()
  const { fetchSidebarChatsMore } = useWebSocketContext()
  const { setIsGenerating } = useChatSessionContext()
  const location = useLocation()
  const { state: sidebarState } = useSidebar()

  const [revealBySection, setRevealBySection] = useState<
    Record<string, number>
  >({})
  const [loadMoreLoadingKey, setLoadMoreLoadingKey] = useState<string | null>(
    null
  )

  const snapshot = data as ChatSidebarSnapshot | undefined
  const uiPageSize = snapshot?.uiPageSize ?? 3

  const loadMoreFromWs = useCallback(
    async (
      projectId: string | null,
      sectionKey: string,
      args: { skip: number; revealBase: number }
    ) => {
      const loadingKey = projectId ?? NO_PROJECT_KEY
      setLoadMoreLoadingKey(loadingKey)
      try {
        const { appendedCount } = await fetchSidebarChatsMore({
          projectId,
          skip: args.skip,
          limit: SIDEBAR_LOAD_MORE_PAGE_SIZE,
        })
        if (appendedCount > 0) {
          setRevealBySection((prev) => ({
            ...prev,
            [sectionKey]: args.revealBase + appendedCount,
          }))
        }
      } finally {
        setLoadMoreLoadingKey(null)
      }
    },
    [fetchSidebarChatsMore]
  )

  const handleLoadMore = useCallback(
    (
      sectionKey: string,
      merged: Chat[],
      rowCount: number,
      projectId: string | null
    ) => {
      let revealAfter = uiPageSize
      flushSync(() => {
        setRevealBySection((prev) => {
          const currentReveal = prev[sectionKey] ?? uiPageSize
          if (merged.length > currentReveal) {
            const next = Math.min(currentReveal + uiPageSize, merged.length)
            revealAfter = next
            return { ...prev, [sectionKey]: next }
          }
          revealAfter = currentReveal
          return prev
        })
      })
      if (merged.length < rowCount && revealAfter >= merged.length) {
        const revealBase = merged.length
        void loadMoreFromWs(projectId, sectionKey, {
          skip: merged.length,
          revealBase,
        })
      }
    },
    [loadMoreFromWs, uiPageSize]
  )

  const projectById = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>()
    snapshot?.projects.forEach((p) => map.set(p.id, p))
    return map
  }, [snapshot?.projects])

  const renderSection = (
    section: ChatSidebarSnapshot['sectionOrder'][number]
  ) => {
    if (section.kind === 'project') {
      const sectionKey = section.projectId
      const meta = projectById.get(section.projectId)
      const bucket = snapshot?.chatsByProjectId[section.projectId]
      const merged = mergeSnapshotWithExtras(
        bucket?.items ?? [],
        extras.byProjectId[section.projectId] ?? []
      )
      const rowCount = bucket?.rowCount ?? 0
      const targetReveal = revealBySection[sectionKey] ?? uiPageSize
      const shown = merged.slice(0, Math.min(targetReveal, merged.length))
      const showLoadMoreButton =
        merged.length > 0 &&
        (targetReveal < merged.length || merged.length < rowCount)
      const isLoadMoreBusy = loadMoreLoadingKey === sectionKey

      return (
        <SidebarGroup
          key={`project-${section.projectId}`}
          className="pt-0 pb-2"
        >
          <SidebarGroupLabel className="flex items-center justify-between gap-1 w-full">
            <div className="flex items-center gap-2 w-[80%]">
              <FolderIcon className="size-3.5 shrink-0 opacity-70" />
              <Link
                to={`/p/${section.projectId}`}
                className="truncate hover:underline text-sm grow line-clamp-1 text-ellipsis"
                title={meta?.name ?? 'Project'}
              >
                {meta?.name ?? 'Project'}
              </Link>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              title="Edit project"
              asChild
            >
              <Link to={`/p/${section.projectId}/edit`}>
                <WrenchIcon className="size-3.5" />
              </Link>
            </Button>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {merged.length === 0 && rowCount === 0 ? (
                <SidebarMenuItem>
                  <div className="px-2 py-1 text-xs text-muted-foreground">
                    No chats yet
                  </div>
                </SidebarMenuItem>
              ) : shown.length === 0 && rowCount > 0 ? (
                <SidebarMenuItem>
                  <div className="flex flex-col gap-1 px-2 py-1">
                    <span className="text-xs text-muted-foreground">
                      No chats in the recent batch
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start text-muted-foreground text-xs cursor-pointer"
                      disabled={isLoadMoreBusy}
                      onClick={() =>
                        void loadMoreFromWs(section.projectId, sectionKey, {
                          skip: merged.length,
                          revealBase: merged.length,
                        })
                      }
                    >
                      {isLoadMoreBusy ? (
                        <span className="inline-flex items-center gap-2">
                          <Spinner className="size-3.5" />
                          Loading…
                        </span>
                      ) : (
                        'Load more chats'
                      )}
                    </Button>
                  </div>
                </SidebarMenuItem>
              ) : (
                shown.map((chat) => (
                  <ChatSidebarItem
                    key={chat.id}
                    chat={chat}
                    linkProjectId={section.projectId}
                    onSelect={setSelectedChat}
                    setIsGenerating={setIsGenerating}
                  />
                ))
              )}
              {showLoadMoreButton ? (
                <SidebarMenuItem>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-muted-foreground text-xs cursor-pointer"
                    disabled={isLoadMoreBusy}
                    onClick={() =>
                      handleLoadMore(
                        sectionKey,
                        merged,
                        rowCount,
                        section.projectId
                      )
                    }
                  >
                    {isLoadMoreBusy ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner className="size-3.5" />
                        Loading…
                      </span>
                    ) : (
                      'Load more'
                    )}
                  </Button>
                </SidebarMenuItem>
              ) : null}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      )
    }

    const sectionKey = NO_PROJECT_KEY
    const bucket = snapshot?.noProjectChats
    const merged = mergeSnapshotWithExtras(
      bucket?.items ?? [],
      extras.noProject
    )
    const rowCount = bucket?.rowCount ?? 0
    const targetReveal = revealBySection[sectionKey] ?? uiPageSize
    const shown = merged.slice(0, Math.min(targetReveal, merged.length))
    const showLoadMoreButton =
      merged.length > 0 &&
      (targetReveal < merged.length || merged.length < rowCount)
    const isLoadMoreBusy = loadMoreLoadingKey === sectionKey

    return (
      <SidebarGroup key="recent-no-project" className="pt-0 pb-2">
        <SidebarGroupLabel className="flex items-center gap-1">
          <MessageCircleIcon className="size-3.5 shrink-0 opacity-70" />
          <Link
            to={`/`}
            className="truncate hover:underline text-sm"
            title="Recent chats"
          >
            Recent chats
          </Link>
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {merged.length === 0 && rowCount === 0 ? (
              <SidebarMenuItem>
                <div className="px-2 py-1 text-xs text-muted-foreground">
                  No chats yet
                </div>
              </SidebarMenuItem>
            ) : shown.length === 0 && rowCount > 0 ? (
              <SidebarMenuItem>
                <div className="flex flex-col gap-1 px-2 py-1">
                  <span className="text-xs text-muted-foreground">
                    No chats in the recent batch
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-muted-foreground text-xs cursor-pointer"
                    disabled={isLoadMoreBusy}
                    onClick={() =>
                      void loadMoreFromWs(null, NO_PROJECT_KEY, {
                        skip: merged.length,
                        revealBase: merged.length,
                      })
                    }
                  >
                    {isLoadMoreBusy ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner className="size-3.5" />
                        Loading…
                      </span>
                    ) : (
                      'Load more chats'
                    )}
                  </Button>
                </div>
              </SidebarMenuItem>
            ) : (
              shown.map((chat) => (
                <ChatSidebarItem
                  key={chat.id}
                  chat={chat}
                  linkProjectId={undefined}
                  onSelect={setSelectedChat}
                  setIsGenerating={setIsGenerating}
                />
              ))
            )}
            {showLoadMoreButton ? (
              <SidebarMenuItem>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-muted-foreground text-xs cursor-pointer"
                  disabled={isLoadMoreBusy}
                  onClick={() =>
                    handleLoadMore(sectionKey, merged, rowCount, null)
                  }
                >
                  {isLoadMoreBusy ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner className="size-3.5" />
                      Loading…
                    </span>
                  ) : (
                    'Load more'
                  )}
                </Button>
              </SidebarMenuItem>
            ) : null}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    )
  }

  const showEmpty = !isLoading && snapshot && snapshot.totalChatCount === 0

  return (
    <Sidebar>
      <SidebarContent className="gap-0 relative h-[100svh] pb-8">
        <SidebarHeader className="sticky top-0 left-0 bg-sidebar z-10 w-full">
          <div className="flex items-center justify-between">
            <div className="py-2 px-2 font-bold">AI-DX</div>
            {sidebarState === 'expanded' ? (
              <div className="flex items-center gap-1">
                <SidebarTrigger
                  className="h-9 w-9 cursor-pointer"
                  size="icon"
                  title="Toggle sidebar"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Search"
                  className="cursor-pointer"
                  asChild
                >
                  <Link to="/search">
                    <SearchIcon className="w-4 h-4" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="New chat"
                  className="cursor-pointer"
                  asChild
                >
                  <Link to={selectedProject ? `/p/${selectedProject.id}` : `/`}>
                    <MessageCirclePlusIcon className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>
        </SidebarHeader>
        <SidebarGroup className="py-2">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={selectedProject ? `/p/${selectedProject.id}` : `/`}
                    className={`${location.pathname === '/' || (selectedProject && location.pathname === `/p/${selectedProject.id}`) ? 'bg-accent' : ''}`}
                  >
                    <MessageCirclePlusIcon />
                    <span>
                      {selectedProject ? `New chat in project` : `New chat`}
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    to={
                      selectedProject
                        ? `/p/${selectedProject.id}/projects`
                        : '/projects'
                    }
                    className={`${location.pathname === '/projects' ? 'bg-accent' : ''}`}
                  >
                    <FolderIcon />
                    <span>Projects</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {isLoading ? null : showEmpty ? (
          <SidebarGroup className="pt-0 pb-8">
            <SidebarGroupLabel>Chats</SidebarGroupLabel>
            <SidebarGroupContent>
              <div className="px-2 py-1 text-xs text-muted-foreground">
                No chats yet
              </div>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : snapshot ? (
          snapshot.sectionOrder.map((section) => renderSection(section))
        ) : null}
      </SidebarContent>
    </Sidebar>
  )
}
