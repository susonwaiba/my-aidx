import { ChatInput } from '@/components/chat-ui/chat-input'
import { ChatList } from './chat-list'
import { useContext } from 'react'
import { ChatContext } from '../chat-provider/chat-provider'

export function ChatUi() {
  const state = useContext(ChatContext)

  console.log('ChatUi -> state -->', state)

  return (
    <div>
      <ChatList />
      <ChatInput />
    </div>
  )
}
