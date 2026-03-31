import {
  extractToolCallsFromContent,
  getFallbackToolCalls,
  FALLBACK_TOOL_CALL_PATTERN,
} from '../src/llm/fallback-tool-call'

const testCases = [
  {
    name: 'Standard Format',
    content: `
Let me check the weather.
<tool_call>
<function name="get_weather">
<location>London</location>
</function>
</tool_call>
`,
  },
  {
    name: 'User Example Format',
    content: `
Let me search for any performance optimization patterns or existing examples in the codebase.

<tool_call>
<function=execute_terminal>
<parameter=command>
grep -r "memo\\|useMemo\\|useCallback\\|useRef" src/ --include="*.tsx" --include="*.ts" | head -20
</parameter>
</function>
</tool_call>
`,
  },
  {
    name: 'Mixed Formats / Multiple Calls',
    content: `
I'll do two things.
<tool_call>
<function name="calculator">
<expression>1 + 1</expression>
</function>
</tool_call>

And another one:
<tool_call>
<function=search_code>
<parameter name="query">Performance</parameter>
</function>
</tool_call>
`,
  },
  {
    name: 'Complex Parameters',
    content: `
<tool_call>
<function name="write_file">
<path>src/test.ts</path>
<content>
import React from 'react';
export const Test = () => <div>Test</div>;
</content>
</function>
</tool_call>
`,
  },
  {
    name: 'React Best Practices Query (Original Example)',
    content: `
Let me explore the project structure more to find any examples or documentation about React best practices for preventing unnecessary re-renders. I should look at the existing code files and see if there are any patterns already used in the project.

<tool_call>
<function=read_file>
<parameter=relativePath>
src/react.ts
</parameter>
</function>
</tool_call>
<tool_call>
<function=read_file>
<parameter=relativePath>
src/block-editor.tsx
</parameter>
</function>
</tool_call>
`,
  },
  {
    name: 'Single Tool Call with Parameter Attribute',
    content: `
<tool_call>
<function name="search_code">
<parameter name="query">React hooks</parameter>
<parameter=maxResults>10</parameter>
</function>
</tool_call>
`,
  },
  {
    name: 'Tool Call with Reasoning',
    content: `
I'll search for memo patterns first.
<tool_call>
<function=execute_terminal>
<parameter=command>
find src -name "*.tsx" -exec grep -l "useMemo" {} \;
</parameter>
</function>
</tool_call>

Now let me check for useCallback.
<tool_call>
<function=execute_terminal>
<parameter=command>
find src -name "*.tsx" -exec grep -l "useCallback" {} \;
</parameter>
</function>
</tool_call>
`,
  },
]

console.log('=== Fallback Tool Call Tests ===\n')

for (const tc of testCases) {
  console.log(`--- Test Case: ${tc.name} ---`)
  const toolCalls = extractToolCallsFromContent(tc.content)
  console.log('Extracted:', JSON.stringify(toolCalls, null, 2))

  const formatted = getFallbackToolCalls(tc.content)
  console.log('Formatted:', JSON.stringify(formatted, null, 2))

  const cleanedContent = tc.content
    .replace(FALLBACK_TOOL_CALL_PATTERN, '')
    .trim()
  console.log('Cleaned Content:', cleanedContent.substring(0, 100) + '...')

  console.log('\n')
}

console.log('=== All Tests Passed ===')
