import { fromKg, MAX_WEIGHT_KG, parseNumber, toKg } from '@prgm/shared'
import type {
  Exercise, Input, LoggedSet, RepTarget, Session, SessionExercise, Unit, Workout,
} from '@prgm/shared'

/**
 * A session while it is being typed. Inputs stay as text in the unit they were
 * typed in, and only become numbers in kg when the session is saved.
 */
export interface DraftSet {
  weight: string
  reps: string
  /** The stored value behind a filled-in weight, so rounding for display never alters it. */
  exact?: { text: string; kg: number }
}
export interface DraftExercise {
  exerciseId: string
  name: string
  target: RepTarget
  sets: DraftSet[]
}
export interface Draft {
  id: string
  workoutId: string
  workoutName: string
  startedAt: string
  unit: Unit
  exercises: DraftExercise[]
}

/** Fills in a weight from storage. */
export function weightFromKg(kg: number, unit: Unit): Pick<DraftSet, 'weight' | 'exact'> {
  const text = String(fromKg(kg, unit))
  return { weight: text, exact: { text, kg } }
}

function weightToKg(set: DraftSet, unit: Unit): number | null {
  // Only trust the stored value while the text is still what it produced.
  if (set.exact?.text === set.weight) return set.exact.kg
  const value = parseNumber(set.weight)
  return value === null ? null : toKg(value, unit)
}

const blankSets = (count: number): DraftSet[] =>
  Array.from({ length: count }, () => ({ weight: '', reps: '' }))

export function draftExercise(exercise: Exercise, target: RepTarget): DraftExercise {
  return { exerciseId: exercise.id, name: exercise.name, target, sets: blankSets(target.sets) }
}

export function startDraft(id: string, workout: Workout, library: Exercise[], unit: Unit, now: Date): Draft {
  return {
    id, workoutId: workout.id, workoutName: workout.name, startedAt: now.toISOString(), unit,
    exercises: workout.exercises.flatMap(({ exerciseId, ...target }) => {
      const exercise = library.find((e) => e.id === exerciseId)
      return exercise ? [draftExercise(exercise, target)] : []
    }),
  }
}

export function sessionToDraft(session: Session, unit: Unit): Draft {
  return {
    id: session.id, workoutId: session.workoutId, workoutName: session.workoutName,
    startedAt: session.startedAt, unit,
    exercises: session.exercises.map((e) => {
      const sets = blankSets(Math.max(e.target.sets, ...e.sets.map((s) => s.position)))
      for (const s of e.sets) sets[s.position - 1] = { ...weightFromKg(s.weightKg, unit), reps: String(s.reps) }
      return { exerciseId: e.exerciseId, name: e.exerciseName, target: e.target, sets }
    }),
  }
}

export type SetState = 'blank' | 'incomplete' | 'done'

export function setState(set: DraftSet, bodyweight: boolean): SetState {
  if (readSet(set, 1, 'kg', bodyweight)) return 'done'
  return set.weight.trim() || set.reps.trim() ? 'incomplete' : 'blank'
}

function readSet(set: DraftSet, position: number, unit: Unit, bodyweight: boolean): LoggedSet | null {
  const reps = parseNumber(set.reps)
  // Bodyweight exercises can leave the weight blank.
  const weightKg = bodyweight && !set.weight.trim() ? 0 : weightToKg(set, unit)
  if (!reps || !Number.isInteger(reps) || weightKg === null || weightKg > MAX_WEIGHT_KG) return null
  return { position, weightKg, reps }
}

/** Keeps only complete sets, and only exercises that have some. */
export function draftToSession(draft: Draft, isBodyweight: (id: string) => boolean, finishedAt: string): Input<Session> {
  const exercises: SessionExercise[] = draft.exercises.flatMap((e) => {
    const sets = e.sets.flatMap((s, i) => readSet(s, i + 1, draft.unit, isBodyweight(e.exerciseId)) ?? [])
    return sets.length ? [{ exerciseId: e.exerciseId, exerciseName: e.name, target: e.target, sets }] : []
  })
  return {
    id: draft.id, workoutId: draft.workoutId, workoutName: draft.workoutName,
    startedAt: draft.startedAt, finishedAt, exercises,
  }
}

export function countSets(draft: Draft, isBodyweight: (id: string) => boolean): Record<SetState, number> {
  const counts = { blank: 0, incomplete: 0, done: 0 }
  for (const e of draft.exercises) for (const s of e.sets) counts[setState(s, isBodyweight(e.exerciseId))]++
  return counts
}

export function convertDraft(draft: Draft, unit: Unit): Draft {
  if (draft.unit === unit) return draft
  const convert = (set: DraftSet): DraftSet => {
    const kg = weightToKg(set, draft.unit)
    return kg === null ? set : { ...set, ...weightFromKg(kg, unit) }
  }
  return {
    ...draft, unit,
    exercises: draft.exercises.map((e) => ({ ...e, sets: e.sets.map(convert) })),
  }
}

/** Beaten when neither number drops and at least one goes up, as displayed. */
export function beatsPrevious(set: DraftSet, previous: LoggedSet | undefined, unit: Unit): boolean {
  if (!previous) return false
  const weight = parseNumber(set.weight) ?? 0
  const reps = parseNumber(set.reps) ?? 0
  const before = fromKg(previous.weightKg, unit)
  return weight >= before && reps >= previous.reps && (weight > before || reps > previous.reps)
}
