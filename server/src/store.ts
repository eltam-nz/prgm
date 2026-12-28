import type {
  Exercise, Input, LoggedSet, PreviousPerformance, Session, SessionExercise, Settings, Workout, WorkoutExercise,
} from '@prgm/shared'
import type { Db } from './db'

/**
 * All reads and writes of training data, bound to one account. Nothing outside
 * this file touches those tables, and every statement here filters on user_id.
 */
export type Store = ReturnType<typeof createStore>

type Row<T> = Omit<T, 'archived'> & { archived: number }

export function createStore(db: Db, userId: string) {
  function getSessions(id?: string): Session[] {
    const only = id === undefined ? '' : 'AND s.id = @id'
    const params = id === undefined ? { userId } : { userId, id }
    const sessions = db.prepare(`
      SELECT s.id, s.user_id AS userId, s.workout_id AS workoutId, s.workout_name AS workoutName,
             s.started_at AS startedAt, s.finished_at AS finishedAt
      FROM sessions s WHERE s.user_id = @userId ${only}
      ORDER BY s.started_at DESC, s.id`).all(params) as Omit<Session, 'exercises'>[]

    interface SetRow extends LoggedSet {
      sessionId: string; exerciseId: string; exerciseName: string
      targetSets: number; repMin: number | null; repMax: number | null
    }
    const rows = db.prepare(`
      SELECT e.session_id AS sessionId, e.exercise_id AS exerciseId, e.exercise_name AS exerciseName,
             e.target_sets AS targetSets, e.rep_min AS repMin, e.rep_max AS repMax,
             x.position, x.weight_kg AS weightKg, x.reps
      FROM session_exercises e JOIN sets x USING (user_id, session_id, exercise_id)
      WHERE e.user_id = @userId ${only.replace('s.id', 'e.session_id')}
      ORDER BY e.session_id, e.position, x.position`).all(params) as SetRow[]

    const exercises = new Map<string, SessionExercise[]>()
    for (const r of rows) {
      let list = exercises.get(r.sessionId)
      if (!list) exercises.set(r.sessionId, (list = []))
      let entry = list.at(-1)
      if (entry?.exerciseId !== r.exerciseId) {
        entry = {
          exerciseId: r.exerciseId, exerciseName: r.exerciseName,
          target: { sets: r.targetSets, repMin: r.repMin, repMax: r.repMax }, sets: [],
        }
        list.push(entry)
      }
      entry!.sets.push({ position: r.position, weightKg: r.weightKg, reps: r.reps })
    }
    return sessions.map((s) => ({ ...s, exercises: exercises.get(s.id) ?? [] }))
  }

  return {
    listExercises(): Exercise[] {
      const rows = db.prepare(`
        SELECT id, user_id AS userId, name, muscle_group AS muscleGroup, equipment, notes, archived
        FROM exercises WHERE user_id = ? ORDER BY name`).all(userId) as Row<Exercise>[]
      return rows.map((r) => ({ ...r, archived: r.archived === 1 }))
    },

    saveExercise(e: Input<Exercise>): Exercise {
      db.prepare(`
        INSERT INTO exercises (user_id, id, name, muscle_group, equipment, notes, archived)
        VALUES (@userId, @id, @name, @muscleGroup, @equipment, @notes, @archived)
        ON CONFLICT (user_id, id) DO UPDATE SET
          name = excluded.name, muscle_group = excluded.muscle_group, equipment = excluded.equipment,
          notes = excluded.notes, archived = excluded.archived`)
        .run({ ...e, userId, archived: e.archived ? 1 : 0 })
      return { ...e, userId }
    },

    /** Leaves out archived workouts, oldest first. */
    listWorkouts(): Workout[] {
      const workouts = db.prepare(`
        SELECT id, user_id AS userId, name, archived FROM workouts
        WHERE user_id = ? AND archived = 0 ORDER BY created_at, rowid`).all(userId) as Row<Omit<Workout, 'exercises'>>[]
      const exercises = db.prepare(`
        SELECT exercise_id AS exerciseId, sets, rep_min AS repMin, rep_max AS repMax
        FROM workout_exercises WHERE user_id = ? AND workout_id = ? ORDER BY position`)
      return workouts.map((w) => ({
        ...w, archived: w.archived === 1, exercises: exercises.all(userId, w.id) as WorkoutExercise[],
      }))
    },

    saveWorkout: db.transaction((w: Input<Workout>): Workout => {
      db.prepare(`
        INSERT INTO workouts (user_id, id, name, archived, created_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (user_id, id) DO UPDATE SET name = excluded.name, archived = excluded.archived`)
        .run(userId, w.id, w.name, w.archived ? 1 : 0, new Date().toISOString())
      db.prepare('DELETE FROM workout_exercises WHERE user_id = ? AND workout_id = ?').run(userId, w.id)
      const insert = db.prepare(`
        INSERT INTO workout_exercises (user_id, workout_id, exercise_id, position, sets, rep_min, rep_max)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
      w.exercises.forEach((e, i) => insert.run(userId, w.id, e.exerciseId, i + 1, e.sets, e.repMin, e.repMax))
      return { ...w, userId }
    }),

    /** Newest first. */
    listSessions: () => getSessions(),

    /** Replaces the whole session, so sending it again after a lost reply is harmless. */
    saveSession: db.transaction((s: Input<Session>): Session => {
      db.prepare(`
        INSERT INTO sessions (user_id, id, workout_id, workout_name, started_at, finished_at)
        VALUES (@userId, @id, @workoutId, @workoutName, @startedAt, @finishedAt)
        ON CONFLICT (user_id, id) DO UPDATE SET
          workout_id = excluded.workout_id, workout_name = excluded.workout_name,
          started_at = excluded.started_at, finished_at = excluded.finished_at`)
        .run({
          userId, id: s.id, workoutId: s.workoutId, workoutName: s.workoutName,
          startedAt: s.startedAt, finishedAt: s.finishedAt,
        })
      db.prepare('DELETE FROM session_exercises WHERE user_id = ? AND session_id = ?').run(userId, s.id)
      const insertExercise = db.prepare(`
        INSERT INTO session_exercises
          (user_id, session_id, exercise_id, position, exercise_name, target_sets, rep_min, rep_max)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      const insertSet = db.prepare(`
        INSERT INTO sets (user_id, session_id, exercise_id, position, weight_kg, reps) VALUES (?, ?, ?, ?, ?, ?)`)
      s.exercises.forEach((e, i) => {
        insertExercise.run(userId, s.id, e.exerciseId, i + 1, e.exerciseName, e.target.sets, e.target.repMin, e.target.repMax)
        for (const set of e.sets) insertSet.run(userId, s.id, e.exerciseId, set.position, set.weightKg, set.reps)
      })
      return getSessions(s.id)[0]!
    }),

    deleteSession(id: string) {
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND id = ?').run(userId, id)
    },

    /** The same rule as findPrevious in @prgm/shared; a test keeps the two in step. */
    previousPerformance(workoutId: string, exerciseIds: string[], before?: string): PreviousPerformance[] {
      const find = db.prepare(`
        SELECT s.id AS sessionId, s.workout_name AS workoutName, s.started_at AS date,
               s.workout_id = @workoutId AS sameWorkout
        FROM session_exercises e JOIN sessions s ON s.user_id = e.user_id AND s.id = e.session_id
        WHERE e.user_id = @userId AND e.exercise_id = @exerciseId
          AND (@before IS NULL OR s.started_at < @before)
        ORDER BY sameWorkout DESC, s.started_at DESC LIMIT 1`)
      const sets = db.prepare(`
        SELECT position, weight_kg AS weightKg, reps FROM sets
        WHERE user_id = ? AND session_id = ? AND exercise_id = ? ORDER BY position`)
      return exerciseIds.flatMap((exerciseId) => {
        const found = find.get({ userId, workoutId, exerciseId, before: before ?? null }) as
          (Omit<PreviousPerformance, 'sameWorkout' | 'sets' | 'exerciseId'> & { sameWorkout: number }) | undefined
        if (!found) return []
        return [{
          ...found, exerciseId, sameWorkout: found.sameWorkout === 1,
          sets: sets.all(userId, found.sessionId, exerciseId) as LoggedSet[],
        }]
      })
    },

    getSettings(): Settings {
      return db.prepare('SELECT user_id AS userId, unit, background FROM settings WHERE user_id = ?').get(userId) as Settings
    },

    saveSettings(s: Input<Settings>): Settings {
      db.prepare(`
        INSERT INTO settings (user_id, unit, background) VALUES (?, ?, ?)
        ON CONFLICT (user_id) DO UPDATE SET unit = excluded.unit, background = excluded.background`)
        .run(userId, s.unit, s.background)
      return { ...s, userId }
    },
  }
}
