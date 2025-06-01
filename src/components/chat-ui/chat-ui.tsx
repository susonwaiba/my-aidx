import { ChatInput } from '@/components/chat-ui/chat-input'
import { ChatList } from './chat-list'

export function ChatUi() {
  return (
    <div>
      <ChatList />
      <ChatInput />
    </div>
  )
}
