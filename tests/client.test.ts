/** The browser's client talking to the real server, with a network that can fail. */
import { beforeEach, expect, it, vi } from 'vitest'
import type { Input, Session } from '@prgm/shared'
import { buildApp } from '../server/src/app'
import { openDb } from '../server/src/db'
import { createStore } from '../server/src/store'
import { createUser } from '../server/src/users'
import type { Store } from '../server/src/store'
import type { Api } from '../web/src/api/api'
import { ApiError, UnreachableError } from '../web/src/api/errors'
import { httpBackend } from '../web/src/api/httpBackend'
import { storage } from '../web/src/api/storage'
import { standInEltam } from './standInEltam'

type Network = 'up' | 'down' | 'lost-reply' | 'wifi-login-page'
let network: Network
let cookie = ''
let app: Awaited<ReturnType<typeof buildApp>>
let db: ReturnType<typeof openDb>
let store: Store
let api: Api
let calls: string[]
const signedOut = vi.fn()
const saved = new Map<string, string>()

beforeEach(async () => {
  network = 'up'
  cookie = 'person=matt'
  calls = []
  signedOut.mockClear()
  saved.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
    removeItem: (k: string) => saved.delete(k),
  })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url}`)
    if (network === 'down') throw new TypeError('Failed to fetch')
    if (network === 'wifi-login-page') return new Response('<html>Welcome to GymWifi</html>')
    if (url === '/eltam/sign-out') {
      cookie = ''
      return new Response(null, { status: 204 })
    }
    const res = await app.inject({
      method: init.method as 'GET', url, ...(init.body ? { payload: init.body as string } : {}),
      headers: { ...(init.headers as Record<string, string>), cookie },
    })
    if (network === 'lost-reply') throw new TypeError('Failed to fetch')
    return new Response(res.statusCode === 204 ? null : res.body, { status: res.statusCode })
  })
  db = openDb(':memory:')
  createUser(db, { id: 'owner', name: 'You' })
  app = await buildApp({ db, eltam: standInEltam, links: new Map([['matt', 'owner']]) })
  store = createStore(db, 'owner')
  store.saveWorkout({ id: 'push', name: 'Push', archived: false, exercises: [{ exerciseId: 'bench-press', sets: 3 }] })
  await open()
})
/** Loads the app afresh, as a reload would. */
async function open() {
  const me = await httpBackend.currentUser()
  api = httpBackend.forUser(me!.user, signedOut)
}

const session = (id: string, day: number, weightKg = 80, workoutId = 'push'): Input<Session> => ({
  id, workoutId, workoutName: 'Push', startedAt: `2026-01-0${day}T10:00:00.000Z`, finishedAt: `2026-01-0${day}T11:00:00.000Z`,
  exercises: [{
    exerciseId: 'bench-press', exerciseName: 'Bench Press', target: { sets: 3 },
    sets: [{ position: 1, weightKg, reps: 8 }],
  }],
})
const onServer = () => store.listSessions().map((s) => [s.id, s.exercises[0]!.sets[0]!.weightKg])
const SYNCED = { reachable: true, waiting: 0, rejected: [] }

it('saves straight to the server, without ever showing as waiting', async () => {
  const seen: number[] = []
  api.sync.subscribe(() => seen.push(api.sync.status().waiting))
  await api.saveSession(session('a', 1))
  expect(onServer()).toEqual([['a', 80]])
  expect(seen).toEqual([])
  expect(await api.listSessions()).toEqual(store.listSessions())
  expect(await api.previousPerformance('push', ['bench-press'])).toMatchObject([{ sessionId: 'a', sameWorkout: true }])
})

it('keeps a session finished offline through a reload, uses it, then sends it', async () => {
  await api.saveSession(session('a', 1))
  await Promise.all([api.listSessions(), api.listWorkouts(), api.listExercises(), api.getSettings()])
  network = 'down'
  await api.saveSession(session('b', 2, 85))
  expect(api.sync.status()).toEqual({ reachable: false, waiting: 1, rejected: [] })

  await open()
  expect((await api.listSessions()).map((s) => s.id)).toEqual(['b', 'a'])
  expect(await api.listWorkouts()).toHaveLength(1)
  expect(await api.previousPerformance('push', ['bench-press'])).toMatchObject([{ sessionId: 'b', sets: [{ weightKg: 85 }] }])
  expect(onServer()).toEqual([['a', 80]])

  await api.sync.retry()
  expect(api.sync.status().waiting).toBe(1)
  network = 'up'
  await api.sync.retry()
  expect(api.sync.status()).toEqual(SYNCED)
  expect(onServer()).toEqual([['b', 85], ['a', 80]])
})

it('does not duplicate a session whose reply was lost', async () => {
  network = 'lost-reply'
  await api.saveSession(session('a', 1))
  expect(api.sync.status().waiting).toBe(1)
  network = 'up'
  await api.sync.retry()
  expect(api.sync.status()).toEqual(SYNCED)
  expect(onServer()).toEqual([['a', 80]])
})

it('sends the latest version when a waiting session is edited', async () => {
  network = 'down'
  await api.saveSession(session('a', 1, 80))
  network = 'up'
  await Promise.all([api.sync.retry(), api.saveSession(session('a', 1, 90))])
  expect(onServer()).toEqual([['a', 90]])
  expect(api.sync.status()).toEqual(SYNCED)
})

it('hands a refused session back instead of queueing it', async () => {
  await expect(api.saveSession(session('a', 1, 80, 'no-such-workout'))).rejects.toBeInstanceOf(ApiError)
  expect(await api.listSessions()).toEqual([])
  expect(api.sync.status()).toEqual(SYNCED)
})

it('reports a waiting session the server refuses, sends the others, and lets it be deleted', async () => {
  network = 'down'
  await api.saveSession(session('bad', 1, 80, 'no-such-workout'))
  await api.saveSession(session('good', 2))
  network = 'up'
  await api.sync.retry()
  expect(onServer()).toEqual([['good', 80]])
  expect(api.sync.status()).toMatchObject({ waiting: 0, rejected: [{ id: 'bad', workoutName: 'Push' }] })
  expect((await api.listSessions()).map((s) => s.id)).toEqual(['good', 'bad'])
  await api.deleteSession('bad')
  expect(api.sync.status()).toEqual(SYNCED)
})

it('does not mistake a Wi-Fi login page for the server', async () => {
  network = 'wifi-login-page'
  await api.saveSession(session('a', 1))
  expect(api.sync.status()).toMatchObject({ reachable: false, waiting: 1 })
})

it('does not wait on the network for each read while the server is away', async () => {
  await api.listWorkouts()
  network = 'down'
  await api.listWorkouts()
  calls = []
  await api.listWorkouts()
  expect(calls).toEqual([])
  network = 'up'
  await api.sync.retry()
  await api.listWorkouts()
  expect(calls).toEqual(['GET /api/me', 'GET /api/workouts'])
})

it('says so when there is nothing on the device to fall back on', async () => {
  network = 'down'
  await expect(api.listWorkouts()).rejects.toBeInstanceOf(UnreachableError)
  await expect(api.saveExercise((await onlineExercise())!)).rejects.toBeInstanceOf(UnreachableError)
})
const onlineExercise = async () => store.listExercises()[0]

it('keeps unsent work when the login ends mid-session, and clears the rest', async () => {
  await api.listSessions()
  cookie = ''
  await api.saveSession(session('a', 1))
  expect(signedOut).toHaveBeenCalled()
  expect(leftBehind()).toEqual([])
  expect(await httpBackend.currentUser()).toBeNull()

  // Someone else using this device sees none of it, and doesn't send it as theirs.
  cookie = 'person=robin'
  await open()
  expect(await api.listSessions()).toEqual([])
  expect(api.sync.status().waiting).toBe(0)
  await api.sync.retry()
  expect(onServer()).toEqual([])

  cookie = 'person=matt'
  await open()
  expect(api.sync.status().waiting).toBe(1)
  await api.sync.retry()
  expect(onServer()).toEqual([['a', 80]])

  await httpBackend.signOut!((await httpBackend.currentUser())!.user)
  expect(await httpBackend.currentUser()).toBeNull()
  expect(leftBehind()).toEqual([])
  expect(storage.get('prgm:v1:owner:outbox')).toBeNull()
})
const leftBehind = () => [...saved.keys()].filter((k) => k.includes('cache') || k.includes('last-user'))
