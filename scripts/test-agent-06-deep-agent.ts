import { resolveModel } from '@/llm/models'
import { getWeatherTool } from '@/llm/tools/weather-tool'
import { createDeepAgent } from 'deepagents'
import { AIMessageChunk, ToolMessage } from 'langchain'

const model = resolveModel({
  model: 'qwen3.5:9b',
  think: false,
})

const agent = createDeepAgent({
  model: model,
  systemPrompt: 'You are a helpful assistant',
  tools: [getWeatherTool],
})

for await (const [namespace, chunk] of await agent.stream(
  {
    messages: [
      {
        role: 'user',
        content: 'What current weather in Kathmandu?',
      },
    ],
  },
  { streamMode: 'messages', subgraphs: true }
)) {
  console.log('chunk --->', JSON.stringify(chunk))
  const [message] = chunk

  // Identify source: "main" or the subagent namespace segment
  const isSubagent = namespace.some((s: string) => s.startsWith('tools:'))
  const source = isSubagent
    ? namespace.find((s: string) => s.startsWith('tools:'))!
    : 'main'

  // Tool call chunks (streaming tool invocations)
  if (AIMessageChunk.isInstance(message) && message.tool_call_chunks?.length) {
    for (const tc of message.tool_call_chunks) {
      if (tc.name) {
        console.log(`\n[${source}] Tool call: ${tc.name}`)
      }
      // Args stream in chunks — write them incrementally
      if (tc.args) {
        process.stdout.write(tc.args)
      }
    }
  }

  // Tool results
  if (ToolMessage.isInstance(message)) {
    console.log(
      `\n[${source}] Tool result [${message.name}]: ${message.text?.slice(0, 150)}`
    )
  }

  // Regular AI content (skip tool call messages)
  if (
    AIMessageChunk.isInstance(message) &&
    message.text &&
    !message.tool_call_chunks?.length
  ) {
    process.stdout.write(message.text)
  }
}

process.stdout.write('\n')
