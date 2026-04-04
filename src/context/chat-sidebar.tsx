import type { Chat, Project } from '@generated/prisma'
import type { ProjectFileListPayload } from '@/lib/project-file-list'
import { createContext, useCallback, useContext, useState } from 'react'

export interface ChatSidebarContextValue {
  isLoading: boolean
  selectedChat: Chat | undefined
  setSelectedChat: (data: Chat | undefined) => void
  recentChats: {
    items: any[]
    rowCount: number
  }
  setRecentChats: (data: { items: any[]; rowCount: number }) => void

  prependRecentChat: (message: any) => void

  selectedProject?: Partial<Project>
  setSelectedProject: (project: Partial<Project> | undefined) => void
  updateChatData: (chat: Chat) => void

  /** Latest synced file index per project (LOCAL/CODE); for autocomplete, etc. */
  projectFileListByProjectId: Readonly<Record<string, ProjectFileListPayload>>
  setProjectFileListData: (
    projectId: string,
    fileList: ProjectFileListPayload
  ) => void
}

export const initialChatSidebarContextValue: ChatSidebarContextValue = {
  isLoading: true,
  selectedChat: undefined,
  setSelectedChat: (data: Chat | undefined) => {},
  recentChats: { items: [], rowCount: 0 },
  setRecentChats: (data: any) => {},

  prependRecentChat: (message: any) => {},

  selectedProject: undefined,
  setSelectedProject: (project: Partial<Project> | undefined) => {},
  updateChatData: (chat: Chat) => {},
  projectFileListByProjectId: {},
  setProjectFileListData: () => {},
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
  const [isLoading, setIsLoading] = useState(
    initialChatSidebarContextValue.isLoading
  )
  const [selectedProject, setSelectedProjectState] = useState<
    Partial<Project> | undefined
  >()
  const [projectFileListByProjectId, setProjectFileListByProjectId] = useState<
    Record<string, ProjectFileListPayload>
  >({})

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
        return { ...prev, fileList }
      })
    },
    []
  )
  const [selectedChat, setSelectedChat] = useState(
    initialChatSidebarContextValue.selectedChat
  )
  const [recentChats, setRecentChats] = useState(
    initialChatSidebarContextValue.recentChats
  )

  const handleSetRecentChats = (val: any) => {
    setRecentChats(val)
    setIsLoading(false)
  }

  const prependRecentChat = (message: any) => {
    setRecentChats((prev) => {
      const newItems = [message, ...prev.items]
      return {
        items: newItems,
        rowCount: prev.rowCount + 1,
      }
    })
  }

  const updateChatData = (chat: Chat) => {
    setRecentChats((prev) => {
      const newRecentChats = { ...prev }
      const index = newRecentChats.items.findIndex((val) => val.id === chat.id)
      if (index > -1) {
        newRecentChats.items[index] = chat
      }
      return newRecentChats
    })

    // Keep the selected chat in sync so components that
    // rely on it (like inputs and headers) see the
    // latest per-chat state such as `isGenerating`.
    setSelectedChat((prev) => {
      if (prev && prev.id === chat.id) {
        return chat
      }
      return prev
    })
  }

  return (
    <ChatSidebarContext.Provider
      value={{
        isLoading,
        selectedChat,
        setSelectedChat,
        recentChats,
        setRecentChats: handleSetRecentChats,
        prependRecentChat,
        selectedProject,
        setSelectedProject: setSelectedProjectState,
        updateChatData,
        projectFileListByProjectId,
        setProjectFileListData,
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
    return selectedProject.fileList as ProjectFileListPayload
  }
  return undefined
}
