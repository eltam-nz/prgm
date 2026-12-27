import type { LoggedSet, PreviousPerformance, RepTarget, Session } from './types'

/**
 * The numbers to beat for one exercise.
 *
 * Prefers the last time the same workout was done, so a heavy day is not
 * compared with a light one. Falls back to the last time in any workout.
 */
export function findPrevious(
  sessions: Session[],
  workoutId: string,
  exerciseId: string,
  before?: string,
): PreviousPerformance | null {
  let same: PreviousPerformance | null = null
  let other: PreviousPerformance | null = null
  for (const session of sessions) {
    if (before && session.startedAt >= before) continue
    const entry = session.exercises.find((e) => e.exerciseId === exerciseId)
    if (!entry || entry.sets.length === 0) continue
    const sameWorkout = session.workoutId === workoutId
    const best = sameWorkout ? same : other
    if (best && best.date >= session.startedAt) continue
    const found: PreviousPerformance = {
      exerciseId,
      sessionId: session.id,
      workoutName: session.workoutName,
      date: session.startedAt,
      sameWorkout,
      sets: entry.sets,
    }
    if (sameWorkout) same = found
    else other = found
  }
  return same ?? other
}

/** Epley estimate. A single rep is taken at face value. */
export function estimatedOneRepMax(set: LoggedSet): number {
  return set.reps === 1 ? set.weightKg : set.weightKg * (1 + set.reps / 30)
}

export function volumeKg(sets: LoggedSet[]): number {
  return sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)
}

export type Metric = 'topWeight' | 'oneRepMax' | 'volume' | 'mostReps' | 'totalReps'

export function measure(sets: LoggedSet[], metric: Metric): number {
  switch (metric) {
    case 'topWeight': return Math.max(...sets.map((s) => s.weightKg))
    case 'oneRepMax': return Math.max(...sets.map(estimatedOneRepMax))
    case 'volume': return volumeKg(sets)
    case 'mostReps': return Math.max(...sets.map((s) => s.reps))
    case 'totalReps': return sets.reduce((sum, s) => sum + s.reps, 0)
  }
}

export interface HistoryPoint {
  sessionId: string
  date: string
  workoutId: string
  workoutName: string
  sets: LoggedSet[]
}

/** Every time an exercise was done, oldest first. */
export function exerciseHistory(sessions: Session[], exerciseId: string): HistoryPoint[] {
  return sessions
    .flatMap((s) => {
      const entry = s.exercises.find((e) => e.exerciseId === exerciseId)
      if (!entry || entry.sets.length === 0) return []
      return [{ sessionId: s.id, date: s.startedAt, workoutId: s.workoutId, workoutName: s.workoutName, sets: entry.sets }]
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

export function formatTarget({ sets, repMin, repMax }: RepTarget): string {
  const lo = repMin ?? repMax
  const hi = repMax ?? repMin
  if (lo === null || hi === null) return sets === 1 ? '1 set' : `${sets} sets`
  return `${sets} × ${lo === hi ? lo : `${lo}–${hi}`}`
}
