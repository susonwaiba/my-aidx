import { GitBranch, X } from 'lucide-react'
import { useChatSessionContext } from '@/context/chat-session'
import { useAvailableForks } from '@/lib/query-hooks'
import { useNavigate, useParams } from '@tanstack/react-router'

export function ForkSelector() {
  const { id: chatId, pid: projectId } = useParams({ strict: false })
  const { showForkSelector, toggleForkSelector } = useChatSessionContext()
  const navigate = useNavigate()
  const { data: forks } = useAvailableForks(chatId ?? '')

  if (!showForkSelector) {
    return null
  }

  const forkList = Array.isArray(forks) ? forks : []

  const formatForkDate = (date: Date | string) => {
    const dateObj = date instanceof Date ? date : new Date(date)
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(dateObj)
  }

  const switchToFork = (forkId: string) => {
    navigate({
      to: projectId ? `/p/${projectId}/c/${forkId}` : `/c/${forkId}`,
    })
    toggleForkSelector()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg shadow-lg max-w-md w-full mx-4 max-h-[80vh] overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="text-lg font-semibold">Conversation Forks</h3>
          <button
            type="button"
            onClick={toggleForkSelector}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto">
          {forkList.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <GitBranch className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No forks available</p>
              <p className="text-sm">
                Create a fork by clicking the branch icon on any message
              </p>
            </div>
          ) : (
            forkList.map((fork) => (
              <div
                key={fork.id}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  chatId === fork.id
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/50 hover:bg-muted/50'
                }`}
                onClick={() => switchToFork(fork.id)}
              >
                <div className="flex items-center gap-2 mb-1">
                  <GitBranch className="w-4 h-4 text-primary" />
                  <span className="font-medium text-sm">{fork.title}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Created {formatForkDate(fork.createdAt)}
                </div>
                {fork.forkMessageId ? (
                  <div className="text-xs text-muted-foreground mt-1">
                    Forked from message
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-border">
          <button
            type="button"
            onClick={toggleForkSelector}
            className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
