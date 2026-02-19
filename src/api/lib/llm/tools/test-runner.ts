import { ChatCompletionTool } from 'openai/resources'
import { terminal } from './terminal'

export const testRunnerTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'test_runner',
    description: 'Run test on current project or file.',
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

export type TestRunnerArgs = {
  file_path?: string
  projectId?: string
}

export const testRunner = async ({
  file_path,
  projectId,
}: TestRunnerArgs): Promise<string> => {
  let command = `FORCE_COLOR=false npm run test`
  if (file_path && file_path !== '') {
    command += ` -- ${file_path}`
  }
  return await terminal({
    command,
    projectId,
  })
}
