import { createAgent, tool } from 'langchain'
import { getOllamaModel } from '../src/llm/models/ollama'
import z from 'zod'

const getWeather = tool((input) => `It's always sunny in ${input.city}!`, {
  name: 'get_weather',
  description: 'Get the weather for a given city',
  schema: z.object({
    city: z.string().describe('The city to get the weather for'),
  }),
})

const model = getOllamaModel()

const agent = createAgent({
  model,
  tools: [getWeather],
})

console.log(
  await agent.invoke({
    messages: [{ role: 'user', content: "What's the weather in Tokyo?" }],
  })
)
