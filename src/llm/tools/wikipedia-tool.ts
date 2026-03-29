import { tool, ToolRuntime } from 'langchain'
import { WikipediaQueryRun } from '@langchain/community/tools/wikipedia_query_run'
import z from 'zod'

interface WikipediaToolInput {
  topKResults?: number
  maxDocContentLength?: number
}

export const getWikipediaTool = (input?: WikipediaToolInput) => {
  const wikipediaTool = new WikipediaQueryRun({
    topKResults: input?.topKResults ?? 3,
    maxDocContentLength: input?.maxDocContentLength ?? 4000,
  })

  return tool(
    async (query: string, config: ToolRuntime) => {
      config.writer?.(`Searching Wikipedia for: ${query}`)
      const result = await wikipediaTool.invoke(query)
      config.writer?.(`Wikipedia search completed for: ${query}`)
      return result
    },
    {
      name: 'wikipedia_search',
      description:
        'Search Wikipedia for information about a topic. Use this tool when you need factual information from Wikipedia articles.',
      schema: z.object({
        query: z.string().describe('The search query to look up on Wikipedia'),
      }),
    }
  )
}
