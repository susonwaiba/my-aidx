import { env } from '@/env'
import type { ProviderCredentials } from '@/llm/services/model-resolver'
import { ChatOpenAI } from '@langchain/openai'

export interface GetAzureOpenAIModelProps {
  model: string
  verbose?: boolean
  streaming?: false
  temperature?: number
  credentials?: ProviderCredentials
}

function deploymentUrl(endpoint: string, deployment: string): string {
  if (endpoint.includes('/deployments/')) {
    return endpoint
  }
  return `${endpoint.replace(/\/$/, '')}/openai/deployments/${deployment}`
}

export function getAzureOpenAIModel(props: GetAzureOpenAIModelProps) {
  const apiKey =
    props.credentials?.apiKey ?? env.AZURE_OPENAI_API_KEY ?? ''
  const apiVersion =
    props.credentials?.apiVersion ?? env.AZURE_OPENAI_API_VERSION ?? '2024-10-21'
  const endpoint = props.credentials?.baseUrl ?? env.AZURE_OPENAI_ENDPOINT
  const deployment =
    env.AZURE_OPENAI_API_DEPLOYMENT_NAME ?? props.model

  return new ChatOpenAI({
    model: props.model,
    apiKey: 'azure-adapter',
    verbose: props.verbose,
    temperature: props.temperature,
    streaming: props.streaming,
    configuration: {
      ...(endpoint ? { baseURL: deploymentUrl(endpoint, deployment) } : {}),
      defaultHeaders: { 'api-key': apiKey },
      defaultQuery: { 'api-version': apiVersion },
    },
  })
}
