import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildApp } from './app'
import { readConfig } from './config'
import { openDb } from './db'
import { createSignIn } from './signIn'
import { readLinks, waitingAccounts } from './users'

const config = readConfig(process.env)
const eltam = createSignIn(process.env)
mkdirSync(config.dataDir, { recursive: true })
const db = openDb(join(config.dataDir, 'prgm.db'))
const links = readLinks(db, process.env.ELTAM_LINK ?? '')
const webDir = existsSync(join(config.webDir, 'index.html')) ? resolve(config.webDir) : null
const app = await buildApp({ db, eltam, links, webDir, logger: true })
if (!webDir) app.log.warn(`No built web app in ${config.webDir}: serving the API only. Run npm run build.`)
for (const id of waitingAccounts(db)) {
  const username = [...links].find(([, linked]) => linked === id)?.[0]
  if (username) app.log.info(`Account ${id} is waiting for ${username} to sign in for the first time.`)
  else app.log.warn(`Nobody can open account ${id}. Set ELTAM_LINK=username:${id} before its owner signs in.`)
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close()
    db.close()
    process.exit(0)
  })
}
await app.listen({ host: config.host, port: config.port })
