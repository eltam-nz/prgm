import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildApp } from './app'
import { readConfig } from './config'
import { openDb } from './db'

const config = readConfig(process.env)
mkdirSync(config.dataDir, { recursive: true })
const db = openDb(join(config.dataDir, 'prgm.db'))
const webDir = existsSync(join(config.webDir, 'index.html')) ? resolve(config.webDir) : null
const app = await buildApp({ db, webDir, password: config.password, trustProxy: config.trustProxy, logger: true })
if (!webDir) app.log.warn(`No built web app in ${config.webDir}: serving the API only. Run npm run build.`)
if (config.password === null) app.log.warn('PRGM_PASSWORD is not set: anyone who can reach this server can use it.')

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    db.close()
    process.exit(0)
  })
}
await app.listen({ host: config.host, port: config.port })
