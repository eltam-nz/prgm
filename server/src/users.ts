import { randomUUID } from 'node:crypto'
import { starterExercises } from '@prgm/shared'
import type { User } from '@prgm/shared'
import type { Db } from './db'
import type { Person } from './eltam'
import { createStore } from './store'

/** Eltam usernames, in lower case, and the existing account each one should get. */
export type Links = ReadonlyMap<string, string>

/** Creates an account with default settings and its own exercise library. */
export function createUser(db: Db, user: User): User {
  return db.transaction(() => {
    db.prepare('INSERT INTO users (id, name, created_at) VALUES (?, ?, ?)').run(user.id, user.name, new Date().toISOString())
    const store = createStore(db, user.id)
    store.saveSettings({ unit: 'kg', background: 'sand' })
    for (const exercise of starterExercises(user.id)) store.saveExercise(exercise)
    return user
  })()
}

/** Reads ELTAM_LINK, such as `kai:owner`. Any mistake stops the app, rather than giving data to the wrong person. */
export function readLinks(db: Db, text: string): Links {
  const links = new Map<string, string>()
  for (const pair of text.split(',').map((p) => p.trim()).filter(Boolean)) {
    const [username = '', id = '', ...rest] = pair.split(':').map((p) => p.trim())
    if (!username || !id || rest.length > 0) throw new Error(`ELTAM_LINK should look like username:account, not "${pair}"`)
    if (links.has(username.toLowerCase()) || [...links.values()].includes(id)) throw new Error(`ELTAM_LINK names someone twice: "${pair}"`)
    if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(id)) throw new Error(`ELTAM_LINK names an account that doesn’t exist: "${id}"`)
    links.set(username.toLowerCase(), id)
  }
  return links
}

/** Accounts from before Eltam that nobody has signed in to yet. */
export const waitingAccounts = (db: Db) =>
  db.prepare('SELECT id FROM users WHERE eltam_id IS NULL ORDER BY id').pluck().all() as string[]

/** The account belonging to someone Eltam has signed in. Only their Eltam id decides it, once they have one here. */
export function accountFor(db: Db, person: Person, links: Links, log: (message: string) => void): User {
  const find = () => db.prepare('SELECT id, name FROM users WHERE eltam_id = ?').get(person.id) as User | undefined
  const known = find()
  if (known?.name === person.name) return known
  return db.transaction(() => {
    let user = find()
    if (!user) {
      const linked = links.get(person.username.trim().toLowerCase())
      const isWaiting = linked !== undefined && waitingAccounts(db).includes(linked)
      const id = isWaiting ? linked : createUser(db, { id: randomUUID(), name: person.name }).id
      db.prepare('UPDATE users SET eltam_id = ? WHERE id = ? AND eltam_id IS NULL').run(person.id, id)
      log(isWaiting ? `Existing account ${id} now belongs to Eltam user ${person.id}` : `Created account ${id} for Eltam user ${person.id}`)
      user = { id, name: '' }
    }
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(person.name, user.id)
    return { id: user.id, name: person.name }
  }).immediate()
}
