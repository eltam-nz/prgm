import type { Equipment, Exercise, MuscleGroup, Session, Workout } from '@prgm/shared'
import type { UserData } from './mockBackend'

const LIBRARY: [string, MuscleGroup, Equipment][] = [
  ['Bench Press', 'Chest', 'Barbell'],
  ['Incline Dumbbell Press', 'Chest', 'Dumbbell'],
  ['Dumbbell Bench Press', 'Chest', 'Dumbbell'],
  ['Cable Fly', 'Chest', 'Cable'],
  ['Chest Press Machine', 'Chest', 'Machine'],
  ['Push-Up', 'Chest', 'Bodyweight'],
  ['Dip', 'Chest', 'Bodyweight'],
  ['Deadlift', 'Back', 'Barbell'],
  ['Barbell Row', 'Back', 'Barbell'],
  ['Dumbbell Row', 'Back', 'Dumbbell'],
  ['Lat Pulldown', 'Back', 'Cable'],
  ['Seated Cable Row', 'Back', 'Cable'],
  ['Pull-Up', 'Back', 'Bodyweight'],
  ['Chin-Up', 'Back', 'Bodyweight'],
  ['Overhead Press', 'Shoulders', 'Barbell'],
  ['Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell'],
  ['Lateral Raise', 'Shoulders', 'Dumbbell'],
  ['Face Pull', 'Shoulders', 'Cable'],
  ['Reverse Fly', 'Shoulders', 'Dumbbell'],
  ['Barbell Curl', 'Biceps', 'Barbell'],
  ['Dumbbell Curl', 'Biceps', 'Dumbbell'],
  ['Hammer Curl', 'Biceps', 'Dumbbell'],
  ['Preacher Curl', 'Biceps', 'Machine'],
  ['Triceps Pushdown', 'Triceps', 'Cable'],
  ['Overhead Triceps Extension', 'Triceps', 'Cable'],
  ['Skull Crusher', 'Triceps', 'Barbell'],
  ['Back Squat', 'Quads', 'Barbell'],
  ['Front Squat', 'Quads', 'Barbell'],
  ['Leg Press', 'Quads', 'Machine'],
  ['Leg Extension', 'Quads', 'Machine'],
  ['Bulgarian Split Squat', 'Quads', 'Dumbbell'],
  ['Goblet Squat', 'Quads', 'Kettlebell'],
  ['Romanian Deadlift', 'Hamstrings', 'Barbell'],
  ['Lying Leg Curl', 'Hamstrings', 'Machine'],
  ['Hip Thrust', 'Glutes', 'Barbell'],
  ['Kettlebell Swing', 'Glutes', 'Kettlebell'],
  ['Standing Calf Raise', 'Calves', 'Machine'],
  ['Seated Calf Raise', 'Calves', 'Machine'],
  ['Hanging Leg Raise', 'Core', 'Bodyweight'],
  ['Cable Crunch', 'Core', 'Cable'],
]

/** name, sets, rep range, starting kg, kg added per step, weeks per step */
type Plan = [string, number, number, number, number, number, number]

const PLANS: { name: string; weekday: number; everyWeeks: number; plan: Plan[] }[] = [
  { name: 'Push', weekday: 1, everyWeeks: 1, plan: [
    ['Bench Press', 3, 6, 8, 65, 2.5, 3],
    ['Overhead Press', 3, 6, 8, 40, 1.25, 3],
    ['Incline Dumbbell Press', 3, 8, 10, 22, 2, 7],
    ['Lateral Raise', 3, 12, 15, 8, 1, 7],
    ['Triceps Pushdown', 3, 10, 12, 20, 2.5, 5],
  ] },
  { name: 'Pull', weekday: 3, everyWeeks: 1, plan: [
    ['Deadlift', 3, 4, 6, 100, 5, 4],
    ['Pull-Up', 3, 6, 10, 0, 0, 1],
    ['Barbell Row', 3, 8, 10, 50, 2.5, 4],
    ['Face Pull', 3, 12, 15, 15, 2.5, 7],
    ['Dumbbell Curl', 3, 10, 12, 12, 1, 6],
  ] },
  { name: 'Legs', weekday: 5, everyWeeks: 1, plan: [
    ['Back Squat', 4, 5, 8, 80, 2.5, 2],
    ['Romanian Deadlift', 3, 8, 10, 70, 2.5, 4],
    ['Leg Press', 3, 10, 12, 120, 10, 5],
    ['Lying Leg Curl', 3, 10, 12, 35, 2.5, 6],
    ['Standing Calf Raise', 4, 12, 15, 60, 5, 6],
  ] },
  { name: 'Upper (light)', weekday: 0, everyWeeks: 2, plan: [
    ['Bench Press', 3, 12, 15, 45, 2.5, 5],
    ['Lat Pulldown', 3, 12, 15, 45, 2.5, 5],
    ['Dumbbell Shoulder Press', 3, 12, 15, 14, 1, 6],
  ] },
]
const WEEKS = 20

/** About five months of plausible training, ending just before `now`. */
export function createSampleData(userId: string, now: Date): UserData {
  const exercises: Exercise[] = LIBRARY.map(([name, muscleGroup, equipment]) => ({
    id: name.toLowerCase().replace(/[^a-z]+/g, '-'),
    userId, name, muscleGroup, equipment, notes: '', archived: false,
  }))
  const byName = new Map(exercises.map((e) => [e.name, e]))
  const idOf = (name: string) => byName.get(name)!.id
  byName.get('Bench Press')!.notes = 'Rack height 4. Pause on the chest.'

  const workouts: Workout[] = PLANS.map(({ name, plan }) => ({
    id: `workout-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`,
    userId, name, archived: false,
    exercises: plan.map(([ex, sets, repMin, repMax]) => ({ exerciseId: idOf(ex), sets, repMin, repMax })),
  }))
  // Just added to this workout, so its previous numbers come from Push.
  workouts[3]!.exercises.push({ exerciseId: idOf('Incline Dumbbell Press'), sets: 3, repMin: 12, repMax: 15 })

  const sessions: Session[] = []
  for (let week = 0; week < WEEKS; week++) {
    PLANS.forEach(({ name, weekday, everyWeeks, plan }, planIndex) => {
      if (week % everyWeeks !== 0) return
      if ((week * 7 + planIndex * 3) % 17 === 5) return // The odd missed session.
      const start = new Date(now)
      start.setHours(17, 35 + ((week * 7) % 20), 0, 0)
      const back = ((now.getDay() - weekday + 7) % 7 || 7) + (WEEKS - 1 - week) * 7
      start.setDate(start.getDate() - back)
      const finish = new Date(start.getTime() + (48 + ((week * 5) % 17)) * 60_000)
      sessions.push({
        id: `sample-${planIndex}-${week}`,
        userId,
        workoutId: workouts[planIndex]!.id,
        workoutName: name,
        startedAt: start.toISOString(),
        finishedAt: finish.toISOString(),
        exercises: plan.map(([ex, count, repMin, repMax, startKg, stepKg, stepWeeks]) => {
          const step = Math.floor(week / stepWeeks)
          const intoStep = stepKg === 0 ? Math.floor(week / 5) : week % stepWeeks
          return {
            exerciseId: idOf(ex),
            exerciseName: ex,
            target: { sets: count, repMin, repMax },
            sets: Array.from({ length: count }, (_, i) => ({
              position: i + 1,
              weightKg: startKg + step * stepKg,
              reps: Math.min(repMax, Math.max(repMin - 1, repMin + 1 + intoStep - i)),
            })),
          }
        }),
      })
    })
  }
  return { exercises, workouts, sessions, settings: { userId, unit: 'kg', background: 'sand' } }
}
