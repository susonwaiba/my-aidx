import type { Chat, Project } from '@generated/prisma'
import type { ProjectFileListPayload } from '@/lib/project-file-list'
import {
  filterExtraPageAppend,
  pruneExtrasForSnapshot,
  replaceChatInSidebarExtras,
  type ChatSidebarExtrasState,
} from '@/lib/chat-sidebar-utils'
import { queryKeys } from '@/lib/query-hooks'
import type { SidebarChatsMorePayload } from '@/shared/websocket'
import type { ChatSidebarSnapshot } from '@/types/chat-sidebar'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

export interface ChatSidebarContextValue {
  /** True until the first `recent_chats` payload fills the sidebar query cache (WebSocket). */
  isLoading: boolean
  selectedChat: Chat | undefined
  setSelectedChat: (data: Chat | undefined) => void

  selectedProject?: Partial<Project>
  setSelectedProject: (project: Partial<Project> | undefined) => void

  /** Latest synced file index per project (LOCAL/CODE); for autocomplete, etc. */
  projectFileListByProjectId: Readonly<Record<string, ProjectFileListPayload>>
  setProjectFileListData: (
    projectId: string,
    fileList: ProjectFileListPayload
  ) => void

  /** Chats loaded after the initial snapshot bucket (per project / no-project). */
  sidebarExtras: ChatSidebarExtrasState
  /**
   * Merges a `sidebar_chats_more` page into extras. Returns how many new rows were appended.
   */
  applySidebarChatsMoreResult: (payload: SidebarChatsMorePayload) => number
  /** Updates a chat row inside extras (e.g. `update_chat` for a paginated-only row). */
  upsertChatInSidebarExtras: (chat: Chat) => void
}

export const initialChatSidebarContextValue: ChatSidebarContextValue = {
  isLoading: true,
  selectedChat: undefined,
  setSelectedChat: () => {},
  selectedProject: undefined,
  setSelectedProject: () => {},
  projectFileListByProjectId: {},
  setProjectFileListData: () => {},
  sidebarExtras: { byProjectId: {}, noProject: [] },
  applySidebarChatsMoreResult: () => 0,
  upsertChatInSidebarExtras: () => {},
}

export const ChatSidebarContext = createContext<ChatSidebarContextValue>(
  initialChatSidebarContextValue
)

export interface ChatSidebarContextProviderProps {
  children?: React.ReactNode | React.ReactNode[]
}
export function ChatSidebarContextProvider({
  children,
}: ChatSidebarContextProviderProps) {
  const queryClient = useQueryClient()
  const { data: sidebarSnapshot } = useQuery({
    queryKey: queryKeys.chatsSidebar,
    enabled: false,
  })
  const isLoading = sidebarSnapshot === undefined

  const [selectedProject, setSelectedProjectState] = useState<
    Partial<Project> | undefined
  >()
  const [projectFileListByProjectId, setProjectFileListByProjectId] = useState<
    Record<string, ProjectFileListPayload>
  >({})

  const [sidebarExtras, setSidebarExtras] = useState<ChatSidebarExtrasState>({
    byProjectId: {},
    noProject: [],
  })

  const setProjectFileListData = useCallback(
    (projectId: string, fileList: ProjectFileListPayload) => {
      setProjectFileListByProjectId((prev) => ({
        ...prev,
        [projectId]: fileList,
      }))
      setSelectedProjectState((prev) => {
        if (!prev || prev.id !== projectId) {
          return prev
        }
        return { ...prev, fileList: fileList as unknown as typeof prev.fileList }
      })
    },
    []
  )
  const [selectedChat, setSelectedChat] = useState(
    initialChatSidebarContextValue.selectedChat
  )

  useEffect(() => {
    if (!sidebarSnapshot) {
      return
    }
    setSidebarExtras((prev) =>
      pruneExtrasForSnapshot(sidebarSnapshot as ChatSidebarSnapshot, prev)
    )
  }, [sidebarSnapshot])

  const applySidebarChatsMoreResult = useCallback(
    (payload: SidebarChatsMorePayload): number => {
      const snapshot = queryClient.getQueryData(queryKeys.chatsSidebar) as
        | ChatSidebarSnapshot
        | undefined
      if (!snapshot) {
        return 0
      }
      const projectId = payload.projectId
      let appendedCount = 0
      setSidebarExtras((prev) => {
        const currentExtras =
          projectId === null
            ? prev.noProject
            : (prev.byProjectId[projectId] ?? [])
        const batch = filterExtraPageAppend(
          snapshot,
          projectId,
          currentExtras,
          payload.items
        )
        appendedCount = batch.length
        if (batch.length === 0) {
          return prev
        }
        if (projectId === null) {
          return {
            ...prev,
            noProject: [...prev.noProject, ...batch],
          }
        }
        return {
          ...prev,
          byProjectId: {
            ...prev.byProjectId,
            [projectId]: [...(prev.byProjectId[projectId] ?? []), ...batch],
          },
        }
      })
      return appendedCount
    },
    [queryClient]
  )

  const upsertChatInSidebarExtras = useCallback((chat: Chat) => {
    setSidebarExtras((prev) => replaceChatInSidebarExtras(prev, chat))
  }, [])

  return (
    <ChatSidebarContext.Provider
      value={{
        isLoading,
        selectedChat,
        setSelectedChat,
        selectedProject,
        setSelectedProject: setSelectedProjectState,
        projectFileListByProjectId,
        setProjectFileListData,
        sidebarExtras,
        applySidebarChatsMoreResult,
        upsertChatInSidebarExtras,
      }}
    >
      {children}
    </ChatSidebarContext.Provider>
  )
}

export function useChatSidebarContext() {
  const context = useContext(ChatSidebarContext)
  if (!context) {
    throw new Error(
      'useChatSidebarContext must be used within a ChatSidebarContextProvider'
    )
  }
  return context
}

/**
 * Resolved file list for autocomplete: prefers WebSocket-synced payload, then `selectedProject.fileList` from API.
 */
export function useProjectFileList(
  projectId: string | undefined
): ProjectFileListPayload | undefined {
  const { projectFileListByProjectId, selectedProject } = useChatSidebarContext()
  if (!projectId) {
    return undefined
  }
  const synced = projectFileListByProjectId[projectId]
  if (synced) {
    return synced
  }
  if (selectedProject?.id === projectId && selectedProject.fileList != null) {
    return selectedProject.fileList as unknown as ProjectFileListPayload
  }
  return undefined
}
