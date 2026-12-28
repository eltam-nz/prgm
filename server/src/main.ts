import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { buildApp } from './app'
import { readConfig } from './config'
import { openDb } from './db'

const config = readConfig(process.env)
mkdirSync(config.dataDir, { recursive: true })
const db = openDb(join(config.dataDir, 'prgm.db'))
const app = await buildApp({ db, password: config.password, trustProxy: config.trustProxy, logger: true })
if (config.password === null) app.log.warn('PRGM_PASSWORD is not set: anyone who can reach this server can use it.')

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    db.close()
    process.exit(0)
  })
}
await app.listen({ host: config.host, port: config.port })
