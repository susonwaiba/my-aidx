import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Project, Chat } from '@prisma/client'
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@/components/ui/command'
import { DialogFooter } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { useGlobalSearch } from '@/components/global-search/global-search-context'
import { useSearch } from '@/lib/query-hooks'
import {
  HomeIcon,
  FolderIcon,
  MessageSquareIcon,
  UserIcon,
  SettingsIcon,
  FileTextIcon,
  BookOpenIcon,
  LifeBuoyIcon,
  LogOutIcon,
  CircleHelpIcon,
} from 'lucide-react'

interface SearchResults {
  projects: Project[]
  chats: (Chat & { Project?: { id: string; name: string } | null })[]
}

const NAVIGATION_ITEMS = [
  {
    label: 'New chat',
    icon: HomeIcon,
    action: 'navigate' as const,
    to: '/',
    keywords: ['home', 'new', 'chat', 'start'],
  },
  {
    label: 'Projects',
    icon: FolderIcon,
    action: 'navigate' as const,
    to: '/projects',
    keywords: ['projects', 'workspace'],
  },
  {
    label: 'Profile',
    icon: UserIcon,
    action: 'navigate' as const,
    to: '/account/profile',
    keywords: ['profile', 'account', 'user', 'name'],
  },
  {
    label: 'Settings',
    icon: SettingsIcon,
    action: 'navigate' as const,
    to: '/account/settings',
    keywords: ['settings', 'preferences', 'options'],
  },
  {
    label: 'Prompts',
    icon: FileTextIcon,
    action: 'navigate' as const,
    to: '/account/prompts',
    keywords: ['prompts', 'templates', 'saved'],
  },
  {
    label: 'Release notes',
    icon: BookOpenIcon,
    action: 'navigate' as const,
    to: '/release-notes',
    keywords: ['release', 'notes', 'changelog', 'updates'],
  },
  {
    label: 'Keyboard shortcuts',
    icon: CircleHelpIcon,
    action: 'navigate' as const,
    to: '/keyboard-shortcuts',
    keywords: ['keyboard', 'shortcuts', 'keys', 'help'],
  },
  {
    label: 'Help',
    icon: LifeBuoyIcon,
    action: 'navigate' as const,
    to: '/terms-and-conditions',
    keywords: ['help', 'support', 'faq', 'terms'],
  },
  {
    label: 'Logout',
    icon: LogOutIcon,
    action: 'external' as const,
    to: '/api/logout',
    keywords: ['logout', 'sign out', 'exit'],
  },
] as const

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text
  const regex = new RegExp(
    `(${query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`,
    'gi'
  )
  const parts = text.split(regex)
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5">
        {part}
      </mark>
    ) : (
      part
    )
  )
}

function matchesQuery(value: string, query: string): boolean {
  if (!query.trim()) return true
  return value.toLowerCase().includes(query.toLowerCase())
}

export function GlobalSearch() {
  const { isOpen, close } = useGlobalSearch()
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const { data, isLoading } = useSearch(debouncedQuery)
  const navigate = useNavigate()

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
    }, 200)
    return () => clearTimeout(timer)
  }, [query])

  const handleInputChange = useCallback((value: string) => {
    setQuery(value)
  }, [])

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        close()
        setQuery('')
        setDebouncedQuery('')
      }
    },
    [close]
  )

  const results: SearchResults = data ?? { projects: [], chats: [] }

  const handleSelect = useCallback(
    (action: 'navigate' | 'external', to: string) => {
      close()
      setQuery('')
      setDebouncedQuery('')
      if (action === 'navigate') {
        navigate({ to })
      } else {
        window.location.href = to
      }
    },
    [close, navigate]
  )

  const filteredNavItems = NAVIGATION_ITEMS.filter((item) =>
    matchesQuery(item.label, query)
  )

  const hasSearchResults =
    results.projects.length > 0 || results.chats.length > 0
  const hasNavResults = filteredNavItems.length > 0
  const hasAnyResults = hasSearchResults || hasNavResults

  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      title="Search"
      description="Search projects, chats, and navigate"
      className="gap-0"
    >
      <Command className="rounded-none border-none" filter={() => 1}>
        <CommandInput
          placeholder="Search everything..."
          value={query}
          onValueChange={(value) => {
            handleInputChange(value)
          }}
        />
        <CommandList>
          {!query.trim() && <CommandEmpty>Type to search...</CommandEmpty>}
          {query.trim() && isLoading && (
            <CommandEmpty>Searching...</CommandEmpty>
          )}
          {query.trim() && !isLoading && !hasAnyResults && (
            <CommandEmpty>No results found.</CommandEmpty>
          )}

          {filteredNavItems.length > 0 && (
            <>
              <CommandGroup heading="Navigation">
                {filteredNavItems.map((item) => (
                  <CommandItem
                    key={item.label}
                    value={item.label}
                    onSelect={() => handleSelect(item.action, item.to)}
                    className="cursor-pointer"
                  >
                    <item.icon className="size-4 shrink-0" />
                    <span className="ml-2">{item.label}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              {hasSearchResults && <CommandSeparator />}
            </>
          )}

          {results.projects.length > 0 && (
            <CommandGroup heading="Projects">
              {results.projects.map((project) => (
                <CommandItem
                  key={project.id}
                  value={project.name}
                  onSelect={() => handleSelect('navigate', `/p/${project.id}`)}
                  className="cursor-pointer"
                >
                  <FolderIcon className="size-4 shrink-0" />
                  <span className="flex-1 truncate ml-2">
                    {highlightMatch(project.name, query)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {results.chats.length > 0 && (
            <CommandGroup heading="Chats">
              {results.chats.map((chat) => (
                <CommandItem
                  key={chat.id}
                  value={chat.id}
                  onSelect={() =>
                    handleSelect(
                      'navigate',
                      chat.projectId
                        ? `/p/${chat.projectId}/c/${chat.id}`
                        : `/c/${chat.id}`
                    )
                  }
                  className="cursor-pointer"
                >
                  <MessageSquareIcon className="size-4 shrink-0" />
                  <span className="flex-1 truncate ml-2">
                    {highlightMatch(chat.title, query)}
                    {chat.Project && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        in {chat.Project.name}
                      </span>
                    )}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
      <DialogFooter className="border-t px-3 py-2 m-0">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Kbd>↑↓</Kbd> Navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> Open
          </span>
          <span className="flex items-center gap-1">
            <Kbd>esc</Kbd> Close
          </span>
        </div>
      </DialogFooter>
    </CommandDialog>
  )
}
