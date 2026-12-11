import { env as workerEnv } from 'cloudflare:workers'

/** Binding + biến môi trường của Worker (khai báo trong wrangler.jsonc). */
export const env = workerEnv

export const corsOrigins = (env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
