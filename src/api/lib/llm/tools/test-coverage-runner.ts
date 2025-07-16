import { ChatCompletionTool } from 'openai/resources'
import { terminal } from '@/api/lib/llm/tools/terminal'

export const testCoverageRunnerTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'test_coverage_runner',
    description: 'Run test with coverage report on current project or file.',
    parameters: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Relative file path to the test file or directory',
        },
      },
      required: [],
      additionalProperties: false,
    },
    strict: true,
  },
}

export type TestCoverageRunnerArgs = {
  file_path?: string
  projectId?: string
}

export const testCoverageRunner = async ({
  file_path,
  projectId,
}: TestCoverageRunnerArgs): Promise<string> => {
  let command = `FORCE_COLOR=false npm run test -- --coverage`
  if (file_path && file_path !== '') {
    command += ` ${file_path}`
  }
  return await terminal({
    command,
    projectId,
  })
}
