import { tool } from 'langchain'
import z from 'zod'
import { WebBrowser } from '@langchain/classic/tools/webbrowser'
import { getEmbeddings } from '@/llm/embeddings'
import { resolveModel, ResolveModelProps } from '@/llm/models'

export function getWebBrowserTool(props: ResolveModelProps) {
  return tool(
    async (input) => {
      const model = resolveModel({
        ...props,
        think: false,
        streaming: false,
      })
      const browser = new WebBrowser({ model, embeddings: getEmbeddings() })
      const result = await browser.invoke(
        `"${input.link}","${input.prompt && input.prompt !== '' ? input.prompt : 'summarize'}"`,
        {
          signal: props.abortSignal,
        }
      )
      console.log('getWebBrowserTool-> result ->', result)
      return result
    },
    {
      name: 'web_browser',
      description:
        'This tool helps to browse any web URL in text format. Internet is live / NOW / Present.',
      schema: z.object({
        link: z
          .string()
          .describe(
            'The web link to visit. Valid URL including protocol, e.g. https://ui.shadcn.com/llms.txt'
          ),
        prompt: z
          .string()
          .describe(
            'What you want to find on the page or prompt for sub agent'
          ),
      }),
    }
  )
}
