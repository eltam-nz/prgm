import { findPrevious } from '@prgm/shared'
import type { Exercise, MuscleGroup, Session, Settings, User, Workout } from '@prgm/shared'
import type { Api, Backend, SyncStatus } from './api'
import { createSampleData } from './sampleData'
import { storage, userKey } from './storage'

/** Sample data for the preview, which has no server. Lives in this browser only. */

export interface UserData {
  exercises: Exercise[]
  workouts: Workout[]
  sessions: Session[]
  settings: Settings
}

const SAMPLE = { user: { id: 'sample-user', name: 'You' }, canSignOut: false }
const SYNCED: SyncStatus = { reachable: true, waiting: 0, rejected: [] }

export function resetSampleData(userId: string) {
  storage.remove(userKey(userId, 'data'))
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item]
}

function createApi(user: User): Api {
  const key = userKey(user.id, 'data')

  function read(): UserData {
    const raw = storage.get(key)
    if (raw) return JSON.parse(raw) as UserData
    const data = createSampleData(user.id, new Date())
    storage.set(key, JSON.stringify(data))
    return data
  }
  function write(change: Partial<UserData>) {
    storage.set(key, JSON.stringify({ ...read(), ...change }))
  }

  return {
    async listExercises() {
      // Previews saved before exercises could have several muscles have just one.
      return (read().exercises as (Exercise & { muscleGroup?: MuscleGroup })[])
        .map((e) => ({ ...e, muscleGroups: e.muscleGroups ?? [e.muscleGroup!] }))
        .sort((a, b) => a.name.localeCompare(b.name))
    },
    async saveExercise(input) {
      const exercise = { ...input, userId: user.id }
      write({ exercises: upsert(read().exercises, exercise) })
      return exercise
    },
    async listWorkouts() {
      return read().workouts.filter((w) => !w.archived)
    },
    async saveWorkout(input) {
      const workout = { ...input, userId: user.id }
      write({ workouts: upsert(read().workouts, workout) })
      return workout
    },
    async listSessions() {
      return read().sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    },
    async saveSession(input) {
      const session = { ...input, userId: user.id }
      write({ sessions: upsert(read().sessions, session) })
      return session
    },
    async deleteSession(id) {
      write({ sessions: read().sessions.filter((s) => s.id !== id) })
    },
    async previousPerformance(workoutId, exerciseIds, before) {
      const { sessions } = read()
      return exerciseIds.flatMap((id) => findPrevious(sessions, workoutId, id, before) ?? [])
    },
    async getSettings() {
      // Previews saved before backgrounds existed have no value for it.
      return { ...read().settings, background: read().settings.background ?? 'sand' }
    },
    async saveSettings(input) {
      const settings = { ...input, userId: user.id }
      write({ settings })
      return settings
    },
    sync: { status: () => SYNCED, subscribe: () => () => {}, retry: async () => {} },
  }
}

export const mockBackend: Backend = {
  async currentUser() {
    return SAMPLE
  },
  async signIn() {
    return SAMPLE
  },
  async signOut() {},
  forUser: createApi,
}
