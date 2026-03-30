import { ChatCompletionMessageToolCall } from 'openai/resources/chat/completions'

interface ToolCallMatch {
  name: string
  arguments: Record<string, unknown>
}

/**
 * Pattern to match fallback tool calls in the format <tool_call>...</tool_call>
 */
export const FALLBACK_TOOL_CALL_PATTERN = /<tool_call>[\s\S]*?<\/tool_call>/gs

/**
 * Extract arguments from the function XML body.
 * Supports:
 * 1. <argName>value</argName>
 * 2. <parameter name="argName">value</parameter>
 * 3. <parameter=argName>value</parameter>
 */
function extractFunctionArgs(funcBody: string): Record<string, unknown> {
  const args: Record<string, unknown> = {}

  // Pattern 1: <parameter name="arg">val</parameter> or <parameter=arg>val</parameter>
  const parameterPattern =
    /<parameter(?:\s+name=["']([^"']+)["']|=([^> ]+))>([\s\S]*?)<\/parameter>/g
  let match
  while ((match = parameterPattern.exec(funcBody)) !== null) {
    const key = match[1] || match[2]
    const val = match[3].trim()
    args[key] = val
  }

  // Pattern 2: <arg>val</arg> for any other tags inside, but avoid <function>, <parameter>, <tool_call>
  const genericTagPattern = /<(\w+)(?:\s+[^>]*)?>([\s\S]*?)<\/\1>/g
  // Reset regex state
  genericTagPattern.lastIndex = 0
  while ((match = genericTagPattern.exec(funcBody)) !== null) {
    const tag = match[1]
    const val = match[2].trim()
    if (!['function', 'parameter', 'tool_call'].includes(tag) && !args[tag]) {
      args[tag] = val
    }
  }

  return args
}

/**
 * Parses tool calls from content that uses XML-style tags.
 */
export function extractToolCallsFromContent(
  content: string | unknown
): ToolCallMatch[] {
  if (!content || typeof content !== 'string') {
    return []
  }

  const toolCalls: ToolCallMatch[] = []
  const matches = content.matchAll(FALLBACK_TOOL_CALL_PATTERN)

  for (const match of matches) {
    const fullXml = match[0]

    // Extract function block: <function name="...">...</function> or <function=...>...</function>
    const funcBlockPattern =
      /<function(?:\s+name=["']([^"']+)["']|=([^> ]+))(?:\s+[^>]*)?>([\s\S]*?)<\/function>/
    const funcBlockMatch = fullXml.match(funcBlockPattern)

    if (funcBlockMatch) {
      const functionName = funcBlockMatch[1] || funcBlockMatch[2]
      const funcBody = funcBlockMatch[3]

      try {
        const args = extractFunctionArgs(funcBody)
        toolCalls.push({ name: functionName, arguments: args })
      } catch (error) {
        console.warn(
          `Failed to parse tool call arguments for ${functionName}:`,
          error
        )
      }
    }
  }

  return toolCalls
}

/**
 * Returns tool calls in the OpenAI structured format from XML-style content.
 */
export function getFallbackToolCalls(content: string | unknown) {
  const extractedToolCalls = extractToolCallsFromContent(content)

  return extractedToolCalls.map((tc, index) => ({
    id: `fallback-${Date.now()}-${index}`,
    name: tc.name,
    arguments: tc.arguments,
  }))
}
