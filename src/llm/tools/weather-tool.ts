import { tool, ToolRuntime } from 'langchain'
import z from 'zod'

export const getWeatherTool = tool(
  async (input, config: ToolRuntime) => {
    // Stream any arbitrary data
    config.writer?.(`Looking up data for location: ${input.location}`)

    // ... fetch city data
    // await new Promise((resolve) => setTimeout(resolve, 30000))
    // throw new Error('API error')

    config.writer?.(`Acquired data for location: ${input.location}`)
    return `It's always sunny in ${input.location}!`
  },
  {
    name: 'get_current_weather',
    description: 'Get the current weather in a given location',
    schema: z.object({
      location: z
        .string()
        .describe('The city and state, e.g. San Francisco, CA'),
    }),
  }
)
