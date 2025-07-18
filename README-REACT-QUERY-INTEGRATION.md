# React Query Integration

This document describes how TanStack React Query has been integrated with the existing `requestHelper.ts` functions to provide better caching, background updates, and optimistic updates.

## Overview

The integration provides custom React Query hooks that wrap the existing request helper functions (`requestGet`, `requestPost`, `requestPut`, `requestDelete`) to provide:

- **Automatic caching** of API responses
- **Background refetching** when data becomes stale
- **Optimistic updates** for better UX
- **Error handling** with automatic retries
- **Loading states** for better user feedback

## Files Updated

### 1. `src/lib/query-hooks.ts` (New)
Contains all the custom React Query hooks that wrap the request helper functions.

### 2. `src/pages/projects-page/projects-page.tsx`
Updated to use React Query hooks instead of direct API calls.

### 3. `src/pages/account-page/account-page.tsx`
Updated to use React Query hooks for profile, settings, and prompts management.

### 4. `src/pages/login-page/login-page.tsx`
Updated to use React Query for login functionality.

### 5. `src/components/chat-sidebar/chat-sidebar.tsx`
Updated to use React Query for project details fetching.

## Available Hooks

### Projects
- `useProjects()` - Fetch all projects
- `useCreateProject()` - Create a new project with optimistic updates
- `useUpdateProject()` - Update a project with cache invalidation
- `useDeleteProject()` - Delete a project with cache cleanup

### Chats
- `useChats(projectId?)` - Fetch chats for a project
- `useChatMessages(chatId)` - Fetch messages for a specific chat

### Prompts
- `usePrompts()` - Fetch all prompts
- `useCreatePrompt()` - Create a new prompt
- `useUpdatePrompt()` - Update a prompt
- `useDeletePrompt()` - Delete a prompt

### Profile & Settings
- `useUpdateProfile()` - Update user profile
- `useUpdateSettings()` - Update user settings

### Generic Hooks
- `useGenericGet(queryKey, path, params?)` - Generic GET request
- `useGenericPost()` - Generic POST request
- `useGenericPut()` - Generic PUT request
- `useGenericDelete()` - Generic DELETE request

## Query Keys

The integration uses structured query keys for better cache management:

```typescript
export const queryKeys = {
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  chats: (projectId?: string) => ['chats', { projectId }] as const,
  chat: (chatId: string) => ['chats', chatId] as const,
  prompts: ['prompts'] as const,
  profile: ['profile'] as const,
  settings: ['settings'] as const,
} as const
```

## Usage Examples

### Fetching Data
```typescript
// Before
const [projects, setProjects] = useState([])
const [isLoading, setIsLoading] = useState(true)

useEffect(() => {
  const fetchProjects = async () => {
    try {
      const response = await requestGet({ path: '/projects' })
      setProjects(response)
    } catch (error) {
      console.error('Failed to fetch projects:', error)
    } finally {
      setIsLoading(false)
    }
  }
  fetchProjects()
}, [])

// After
const { data: projects = [], isLoading, error } = useProjects()
```

### Mutations with Optimistic Updates
```typescript
// Before
const handleCreateProject = async (data) => {
  setIsPending(true)
  try {
    const response = await requestPost({ path: '/projects', data })
    setProjects(prev => [response, ...prev])
  } catch (error) {
    console.error('Failed to create project:', error)
  } finally {
    setIsPending(false)
  }
}

// After
const createProjectMutation = useCreateProject()

const handleCreateProject = async (data) => {
  try {
    await createProjectMutation.mutateAsync(data)
    // Cache is automatically updated optimistically
  } catch (error) {
    console.error('Failed to create project:', error)
  }
}
```

## Benefits

1. **Automatic Caching**: Responses are cached and reused across components
2. **Background Updates**: Data is automatically refetched when it becomes stale
3. **Optimistic Updates**: UI updates immediately while the request is in flight
4. **Error Handling**: Automatic retries and error states
5. **Loading States**: Built-in loading indicators
6. **Cache Invalidation**: Automatic cache updates when data changes
7. **Type Safety**: Full TypeScript support

## Migration Guide

To migrate existing code to use React Query:

1. **Replace direct API calls** with the appropriate React Query hooks
2. **Remove manual state management** for loading, error, and data states
3. **Use mutation hooks** for create, update, and delete operations
4. **Leverage the built-in loading states** from the hooks
5. **Handle errors** using the error states from the hooks

## Configuration

The React Query client is already configured in `src/lib/tanstack-query.ts` and provided to the app in `src/app.tsx`. The configuration includes:

- Default stale time of 5 minutes
- Automatic background refetching
- Retry logic for failed requests
- DevTools integration for debugging

## Next Steps

1. **Migrate remaining components** that use direct API calls
2. **Add more specific hooks** for other API endpoints
3. **Implement infinite queries** for paginated data
4. **Add prefetching** for better performance
5. **Consider implementing offline support** with React Query's persistence features 