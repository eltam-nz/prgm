import { join } from 'node:path'

export interface Config {
  host: string
  port: number
  dataDir: string
  webDir: string
  /** Null leaves the app open to anyone who can reach it. */
  password: string | null
  /** Set when a reverse proxy in front adds X-Forwarded-* headers. */
  trustProxy: boolean
}

export function readConfig(env: NodeJS.ProcessEnv): Config {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`PORT is not a valid port: ${env.PORT}`)
  return {
    host: env.HOST || '127.0.0.1',
    port,
    dataDir: env.DATA_DIR || './data',
    webDir: env.WEB_DIR || join(import.meta.dirname, '../../web/dist'),
    password: env.PRGM_PASSWORD || null,
    trustProxy: env.TRUST_PROXY === 'true',
  }
}
