import type { Chat, Project } from '@prisma/client'
import type { ProjectFileListPayload } from '@/lib/project-file-list'
import {
  filterExtraPageAppend,
  pruneExtrasForSidebarData,
  replaceChatInSidebarExtras,
  prependChatToSidebarData,
  upsertChatInSidebarData,
  findChatInSidebarData,
  type ChatSidebarExtrasState,
} from '@/lib/chat-sidebar-utils'
import type { SidebarChatsMorePayload } from '@/shared/websocket'
import type { SidebarData } from '@/types/chat-sidebar'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

export interface ChatSidebarContextValue {
  isLoading: boolean
  sidebarData: SidebarData | undefined
  setSidebarData: (data: SidebarData | undefined) => void
  selectedChat: Chat | undefined
  setSelectedChat: (data: Chat | undefined) => void

  selectedProject?: Partial<Project>
  setSelectedProject: (project: Partial<Project> | undefined) => void

  projectFileListByProjectId: Readonly<Record<string, ProjectFileListPayload>>
  setProjectFileListData: (
    projectId: string,
    fileList: ProjectFileListPayload
  ) => void

  sidebarExtras: ChatSidebarExtrasState
  applySidebarChatsMoreResult: (payload: SidebarChatsMorePayload) => number
  upsertChatInSidebarExtras: (chat: Chat) => void
  updateChat: (chat: Chat) => void
  updateChatTitle: (chatId: string, title: string) => void
  prependChat: (chat: Chat) => void
  removeChat: (chatId: string) => void
  updateSidebarRowCount: (projectId: string | null, rowCount: number) => void
}

export const initialChatSidebarContextValue: ChatSidebarContextValue = {
  isLoading: true,
  sidebarData: undefined,
  setSidebarData: () => {},
  selectedChat: undefined,
  setSelectedChat: () => {},
  selectedProject: undefined,
  setSelectedProject: () => {},
  projectFileListByProjectId: {},
  setProjectFileListData: () => {},
  sidebarExtras: { byProjectId: {}, noProject: [] },
  applySidebarChatsMoreResult: () => 0,
  upsertChatInSidebarExtras: () => {},
  updateChat: () => {},
  updateChatTitle: () => {},
  prependChat: () => {},
  removeChat: () => {},
  updateSidebarRowCount: () => {},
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
  const [sidebarData, setSidebarData] = useState<SidebarData | undefined>(
    undefined
  )
  const isLoading = sidebarData === undefined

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
        return {
          ...prev,
          fileList: fileList as unknown as typeof prev.fileList,
        }
      })
    },
    []
  )
  const [selectedChat, setSelectedChat] = useState(
    initialChatSidebarContextValue.selectedChat
  )

  useEffect(() => {
    if (!sidebarData) {
      return
    }
    setSidebarExtras((prev) => pruneExtrasForSidebarData(sidebarData, prev))
  }, [sidebarData])

  const applySidebarChatsMoreResult = useCallback(
    (payload: SidebarChatsMorePayload): number => {
      if (!sidebarData) {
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
          sidebarData,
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
    [sidebarData]
  )

  const upsertChatInSidebarExtras = useCallback((chat: Chat) => {
    setSidebarExtras((prev) => replaceChatInSidebarExtras(prev, chat))
  }, [])

  const updateChat = useCallback((chat: Chat) => {
    setSidebarData((prev) => {
      if (!prev) return prev
      return upsertChatInSidebarData(prev, chat)
    })
    upsertChatInSidebarExtras(chat)
  }, [upsertChatInSidebarExtras])

  const updateChatTitle = useCallback((chatId: string, title: string) => {
    let updatedChat: Chat | null = null
    setSidebarData((prev) => {
      if (!prev) return prev
      const chat = findChatInSidebarData(prev, chatId)
      if (!chat) return prev
      updatedChat = { ...chat, title } as Chat
      return upsertChatInSidebarData(prev, updatedChat)
    })
    if (updatedChat) {
      upsertChatInSidebarExtras(updatedChat)
    }
  }, [upsertChatInSidebarExtras])

  const prependChat = useCallback((chat: Chat) => {
    setSidebarData((prev) => {
      if (!prev) return prev
      const result = prependChatToSidebarData(prev, chat)
      return result ?? prev
    })
  }, [])

  const removeChat = useCallback((chatId: string) => {
    setSidebarData((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        noProjectChats: {
          ...prev.noProjectChats,
          items: prev.noProjectChats.items.filter((c) => c.id !== chatId),
        },
        chatsByProjectId: Object.fromEntries(
          Object.entries(prev.chatsByProjectId).map(([pid, bucket]) => [
            pid,
            { ...bucket, items: bucket.items.filter((c) => c.id !== chatId) },
          ])
        ),
      }
    })
  }, [])

  const updateSidebarRowCount = useCallback(
    (projectId: string | null, rowCount: number) => {
      setSidebarData((prev) => {
        if (!prev) return prev
        if (projectId === null) {
          return {
            ...prev,
            noProjectChats: { ...prev.noProjectChats, rowCount },
          }
        }
        const bucket = prev.chatsByProjectId[projectId]
        if (!bucket) return prev
        return {
          ...prev,
          chatsByProjectId: {
            ...prev.chatsByProjectId,
            [projectId]: { ...bucket, rowCount },
          },
        }
      })
    },
    []
  )

  return (
    <ChatSidebarContext.Provider
      value={{
        isLoading,
        sidebarData,
        setSidebarData,
        selectedChat,
        setSelectedChat,
        selectedProject,
        setSelectedProject: setSelectedProjectState,
        projectFileListByProjectId,
        setProjectFileListData,
        sidebarExtras,
        applySidebarChatsMoreResult,
        upsertChatInSidebarExtras,
        updateChat,
        updateChatTitle,
        prependChat,
        removeChat,
        updateSidebarRowCount,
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

export function useProjectFileList(
  projectId: string | undefined
): ProjectFileListPayload | undefined {
  const { projectFileListByProjectId, selectedProject } =
    useChatSidebarContext()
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

