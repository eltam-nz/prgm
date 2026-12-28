import Database from 'better-sqlite3'
import { migrations } from './migrations'

export type Db = Database.Database

export function openDb(path: string): Db {
  const db = new Database(path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  migrate(db)
  return db
}

/** Runs the migrations this file hasn't had yet, all or nothing. */
export function migrate(db: Db, steps: string[] = migrations) {
  const current = db.pragma('user_version', { simple: true }) as number
  if (current > steps.length) {
    throw new Error(`This database was made by a newer version of PRGM (${current}, this version knows ${steps.length}).`)
  }
  db.transaction(() => {
    for (const step of steps.slice(current)) db.exec(step)
    db.pragma(`user_version = ${steps.length}`)
  }).immediate()
}
