import { tool } from 'langchain'
import z from 'zod'

export const calculatorTool = tool(
  ({ expression }) => String(eval(expression)),
  {
    name: 'calculator',
    description: 'Evaluate a math expression.',
    schema: z.object({ expression: z.string() }),
  }
)
