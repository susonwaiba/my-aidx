import { ChatCompletionTool } from 'openai/resources'
import { terminal } from '@/api/lib/llm/tools/terminal'

export const lintFixerTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'lint_fixer',
    description:
      'Fix linting issue on current project or file and improve code quality.',
    parameters: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Relative file path to apply lint fixes',
        },
      },
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
}

export type LintFixerArgs = {
  file_path?: string
  projectId?: string
}

export const lintFixer = async ({
  file_path,
  projectId,
}: LintFixerArgs): Promise<string> => {
  let command = `npm run lint -- --fix`
  if (file_path && file_path !== '') {
    command += ` ${file_path}`
  }
  return await terminal({
    command,
    projectId,
  })
}
