import type { Equipment, Exercise, MuscleGroup } from './types'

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

/** A new account's own copy of the starter library. Ids are unique per account. */
export function starterExercises(userId: string): Exercise[] {
  return LIBRARY.map(([name, muscleGroup, equipment]) => ({
    id: name.toLowerCase().replace(/[^a-z]+/g, '-'),
    userId, name, muscleGroups: [muscleGroup], equipment, notes: '', archived: false,
  }))
}
