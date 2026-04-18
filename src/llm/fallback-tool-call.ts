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
 *
 * Handles:
 * - HTML content within values
 * - CDATA sections
 * - Escaped characters
 * - Multi-line content
 * - Nested tags in values
 */
function extractFunctionArgs(funcBody: string): Record<string, unknown> {
  const args: Record<string, unknown> = {}

  const processedBody = funcBody
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")

  const parameterMatches = processedBody.matchAll(
    /<parameter(?:\s+name=["']([^"']+)["']|=([^>\s]+))>([\s\S]*?)<\/parameter>/g
  )
  for (const match of parameterMatches) {
    const key = match[1] || match[2]
    const val = extractValueContent(match[3])
    if (key && !args[key]) {
      args[key] = parseValue(val)
    }
  }

  const genericTagPattern = /<(\w+)(?:\s+[^>]*)?>([\s\S]*?)<\/\1>/g
  let genericMatch
  while ((genericMatch = genericTagPattern.exec(processedBody)) !== null) {
    const tag = genericMatch[1]
    const val = extractValueContent(genericMatch[2])
    if (
      ![
        'function',
        'parameter',
        'tool_call',
        'html',
        'body',
        'div',
        'span',
        'p',
        'br',
        'strong',
        'em',
      ].includes(tag) &&
      !args[tag]
    ) {
      args[tag] = parseValue(val)
    }
  }

  return args
}

function extractValueContent(value: string): string {
  let content = value.trim()

  content = content
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")

  const nestedTagMatch = content.match(/^<[\w-]+\s[^>]*>([\s\S]*)<\/[\w-]+>$/)
  if (nestedTagMatch) {
    content = nestedTagMatch[1]
  }

  return content.trim()
}

function parseValue(value: string): unknown {
  const trimmed = value.trim().toLowerCase()
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  return value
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
          `[FallbackToolCall] Failed to parse tool call arguments for ${functionName} in content starting with: ${fullXml.slice(0, 100)}... Error: ${error instanceof Error ? error.message : String(error)}`
        )
      }
    }
  }

  return toolCalls
}

/**
 * Returns tool calls in the OpenAI structured format from XML-style content.
 */
export function getFallbackToolCalls(content: unknown): { id: string; name: string; arguments: Record<string, unknown> }[] {
  if (typeof content !== 'string') {
    return []
  }
  
  const extractedToolCalls = extractToolCallsFromContent(content)

  return extractedToolCalls.map((tc, index) => ({
    id: `fallback-${Date.now()}-${Math.random().toString(36).slice(2)}-${index}`,
    name: tc.name,
    arguments: tc.arguments,
  }))
}
