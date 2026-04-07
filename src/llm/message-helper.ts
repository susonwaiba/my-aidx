import { Message, MessageTool } from '@generated/prisma'
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  ToolMessage,
} from '@langchain/core/messages'
import stripAnsi from 'strip-ansi'

function cleanTerminalOutput(output: string): string {
  return stripAnsi(output)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()
}

function cleanToolResponse(
  responseJson: Record<string, unknown>
): Record<string, unknown> {
  const name = responseJson.name as string | undefined

  if (
    (name === 'Bash' || name === 'execute_terminal') &&
    typeof responseJson.content === 'string'
  ) {
    try {
      const parsed = JSON.parse(responseJson.content)
      if (parsed.stdout || parsed.stderr) {
        return {
          ...responseJson,
          content: JSON.stringify({
            stdout: cleanTerminalOutput(parsed.stdout || ''),
            stderr: cleanTerminalOutput(parsed.stderr || ''),
          }),
        }
      }
    } catch {
      return responseJson
    }
  }

  return responseJson
}

export function mapDbMessagesForLlm(
  messages:
    | (Message & {
        MessageTool?: MessageTool[]
      })[]
    | undefined
): BaseMessage[] {
  const list: BaseMessage[] = []
  if (!messages) {
    return list
  }
  for (const message of messages) {
    if (message.role === 'assistant') {
      if (message.responseJson) {
        const json: any = message.responseJson
        if (json.id) {
          list.push(
            new AIMessage({
              ...json,
            })
          )
        }
      }
      if (message.MessageTool) {
        for (const tool of message.MessageTool) {
          if (tool.id && tool.responseJson) {
            const cleanedResponse = cleanToolResponse(
              tool.responseJson as Record<string, unknown>
            )
            list.push(
              new ToolMessage({
                ...(cleanedResponse as any),
              })
            )
          }
        }
      }
    } else if (message.role === 'user') {
      list.push(
        new HumanMessage({
          content: message.content,
        })
      )
    }
  }
  return list
}
