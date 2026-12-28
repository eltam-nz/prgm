import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { findPrevious } from '@prgm/shared'
import type { Exercise, Input, Session, Workout } from '@prgm/shared'
import { buildApp } from './app'
import { migrate, openDb } from './db'
import type { Db } from './db'
import { migrations } from './migrations'
import { createStore } from './store'
import { standInEltam } from '../../tests/standInEltam'
import { accountFor, createUser, readLinks, waitingAccounts } from './users'

let db: Db
let app: Awaited<ReturnType<typeof buildApp>>
beforeEach(async () => {
  db = openDb(':memory:')
  // An account from before Eltam, and the person it belongs to.
  createUser(db, { id: 'owner', name: 'You' })
  app = await build()
})

const build = (webDir: string | null = null) =>
  buildApp({ db, webDir, eltam: standInEltam, links: readLinks(db, 'matt:owner') })

type Method = 'GET' | 'PUT' | 'POST' | 'DELETE'
async function call(method: Method, url: string, payload?: object, person = 'matt') {
  const res = await app.inject({ method, url, ...(payload && { payload }), cookies: { person } })
  return { status: res.statusCode, body: res.body ? res.json() : null }
}

const workout = (id: string, ...exerciseIds: string[]): Input<Workout> => ({
  id, name: id, archived: false,
  exercises: exerciseIds.map((exerciseId) => ({ exerciseId, sets: 3 })),
})
const session = (id: string, workoutId: string, startedAt: string, exerciseId = 'bench-press', weightKg = 80): Input<Session> => ({
  id, workoutId, workoutName: workoutId, startedAt, finishedAt: startedAt,
  exercises: [{
    exerciseId, exerciseName: exerciseId, target: { sets: 3 },
    sets: [{ position: 1, weightKg, reps: 8 }, { position: 3, weightKg: 61.23496995, reps: 6 }],
  }],
})
const put = <T extends { id: string }>(kind: string, item: T) => call('PUT', `/api/${kind}/${item.id}`, item)

describe('a new install', () => {
  it('starts with the library, no workouts and default settings', async () => {
    expect((await call('GET', '/api/exercises')).body).toHaveLength(40)
    expect((await call('GET', '/api/workouts')).body).toEqual([])
    expect((await call('GET', '/api/settings')).body).toEqual({ userId: 'owner', unit: 'kg', background: 'sand' })
    expect((await call('GET', '/api/health')).body).toEqual({ ok: true })
  })
  it('keeps the same account on restart', async () => {
    const me = { user: { id: 'owner', name: 'Matt' } }
    expect((await call('GET', '/api/me')).body).toEqual(me)
    app = await build()
    expect((await call('GET', '/api/me')).body).toEqual(me)
  })
})

describe('exercises', () => {
  it('saves, edits and archives', async () => {
    const e: Input<Exercise> = { id: 'x1', name: ' Zercher Squat ', muscleGroups: ['Quads'], equipment: 'Barbell', notes: '', archived: false }
    expect((await put('exercises', e)).body).toEqual({ ...e, name: 'Zercher Squat', userId: 'owner' })
    await put('exercises', { ...e, archived: true })
    const list = (await call('GET', '/api/exercises')).body as Exercise[]
    expect(list.filter((x) => x.id === 'x1')).toEqual([{ ...e, name: 'Zercher Squat', userId: 'owner', archived: true }])
  })
  it('takes several muscles, tidies them, and needs at least one', async () => {
    const e = { id: 'x1', name: 'Row', equipment: 'Barbell', notes: '', archived: false }
    const saved = await put('exercises', { ...e, muscleGroups: ['Biceps', 'Back', 'Biceps'] })
    expect(saved.body.muscleGroups).toEqual(['Back', 'Biceps'])
    const list = (await call('GET', '/api/exercises')).body as Exercise[]
    expect(list.find((x) => x.id === 'x1')!.muscleGroups).toEqual(['Back', 'Biceps'])
    expect((await put('exercises', { ...e, muscleGroups: [] })).status).toBe(400)
    expect((await put('exercises', { ...e, muscleGroups: ['Wings'] })).status).toBe(400)
  })
  it('refuses a duplicate name whatever its case', async () => {
    const e = { id: 'x1', name: 'bench PRESS', muscleGroups: ['Chest'], equipment: 'Barbell', notes: '', archived: false }
    expect((await put('exercises', e)).status).toBe(409)
  })
})

describe('workouts', () => {
  it('keeps exercise order through edits and hides archived ones', async () => {
    await put('workouts', workout('a', 'deadlift', 'bench-press'))
    await put('workouts', workout('b', 'dip'))
    await put('workouts', workout('a', 'bench-press', 'dip', 'deadlift'))
    let list = (await call('GET', '/api/workouts')).body as Workout[]
    expect(list.map((w) => w.id)).toEqual(['a', 'b'])
    expect(list[0]!.exercises.map((e) => e.exerciseId)).toEqual(['bench-press', 'dip', 'deadlift'])
    await put('workouts', { ...workout('a', 'dip'), archived: true })
    list = (await call('GET', '/api/workouts')).body
    expect(list.map((w) => w.id)).toEqual(['b'])
  })
  it('leaves the old version untouched when an edit fails', async () => {
    await put('workouts', workout('a', 'dip'))
    expect((await put('workouts', workout('a', 'bench-press', 'no-such-exercise'))).status).toBe(409)
    const list = (await call('GET', '/api/workouts')).body as Workout[]
    expect(list[0]!.exercises.map((e) => e.exerciseId)).toEqual(['dip'])
  })
})

describe('sessions', () => {
  beforeEach(async () => { await put('workouts', workout('push', 'bench-press')) })

  it('returns exactly what was saved, newest first, and can be sent twice', async () => {
    const old = session('old', 'push', '2026-01-01T10:00:00.000Z')
    const recent = session('recent', 'push', '2026-01-08T10:00:00.000Z')
    await put('sessions', recent)
    await put('sessions', old)
    expect((await put('sessions', old)).body).toEqual({ ...old, userId: 'owner' })
    expect((await call('GET', '/api/sessions')).body).toEqual([
      { ...recent, userId: 'owner' }, { ...old, userId: 'owner' },
    ])
  })
  it('replaces the sets when edited, and deletes them with the session', async () => {
    const s = session('s', 'push', '2026-01-01T10:00:00.000Z')
    await put('sessions', s)
    await put('sessions', { ...s, exercises: [{ ...s.exercises[0]!, sets: [{ position: 2, weightKg: 0, reps: 5 }] }] })
    expect((await call('GET', '/api/sessions')).body[0].exercises[0].sets).toEqual([{ position: 2, weightKg: 0, reps: 5 }])
    expect((await call('DELETE', '/api/sessions/s')).status).toBe(204)
    expect((await call('DELETE', '/api/sessions/s')).status).toBe(204)
    expect(db.prepare('SELECT count(*) AS n FROM sets').get()).toEqual({ n: 0 })
  })
  it('keeps history when the exercise is renamed and the workout is deleted', async () => {
    const s = session('s', 'push', '2026-01-01T10:00:00.000Z')
    await put('sessions', s)
    await put('exercises', { id: 'bench-press', name: 'Flat Bench', muscleGroups: ['Chest'], equipment: 'Barbell', notes: '', archived: true } as Input<Exercise>)
    await put('workouts', { ...workout('push', 'dip'), name: 'Renamed', archived: true })
    expect((await call('GET', '/api/sessions')).body).toEqual([{ ...s, userId: 'owner' }])
  })
  it('stores times in one format, so other time zones sort correctly', async () => {
    const { body } = await put('sessions', session('s', 'push', '2026-01-01T10:00:00+13:00'))
    expect(body.startedAt).toBe('2025-12-31T21:00:00.000Z')
  })
  it.each([
    ['no exercises', { exercises: [] }],
    ['a bad time', { startedAt: 'yesterday' }],
    ['no workout', { workoutId: undefined }],
  ])('refuses %s', async (_what, change) => {
    const res = await call('PUT', '/api/sessions/s', { ...session('s', 'push', '2026-01-01T10:00:00Z'), ...change })
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual(expect.any(String))
  })
  it.each([[{ reps: 0 }], [{ reps: 2.5 }], [{ weightKg: -1 }], [{ weightKg: '80' }]])('refuses a set with %j', async (change) => {
    const s = session('s', 'push', '2026-01-01T10:00:00Z')
    const sets = [{ position: 1, weightKg: 80, reps: 8, ...change }]
    expect((await call('PUT', '/api/sessions/s', { ...s, exercises: [{ ...s.exercises[0], sets }] })).status).toBe(400)
  })
})

describe('previous performance', () => {
  it('prefers the same workout, falls back to any, and honours "before"', async () => {
    for (const id of ['heavy', 'light', 'fresh']) await put('workouts', workout(id, 'bench-press'))
    await put('sessions', session('h', 'heavy', '2026-01-01T10:00:00.000Z'))
    await put('sessions', session('l', 'light', '2026-01-04T10:00:00.000Z'))
    const ask = async (query: string) => (await call('GET', `/api/previous?${query}`)).body
    expect(await ask('workoutId=heavy&exerciseId=bench-press&exerciseId=dip')).toMatchObject([{ sessionId: 'h', sameWorkout: true }])
    expect(await ask('workoutId=fresh&exerciseId=bench-press')).toMatchObject([{ sessionId: 'l', sameWorkout: false }])
    expect(await ask('workoutId=fresh&exerciseId=bench-press&before=2026-01-04T10:00:00.000Z')).toMatchObject([{ sessionId: 'h' }])
    expect(await ask('workoutId=fresh')).toEqual([])
  })

  it('agrees with the rule in the shared package on random histories', () => {
    const store = createStore(db, 'owner')
    const workouts = ['w1', 'w2', 'w3']
    const exercises = ['bench-press', 'dip', 'deadlift']
    for (const id of workouts) store.saveWorkout(workout(id, ...exercises))
    let seed = 7
    const pick = <T>(list: T[]): T => list[(seed = (seed * 1103515245 + 12345) % 2147483648) % list.length]!
    for (let day = 0; day < 60; day++) {
      const at = new Date(Date.UTC(2026, 0, 1 + ((day * 37) % 60))).toISOString()
      store.saveSession(session(`s${day}`, pick(workouts), at, pick(exercises), day))
    }
    const sessions = store.listSessions()
    for (const w of [...workouts, 'unknown']) for (const e of exercises) for (const before of [undefined, ...sessions.map((s) => s.startedAt)]) {
      expect(store.previousPerformance(w, [e], before)[0] ?? null).toEqual(findPrevious(sessions, w, e, before))
    }
  })
})

describe('separate accounts', () => {
  it('never mix, even with the same ids', async () => {
    createUser(db, { id: 'other', name: 'Other' })
    const other = createStore(db, 'other')
    other.saveWorkout(workout('push', 'bench-press'))
    other.saveSession(session('s', 'push', '2026-01-01T10:00:00.000Z', 'bench-press', 200))

    expect((await call('GET', '/api/sessions')).body).toEqual([])
    expect((await call('GET', '/api/workouts')).body).toEqual([])
    expect((await call('GET', '/api/previous?workoutId=push&exerciseId=bench-press')).body).toEqual([])
    // The owner has no "push" workout, and can't lean on the other account's.
    expect((await put('sessions', session('s', 'push', '2026-01-02T10:00:00.000Z'))).status).toBe(409)

    await put('workouts', { ...workout('push', 'dip'), name: 'Mine' })
    await put('sessions', session('s', 'push', '2026-01-02T10:00:00.000Z'))
    await call('DELETE', '/api/sessions/s')
    expect(other.listWorkouts()[0]).toMatchObject({ name: 'push', exercises: [{ exerciseId: 'bench-press' }] })
    expect(other.listSessions()[0]!.exercises[0]!.sets[0]!.weightKg).toBe(200)
  })
  it('ignore a user id sent by the browser', async () => {
    createUser(db, { id: 'other', name: 'Other' })
    const { body } = await call('PUT', '/api/workouts/w', { ...workout('w', 'dip'), userId: 'other' })
    expect(body.userId).toBe('owner')
    expect(createStore(db, 'other').listWorkouts()).toEqual([])
  })
})

describe('signing in with Eltam', () => {
  it('guards every address except the health check', async () => {
    const routes: [Method, string][] = [
      ['GET', '/api/me'], ['GET', '/api/exercises'], ['PUT', '/api/exercises/x'], ['GET', '/api/workouts'],
      ['PUT', '/api/workouts/x'], ['GET', '/api/sessions'], ['PUT', '/api/sessions/x'], ['DELETE', '/api/sessions/x'],
      ['GET', '/api/previous?workoutId=x'], ['GET', '/api/settings'], ['PUT', '/api/settings'], ['GET', '/'], ['GET', '/nope'],
    ]
    for (const [method, url] of routes) expect((await call(method, url, undefined, 'nobody')).status, `${method} ${url}`).toBe(401)
    expect((await call('GET', '/api/health', undefined, 'nobody')).status).toBe(200)
    for (const url of ['/api/login', '/api/logout']) expect((await call('POST', url)).status).toBe(404)
  })
  it('gives each person their own data, and nobody else’s', async () => {
    await put('workouts', workout('push', 'bench-press'))
    await put('sessions', session('s', 'push', '2026-01-02T10:00:00.000Z'))
    const robin = (method: Method, url: string, body?: object) => call(method, url, body, 'robin')
    expect((await robin('GET', '/api/me')).body.user).toMatchObject({ name: 'Robin' })
    expect((await robin('GET', '/api/exercises')).body).toHaveLength(40)
    expect((await robin('GET', '/api/workouts')).body).toEqual([])
    expect((await robin('GET', '/api/sessions')).body).toEqual([])
    await robin('DELETE', '/api/sessions/s')
    await robin('PUT', '/api/workouts/push', { ...workout('push', 'dip'), name: 'Theirs', userId: 'owner' })
    expect((await call('GET', '/api/sessions')).body).toHaveLength(1)
    expect((await call('GET', '/api/workouts')).body[0]).toMatchObject({ name: 'push', exercises: [{ exerciseId: 'bench-press' }] })
  })
  it('links the old account once, then goes only by Eltam’s id', () => {
    const links = readLinks(db, ' Matt : owner ')
    const log: string[] = []
    const account = (id: string, username: string, name = 'X') => accountFor(db, { id, username, name }, links, (m) => log.push(m))
    // Signing in first doesn't get you someone else's data.
    expect(account('r', 'robin').id).not.toBe('owner')
    expect(waitingAccounts(db)).toEqual(['owner'])
    expect(account('m', 'MATT', 'Matt')).toEqual({ id: 'owner', name: 'Matt' })
    expect(account('m', 'renamed', 'Matthew')).toEqual({ id: 'owner', name: 'Matthew' })
    // Someone who takes the old username later starts empty.
    const later = account('z', 'matt')
    expect(later.id).not.toBe('owner')
    expect(account('z', 'matt')).toEqual(later)
    expect(waitingAccounts(db)).toEqual([])
    expect(log).toHaveLength(3)
  })
  it('refuses a link that could give data to the wrong person', () => {
    expect(readLinks(db, '').size).toBe(0)
    for (const bad of ['matt', 'matt:', ':owner', 'matt:nobody', 'matt:owner,robin:owner', 'matt:owner,MATT:owner', 'a:b:c']) {
      expect(() => readLinks(db, bad), bad).toThrow(/ELTAM_LINK/)
    }
  })
})

describe('errors', () => {
  it('answers in JSON without leaking details', async () => {
    expect(await call('GET', '/api/nope')).toMatchObject({ status: 404, body: { error: 'Not found' } })
    const bad = await app.inject({ method: 'PUT', url: '/api/settings', payload: '{', headers: { 'content-type': 'application/json' }, cookies: { person: 'matt' } })
    expect(bad.statusCode).toBe(400)
    db.exec('DROP TABLE sets')
    expect(await call('GET', '/api/sessions')).toMatchObject({ status: 500, body: { error: 'Something went wrong on the server' } })
  })
})

describe('the web app', () => {
  it('is served for page addresses, but never in place of the API', async () => {
    const webDir = mkdtempSync(join(tmpdir(), 'prgm-'))
    mkdirSync(join(webDir, 'assets'))
    writeFileSync(join(webDir, 'index.html'), '<h1>app</h1>')
    writeFileSync(join(webDir, 'assets/a.js'), '1')
    app = await build(webDir)
    const get = (url: string, accept = 'text/html') => app.inject({ url, headers: { accept }, cookies: { person: 'matt' } })
    for (const url of ['/', '/progress/sessions/abc']) expect(await get(url)).toMatchObject({ statusCode: 200, body: '<h1>app</h1>' })
    expect((await get('/')).headers['cache-control']).toBe('private, no-store')
    expect((await get('/assets/a.js')).headers['cache-control']).toContain('immutable')
    expect((await get('/assets/gone.js', '*/*')).statusCode).toBe(404)
    expect((await get('/api/nope')).statusCode).toBe(404)
    expect((await get('/../package.json', '*/*')).statusCode).toBe(404)
  })
})

describe('migrations', () => {
  it('bring a first-version database up to date without losing anything', () => {
    const old = new Database(':memory:')
    migrate(old, migrations.slice(0, 1))
    old.exec(`
      INSERT INTO users VALUES ('owner', 'You', '2026-01-01');
      INSERT INTO logins VALUES ('hash', 'owner', '2030-01-01');
      INSERT INTO exercises VALUES ('owner', 'mine', 'My Row', 'Back', 'Cable', 'slow', 1);
      INSERT INTO workouts VALUES ('owner', 'w', 'Pull', 0, '2026-01-01');
      INSERT INTO workout_exercises VALUES ('owner', 'w', 'mine', 1, 4, 6, 8);
      INSERT INTO sessions VALUES ('owner', 's', 'w', 'Pull', '2026-01-02', '2026-01-02');
      INSERT INTO session_exercises VALUES ('owner', 's', 'mine', 1, 'My Row', 4, 6, 8);
      INSERT INTO sets VALUES ('owner', 's', 'mine', 1, 62.5, 8);`)
    migrate(old)
    const store = createStore(old, 'owner')
    expect(store.listExercises()).toEqual([
      { id: 'mine', userId: 'owner', name: 'My Row', muscleGroups: ['Back'], equipment: 'Cable', notes: 'slow', archived: true },
    ])
    expect(store.listWorkouts()[0]!.exercises).toEqual([{ exerciseId: 'mine', sets: 4 }])
    expect(store.listSessions()[0]!.exercises).toEqual([
      { exerciseId: 'mine', exerciseName: 'My Row', target: { sets: 4 }, sets: [{ position: 1, weightKg: 62.5, reps: 8 }] },
    ])
    expect(waitingAccounts(old)).toEqual(['owner'])
    expect(old.prepare('SELECT * FROM logins').all()).toEqual([])
    expect(old.pragma('foreign_key_check')).toEqual([])
  })
  it('run once, roll back on failure and refuse a newer database', () => {
    migrate(db)
    expect(db.pragma('user_version', { simple: true })).toBe(migrations.length)
    expect(() => migrate(db, [...migrations, 'CREATE TABLE extra (id TEXT); NONSENSE'])).toThrow()
    expect(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'extra'").get()).toBeUndefined()
    expect(() => migrate(db, [])).toThrow(/newer version/)
  })
})
