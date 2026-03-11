import { OllamaEmbeddings } from '@langchain/ollama'

export interface GetEmbeddingsProps {
  provider?: string
}

export function getEmbeddings(props: GetEmbeddingsProps = {}) {
  const embeddings = new OllamaEmbeddings({
    model: 'nomic-embed-text:latest',
    // baseUrl: 'http://localhost:11434', // Default value
  })
  return embeddings
}
