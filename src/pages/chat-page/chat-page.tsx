import { ChatUi } from '@/components/chat-ui/chat-ui'

export type ChatPageProps = {
  id?: string
  pId?: string
}

export function ChatPage(props: ChatPageProps) {
  console.log('Info: ChatPage', props)
  return <ChatUi />
}
