import { Link, useParams } from 'react-router'
import {
  SquarePenIcon,
  SearchIcon,
  FolderIcon,
} from 'lucide-react'

export function ChatSidebar() {
  const params = useParams()
  console.log('Info: params', params)

  return (
    <div className="fixed top-0 left-0 h-screen overflow-y-scroll w-64 bg-base-color-100 dark:bg-base-color-50 border-r border-base-color-200 text-sm pl-2">
      <div className="fixed top-0 left-0 bg-base-color-100 dark:bg-base-color-50 w-60">
        <div className="flex items-center justify-between gap-2 pt-2 pb-1">
          <div className="pl-3">
            <Link
              to="/"
              className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 p-2 rounded-lg font-bold text-base/5"
            >
              AIDX
            </Link>
          </div>
          <div>
            <button
              type="button"
              className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 p-2 rounded-lg cursor-pointer"
              title="Hide sidebar"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="size-5"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
                <line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div className="h-13" />
      <div className="flex flex-col">
        <Link
          to="/c/new"
          className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 w-full px-3 py-2 rounded-lg"
          title="New chat"
        >
          <SquarePenIcon className="h-4 w-4" />
          <div>New chat</div>
        </Link>
        <Link
          to="/c/new"
          className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 w-full px-3 py-2 rounded-lg"
          title="Search chat"
        >
          <SearchIcon className="h-4 w-4" />
          <div>Search chat</div>
        </Link>
        <Link
          to="/c/new"
          className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 w-full px-3 py-2 rounded-lg"
          title="Search chat"
        >
          <FolderIcon className="h-4 w-4" />
          <div>Projects</div>
        </Link>
      </div>
      <div className="px-3 py-2 select-none">
        <div className="text-sm text-base-color-500">Chats</div>
      </div>
      <div className="flex flex-col">
        {Array.from({ length: 50 }).map((_, index) => (
          <Link
            key={index}
            to={`/c/id${index}`}
            className="hover:bg-base-color-200 border-1 border-transparent hover:border-base-color-300 flex items-center gap-2 w-full px-3 py-2 rounded-lg"
            title="Search chat"
          >
            <div>Chat {index + 1}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
