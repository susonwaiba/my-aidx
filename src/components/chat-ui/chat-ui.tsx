import { ChatInput } from '@/components/chat-ui/chat-input'
import { ChatList } from './chat-list'
import { ForkSelector } from './fork-selector'
import { useCallback, useEffect } from 'react'
import { CHAT_STATE_ACTION, useChatContext } from '@/components/chat-provider/chat-provider'
import { useParams } from 'react-router'
import { GitBranch } from 'lucide-react'

export function ChatUi() {
  const { id } = useParams()
  const { state, handleUserSubmit, fetchChatMessages, dispatch, toggleForkSelector } = useChatContext()

  console.log('ChatUi -> state -->', state)

  const handleSubmit = useCallback(
    async (input: string) => {
      await handleUserSubmit(input)
    },
    [handleUserSubmit]
  )

  useEffect(() => {
    console.log('----> ChatUi -> id -->', id)
    if (id) {
      fetchChatMessages(id)
    } else {
      dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_CHAT_ID, payload: id })
      dispatch({ type: CHAT_STATE_ACTION.SET_CURRENT_CHAT, payload: undefined })
      dispatch({ type: CHAT_STATE_ACTION.SET_MESSAGES, payload: undefined })
    }
  }, [id, fetchChatMessages])

  return (
    <div className="flex flex-col">
      {/* Fork indicator */}
      {state.currentChat?.parentChatId && (
        <div className="flex items-center justify-center gap-2 px-4 py-2 bg-muted/20 border-b border-border/50 mb-4">
          <GitBranch className="w-4 h-4 text-primary" />
          <span className="text-sm text-muted-foreground">
            Forked conversation
          </span>
          <button
            onClick={toggleForkSelector}
            className="text-xs text-primary hover:underline"
          >
            View all forks
          </button>
        </div>
      )}
      
      <ChatList />
      <ChatInput isLoading={state.isLoading} onSubmit={handleSubmit} />
      <ForkSelector />
    </div>
  )
}
