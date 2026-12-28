import type { Session } from '@prgm/shared'
import { newId, storage, userKey } from './storage'

/**
 * Finished sessions that the server hasn't confirmed yet, kept on this device.
 * A session is written here before it is sent and removed once it is stored.
 */
export interface OutboxItem {
  session: Session
  /** Changes on every save, so a reply can't clear a newer edit. */
  version: string
  /** Why the server refused it, if it did. */
  rejected: string | null
  /** False until a send has failed, so a normal save never shows as waiting. */
  waiting: boolean
}

export function createOutbox(userId: string) {
  const key = userKey(userId, 'outbox')
  const list = (): OutboxItem[] => JSON.parse(storage.get(key) ?? '[]') as OutboxItem[]
  const write = (items: OutboxItem[]) => (items.length ? storage.set(key, JSON.stringify(items)) : storage.remove(key))
  const without = (id: string) => list().filter((i) => i.session.id !== id)
  // Anything left from an earlier visit was cut off before its reply arrived.
  write(list().map((i) => ({ ...i, waiting: true })))

  return {
    list,
    get: (id: string) => list().find((i) => i.session.id === id),
    put(session: Session) {
      write([...without(session.id), { session, version: newId(), rejected: null, waiting: false }])
    },
    restore: (item: OutboxItem) => write([...without(item.session.id), item]),
    update: (id: string, change: Partial<OutboxItem>) =>
      write(list().map((i) => (i.session.id === id ? { ...i, ...change } : i))),
    remove: (id: string) => write(without(id)),
  }
}
