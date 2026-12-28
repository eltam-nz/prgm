/**
 * Domain types shared by the web app and (from phase 3) the server.
 *
 * Every stored record carries a `userId`. The UI never sends or chooses one:
 * the API is always bound to the signed-in account (see web/src/api/api.ts).
 */

export const MUSCLE_GROUPS = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps',
  'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EQUIPMENT = [
  'Barbell', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Bodyweight', 'Other',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

export type Unit = 'kg' | 'lb'
export const BACKGROUNDS = ['sand', 'clay', 'sage', 'ocean', 'plum', 'charcoal'] as const
export type Background = (typeof BACKGROUNDS)[number]

export interface User {
  id: string
  name: string
}

export interface Settings {
  userId: string
  unit: Unit
  background: Background
}

/** Each account owns its own copy of the library, seeded when it is created. */
export interface Exercise {
  id: string
  userId: string
  name: string
  /** At least one, in the order of MUSCLE_GROUPS. */
  muscleGroups: MuscleGroup[]
  equipment: Equipment
  notes: string
  archived: boolean
}

export const MAX_WEIGHT_KG = 9999

export interface SetTarget {
  sets: number
}

export interface WorkoutExercise extends SetTarget {
  exerciseId: string
}

export interface Workout {
  id: string
  userId: string
  name: string
  exercises: WorkoutExercise[]
  archived: boolean
}

export interface LoggedSet {
  /** 1-based. Skipped sets leave a gap, so set 3 is always compared with set 3. */
  position: number
  /** Always kilograms. 0 means bodyweight with nothing added. */
  weightKg: number
  reps: number
}

export interface SessionExercise {
  exerciseId: string
  /** Name and number of sets are copied, so later edits never rewrite history. */
  exerciseName: string
  target: SetTarget
  sets: LoggedSet[]
}

export interface Session {
  id: string
  userId: string
  workoutId: string
  workoutName: string
  /** ISO timestamps. */
  startedAt: string
  finishedAt: string
  exercises: SessionExercise[]
}

/** What the user can send. The API fills in `userId` from the account. */
export type Input<T extends { userId: string }> = Omit<T, 'userId'>

export interface PreviousPerformance {
  exerciseId: string
  sessionId: string
  workoutName: string
  date: string
  /** False when the numbers come from a different workout. */
  sameWorkout: boolean
  sets: LoggedSet[]
}
