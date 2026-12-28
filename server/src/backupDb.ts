import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { migrations } from './migrations'

/**
 * Backups go through SQLite, not file copies: recent changes can still be in
 * the -wal file beside prgm.db, and mixing files from two copies corrupts them.
 */
export function backUp(dataDir: string, now = new Date()): string {
  const source = join(dataDir, 'prgm.db')
  if (!existsSync(source)) throw new Error(`No database at ${source}`)
  const dir = join(dataDir, 'backups')
  mkdirSync(dir, { recursive: true })
  const target = join(dir, `prgm-${now.toISOString().slice(0, 23).replace(/[:T.]/g, '-')}.db`)
  const db = new Database(source)
  try {
    db.prepare('VACUUM INTO ?').run(target)
  } finally {
    db.close()
  }
  return target
}

/** Replaces the database with a backup. Returns where the replaced one was saved. */
export async function restore(dataDir: string, file: string): Promise<string | null> {
  if (!existsSync(file)) throw new Error(`No file at ${file}`)
  const backup = new Database(file, { readonly: true })
  try {
    if (backup.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('That backup is damaged')
    const version = backup.pragma('user_version', { simple: true }) as number
    if (version < 1) throw new Error('That isn’t a PRGM database')
    if (version > migrations.length) throw new Error('That backup is from a newer version of PRGM')
    const current = join(dataDir, 'prgm.db')
    const replaced = existsSync(current) ? backUp(dataDir) : null
    await backup.backup(current)
    return replaced
  } finally {
    backup.close()
  }
}
