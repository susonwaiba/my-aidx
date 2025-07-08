import { env } from '@/env'
import { AzureOpenAI, OpenAI } from 'openai'

let openai: OpenAI

if (env.AZURE_OPENAI_API_KEY && env.AZURE_OPENAI_ENDPOINT) {
  openai = new AzureOpenAI({
    apiKey: env.AZURE_OPENAI_API_KEY,
    endpoint: env.AZURE_OPENAI_ENDPOINT,
    deployment: env.AZURE_OPENAI_API_DEPLOYMENT_NAME,
    apiVersion: env.AZURE_OPENAI_API_VERSION,
  })
} else {
  openai = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    baseURL: env.OPENAI_BASE_URL,
  })
}

export { openai }
