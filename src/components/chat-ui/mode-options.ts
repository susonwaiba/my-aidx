import { ChatMode } from '@/context/chat-session'

export const MODE_OPTIONS: Record<
  ChatMode,
  { id: ChatMode; name: string; description?: string }
> = {
  [ChatMode.NORMAL]: {
    id: ChatMode.NORMAL,
    name: 'Normal',
    description: 'Standard coding mode',
  },
  [ChatMode.AGENT]: {
    id: ChatMode.AGENT,
    name: 'Agent',
    description: 'Full-stack autonomous agent mode',
  },
  [ChatMode.PLAN]: {
    id: ChatMode.PLAN,
    name: 'Plan',
    description: 'Software architecture planning mode',
  },
  [ChatMode.RESEARCH]: {
    id: ChatMode.RESEARCH,
    name: 'Research',
    description: 'Web search and knowledge gathering mode',
  },
  [ChatMode.ASK]: {
    id: ChatMode.ASK,
    name: 'Ask',
    description: 'Quick question answering mode',
  },
  [ChatMode.DEBUG]: {
    id: ChatMode.DEBUG,
    name: 'Debug',
    description: 'Debugging and error fixing mode',
  },
  [ChatMode.TEST]: {
    id: ChatMode.TEST,
    name: 'Test',
    description: 'Test generation and running mode',
  },
  [ChatMode.WRITE]: {
    id: ChatMode.WRITE,
    name: 'Write',
    description: 'Professional write mode',
  },
}
