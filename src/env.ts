import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const env = createEnv({
  /*
   * Serverside Environment variables, not available on the client.
   * Will throw if you access these variables on the client.
   */
  server: {
    NODE_ENV: z.enum(['development', 'production']).default('development'),
    PORT: z.string().default('3000'),
    DATABASE_URL: z.string().min(1),
    APP_KEY: z.string().min(1),
    APP_SECRET: z.string().min(1),
    BASE_URL: z.string(),
    API_BASE_URL: z.string().min(1),
    // LLM
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.string().optional(),
    AZURE_OPENAI_API_KEY: z.string().optional(),
    AZURE_OPENAI_ENDPOINT: z.string().optional(),
    AZURE_OPENAI_API_DEPLOYMENT_NAME: z.string().optional(),
    AZURE_OPENAI_API_VERSION: z.string().optional(),
    ANTHROPIC_API_KEY: z.string().optional(),
    NVIDIA_API_KEY: z.string().optional(),

    OLLAMA_BASE_URL: z.string().optional().default('http://localhost:11434'),
    OLLAMA_API_KEY: z.string().optional(),
    OLLAMA_REMOTE_API_KEY: z.string().optional(),
  },
  /*
   * Environment variables available on the client (and server). Only `APP_PUBLIC_*`
   * variables are inlined into the browser bundle (see bunfig.toml and the build script),
   * so never give a secret this prefix.
   */
  clientPrefix: 'APP_PUBLIC_',
  client: {
    APP_PUBLIC_APP_KEY: z.string(),
    APP_PUBLIC_BASE_URL: z.string(),
    APP_PUBLIC_API_BASE_URL: z.string().min(1),
  },
  /*
   * Values to validate. Listed one by one (not `process.env`) so every key above must
   * appear here.
   */
  runtimeEnvStrict: {
    NODE_ENV: process.env.NODE_ENV,
    PORT: process.env.PORT,
    DATABASE_URL: process.env.DATABASE_URL,
    APP_SECRET: process.env.APP_SECRET,
    APP_KEY: process.env.APP_KEY,
    BASE_URL: process.env.BASE_URL,
    API_BASE_URL: process.env.API_BASE_URL,
    // LLM
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    AZURE_OPENAI_API_KEY: process.env.AZURE_OPENAI_API_KEY,
    AZURE_OPENAI_ENDPOINT: process.env.AZURE_OPENAI_ENDPOINT,
    AZURE_OPENAI_API_DEPLOYMENT_NAME:
      process.env.AZURE_OPENAI_API_DEPLOYMENT_NAME,
    AZURE_OPENAI_API_VERSION: process.env.AZURE_OPENAI_API_VERSION,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,

    OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
    OLLAMA_API_KEY: process.env.OLLAMA_API_KEY,
    OLLAMA_REMOTE_API_KEY: process.env.OLLAMA_REMOTE_API_KEY,

    // Client
    APP_PUBLIC_APP_KEY: process.env.APP_PUBLIC_APP_KEY,
    APP_PUBLIC_BASE_URL: process.env.APP_PUBLIC_BASE_URL,
    APP_PUBLIC_API_BASE_URL: process.env.APP_PUBLIC_API_BASE_URL,
  },
})
