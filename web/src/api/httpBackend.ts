import { findPrevious } from '@prgm/shared'
import type { Session, User } from '@prgm/shared'
import type { Api, Backend, SignedInUser, SyncStatus } from './api'
import { ApiError, UnreachableError } from './errors'
import { createOutbox } from './outbox'
import { storage, userKey } from './storage'

const TIMEOUT_MS = 8000
const LAST_USER = 'prgm:v1:last-user'
/** Enough history to train offline without filling the browser's storage. */
const CACHED_SESSIONS = 60
/** Raise the version in cacheKey when the shape of any of these changes. */
const CACHES = ['exercises', 'workouts', 'sessions', 'settings'] as const
const cacheKey = (userId: string, name: string) => userKey(userId, `cache-v2:${name}`)

/** Unsent sessions and the session in progress stay, ready for the same person's next sign-in. */
function forget(userId: string) {
  storage.remove(LAST_USER)
  for (const name of CACHES) storage.remove(cacheKey(userId, name))
}
const lastUser = () => JSON.parse(storage.get(LAST_USER) ?? 'null') as SignedInUser | null

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let status: number
  let data: unknown
  try {
    const response = await fetch(path, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    })
    status = response.status
    // A proxy's error page or a Wi-Fi login page isn't JSON, and isn't our server.
    data = status === 204 ? null : await response.json()
  } catch {
    throw new UnreachableError()
  }
  if (status >= 502 && status <= 504) throw new UnreachableError()
  if (status >= 400) throw new ApiError(status, (data as { error?: string } | null)?.error ?? 'Something went wrong')
  return data as T
}

/** Refusals that sending the same thing again won't fix. A 403 is about the connection, not the session sent. */
const isFinal = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.status < 500 && ![401, 403, 408, 429].includes(error.status)

function createApi(user: User, onSignedOut: () => void): Api {
  const outbox = createOutbox(user.id)
  // Left by the first version, whose exercises had a single muscle.
  for (const name of CACHES) storage.remove(userKey(user.id, `cache:${name}`))
  const listeners = new Set<() => void>()
  let reachable = true
  let status = readStatus()

  function readStatus(): SyncStatus {
    const items = outbox.list()
    return {
      reachable,
      waiting: items.filter((i) => i.waiting && !i.rejected).length,
      rejected: items.flatMap((i) =>
        i.rejected ? [{ id: i.session.id, workoutName: i.session.workoutName, reason: i.rejected }] : []),
    }
  }
  function publish() {
    const next = readStatus()
    if (JSON.stringify(next) === JSON.stringify(status)) return
    status = next
    for (const listener of listeners) listener()
  }

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      const result = await request<T>(method, `/api${path}`, body)
      reachable = true
      return result
    } catch (error) {
      reachable = !(error instanceof UnreachableError)
      if (error instanceof ApiError && error.status === 401) {
        forget(user.id)
        onSignedOut()
      }
      throw error
    } finally {
      publish()
    }
  }

  /** Reads from the server, or from the copy on this device while it is unreachable. */
  async function read<T>(name: (typeof CACHES)[number], forCache: (value: T) => T = (v) => v): Promise<T> {
    const key = cacheKey(user.id, name)
    const cached = () => {
      const raw = storage.get(key)
      return raw ? { value: JSON.parse(raw) as T } : null
    }
    // While it's down don't make every screen wait for a timeout. `retry` watches for its return.
    if (!reachable) {
      const copy = cached()
      if (copy) return copy.value
    }
    try {
      const value = await call<T>('GET', `/${name}`)
      storage.set(key, JSON.stringify(forCache(value)))
      return value
    } catch (error) {
      const copy = error instanceof UnreachableError ? cached() : null
      if (copy) return copy.value
      throw error
    }
  }

  // Session writes go one at a time, so an older version can't land after a newer one.
  let queue: Promise<unknown> = Promise.resolve()
  function inOrder<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task)
    queue = result.catch(() => {})
    return result
  }

  /** Sends one waiting session. Only throws when the server refuses it for good. */
  async function send(id: string) {
    const item = outbox.get(id)
    if (!item) return
    try {
      await call('PUT', `/sessions/${id}`, item.session)
      if (outbox.get(id)?.version === item.version) outbox.remove(id)
    } catch (error) {
      if (isFinal(error)) throw error
      outbox.update(id, { waiting: true })
    } finally {
      publish()
    }
  }

  async function listSessions(): Promise<Session[]> {
    const stored = await read<Session[]>('sessions', (all) => all.slice(0, CACHED_SESSIONS))
    const waiting = outbox.list().map((i) => i.session)
    return [...stored.filter((s) => !waiting.some((w) => w.id === s.id)), ...waiting]
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  }

  let retrying: Promise<void> | null = null
  async function retryNow() {
    const items = outbox.list()
    if (items.length === 0) {
      if (!reachable) await call('GET', '/me').catch(() => {})
      return
    }
    for (const { session } of items) {
      await inOrder(() => send(session.id)).catch((error: Error) => {
        outbox.update(session.id, { rejected: error.message })
        publish()
      })
      if (!reachable) return
    }
  }

  return {
    listExercises: () => read('exercises'),
    saveExercise: (e) => call('PUT', `/exercises/${e.id}`, e),
    listWorkouts: () => read('workouts'),
    saveWorkout: (w) => call('PUT', `/workouts/${w.id}`, w),
    getSettings: () => read('settings'),
    saveSettings: (s) => call('PUT', '/settings', s),

    listSessions,
    async saveSession(input) {
      const session: Session = { ...input, userId: user.id }
      const earlier = outbox.get(session.id)
      outbox.put(session)
      try {
        await inOrder(() => send(session.id))
      } catch (error) {
        // Refused: hand it back to the form, which still holds what was typed.
        if (earlier) outbox.restore(earlier)
        else outbox.remove(session.id)
        publish()
        throw error
      }
      return session
    },
    deleteSession: (id) => inOrder(async () => {
      await call('DELETE', `/sessions/${id}`)
      outbox.remove(id)
      publish()
    }),

    async previousPerformance(workoutId, exerciseIds, before) {
      // The server doesn't know about waiting sessions, so work it out here if there are any.
      if (reachable && outbox.list().length === 0) {
        const query = new URLSearchParams([['workoutId', workoutId], ...exerciseIds.map((id) => ['exerciseId', id])])
        if (before) query.set('before', before)
        try {
          return await call('GET', `/previous?${query}`)
        } catch (error) {
          if (!(error instanceof UnreachableError)) throw error
        }
      }
      const sessions = await listSessions()
      return exerciseIds.flatMap((id) => findPrevious(sessions, workoutId, id, before) ?? [])
    },

    sync: {
      status: () => status,
      subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
      retry: () => (retrying ??= retryNow().finally(() => { retrying = null })),
    },
  }
}

export const httpBackend: Backend = {
  async currentUser() {
    try {
      const me = await request<SignedInUser>('GET', '/api/me')
      // Someone else has signed in on this device since.
      const last = lastUser()
      if (last && last.user.id !== me.user.id) forget(last.user.id)
      storage.set(LAST_USER, JSON.stringify(me))
      return me
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        const last = lastUser()
        if (last) forget(last.user.id)
        return null
      }
      // The server is down, but this device was signed in: carry on with its copy.
      const last = lastUser()
      if (last) return last
      throw error
    }
  },
  async signOut(user) {
    await request('POST', '/eltam/sign-out')
    forget(user.id)
  },
  forUser: createApi,
}
