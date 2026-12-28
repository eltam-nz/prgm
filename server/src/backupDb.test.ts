import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { backUp, restore } from './backupDb'
import { openDb } from './db'
import { createStore } from './store'
import { createUser } from './users'

it('backs up a running database, restores it, and keeps what was replaced', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prgm-'))
  const path = join(dir, 'prgm.db')
  const db = openDb(path)
  createUser(db, { id: 'owner', name: 'You' })
  const add = (name: string) => createStore(db, 'owner').saveWorkout({ id: name, name, archived: false, exercises: [] })
  const names = (file: string) => {
    const opened = openDb(file)
    const list = createStore(opened, 'owner').listWorkouts().map((w) => w.name)
    opened.close()
    return list
  }
  add('before')
  // Still open, so this change is only in the -wal file.
  const backup = backUp(dir)
  add('after')
  db.close()

  const replaced = await restore(dir, backup)
  expect(names(path)).toEqual(['before'])
  expect(names(replaced!)).toEqual(['before', 'after'])
})

it('refuses files that are not PRGM backups', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'prgm-'))
  writeFileSync(join(dir, 'notes.txt'), 'not a database, just some text')
  await expect(restore(dir, join(dir, 'notes.txt'))).rejects.toThrow()
  await expect(restore(dir, join(dir, 'missing.db'))).rejects.toThrow(/No file/)
})
