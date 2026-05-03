import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  requestGet,
  requestPost,
  requestPut,
  requestDelete,
} from './requestHelper'
import type {
  RequestPostProps,
  RequestPutProps,
  RequestDeleteProps,
} from './requestHelper'

// Query keys for better cache management
export const queryKeys = {
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  chatsSidebar: ['chats', 'sidebar'] as const,
  chat: (chatId: string) => ['chats', chatId] as const,
  prompts: ['prompts'] as const,
  profile: ['profile'] as const,
  settings: ['settings'] as const,
  search: (query: string) => ['search', query] as const,
} as const

// Projects hooks
export const useProjects = () => {
  return useQuery({
    queryKey: queryKeys.projects,
    queryFn: () => requestGet({ path: '/projects' }),
  })
}

export const useCreateProject = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: any) => requestPost({ path: '/projects', data }),
    onSuccess: (newProject) => {
      // Optimistically update the projects list
      queryClient.setQueryData(queryKeys.projects, (oldData: any[] = []) => {
        return [newProject, ...oldData]
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatsSidebar })
    },
    onError: (error) => {
      // Optionally revert optimistic update on error
      console.error('Failed to create project:', error)
    },
  })
}

export const useUpdateProject = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      requestPut({ path: `/projects?projectId=${id}`, data }),
    onSuccess: (updatedProject, { id }) => {
      // Update the specific project in cache
      queryClient.setQueryData(queryKeys.project(id), updatedProject)

      // Update the project in the projects list
      queryClient.setQueryData(queryKeys.projects, (oldData: any[] = []) => {
        return oldData.map((project) =>
          project.id === id ? updatedProject : project
        )
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatsSidebar })
    },
  })
}

export const useDeleteProject = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      requestDelete({ path: `/projects?projectId=${id}` }),
    onSuccess: (_, id) => {
      // Remove from projects list
      queryClient.setQueryData(queryKeys.projects, (oldData: any[] = []) => {
        return oldData.filter((project) => project.id !== id)
      })

      // Remove individual project cache
      queryClient.removeQueries({ queryKey: queryKeys.project(id) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.chatsSidebar })
    },
  })
}

export const usePrompts = () => {
  return useQuery({
    queryKey: queryKeys.prompts,
    queryFn: () => requestGet({ path: '/prompts' }),
  })
}

export const useCreatePrompt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: any) => requestPost({ path: '/prompts', data }),
    onSuccess: () => {
      // Invalidate and refetch prompts
      queryClient.invalidateQueries({ queryKey: queryKeys.prompts })
    },
  })
}

export const useUpdatePrompt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      requestPut({ path: '/prompts', data: { id, ...data } }),
    onSuccess: () => {
      // Invalidate and refetch prompts
      queryClient.invalidateQueries({ queryKey: queryKeys.prompts })
    },
  })
}

export const useDeletePrompt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      requestDelete({ path: `/prompts?promptId=${id}` }),
    onSuccess: () => {
      // Invalidate and refetch prompts
      queryClient.invalidateQueries({ queryKey: queryKeys.prompts })
    },
  })
}

// Profile hooks
export const useUpdateProfile = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: any) => requestPut({ path: '/profile', data }),
    onSuccess: () => {
      // Invalidate profile data
      queryClient.invalidateQueries({ queryKey: queryKeys.profile })
    },
  })
}

// Settings hooks
export const useUpdateSettings = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: any) => requestPut({ path: '/settings', data }),
    onSuccess: () => {
      // Invalidate settings data
      queryClient.invalidateQueries({ queryKey: queryKeys.settings })
    },
  })
}

export const useAvailableForks = (chatId: string) => {
  return useQuery({
    queryKey: ['forks', chatId],
    queryFn: () => requestGet({ path: `/chats/${chatId}/forks` }),
    enabled: !!chatId,
  })
}

// Generic hooks for other API calls
export const useGenericGet = (
  queryKey: readonly unknown[],
  path: string,
  params?: Record<string, string>
) => {
  return useQuery({
    queryKey: [...queryKey, path, params],
    queryFn: () => requestGet({ path, params }),
  })
}

export const useGenericPost = () => {
  return useMutation({
    mutationFn: ({ path, data }: RequestPostProps) =>
      requestPost({ path, data }),
  })
}

export const useGenericPut = () => {
  return useMutation({
    mutationFn: ({ path, data }: RequestPutProps) => requestPut({ path, data }),
  })
}

export const useGenericDelete = () => {
  return useMutation({
    mutationFn: ({ path }: RequestDeleteProps) => requestDelete({ path }),
  })
}

export const useSearch = (query: string) => {
  return useQuery({
    queryKey: queryKeys.search(query),
    queryFn: () => requestGet({ path: '/search', params: { q: query } }),
    enabled: query.trim().length > 0,
  })
}
