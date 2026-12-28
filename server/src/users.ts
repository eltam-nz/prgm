import { starterExercises } from '@prgm/shared'
import type { User } from '@prgm/shared'
import type { Db } from './db'
import { createStore } from './store'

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

/** The one account there is until sign-up is added. */
export function ensureOwner(db: Db): User {
  const existing = db.prepare('SELECT id, name FROM users ORDER BY created_at, id LIMIT 1').get() as User | undefined
  return existing ?? createUser(db, { id: 'owner', name: 'You' })
}
