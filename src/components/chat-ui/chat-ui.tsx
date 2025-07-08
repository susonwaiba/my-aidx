import { ChatInput } from '@/components/chat-ui/chat-input'
import { ChatList } from './chat-list'
import { useCallback, useEffect } from 'react'
import { CHAT_STATE_ACTION, useChatContext } from '@/components/chat-provider/chat-provider'
import { useParams } from 'react-router'

export function ChatUi() {
  const { id } = useParams()
  const { state, handleUserSubmit, fetchChatMessages, dispatch } = useChatContext()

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
      <ChatList />
      <ChatInput isLoading={state.isLoading} onSubmit={handleSubmit} />
    </div>
  )
}
