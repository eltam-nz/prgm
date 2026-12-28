import { z } from 'zod'
import { BACKGROUNDS, EQUIPMENT, MAX_WEIGHT_KG, MUSCLE_GROUPS } from './types'
import type { Exercise, Input, SetTarget, Session, Settings, Workout } from './types'

/**
 * Rules for data arriving at the server. Unknown keys are dropped, which
 * includes any `userId`: the account only ever comes from the login.
 */

export const idSchema = z.string().regex(/^[\w-]{1,64}$/, 'Invalid id')
/** Normalised to one format, so times sort correctly as text. */
export const timeSchema = z.iso.datetime({ offset: true }).transform((t) => new Date(t).toISOString())

const name = z.string().trim().min(1).max(60)
const reps = z.int().min(1).max(999)
const target = {
  sets: z.int().min(1).max(99),
}
const unique = <T>(list: T[], key: (item: T) => unknown) => new Set(list.map(key)).size === list.length

export const exerciseSchema = z.object({
  id: idSchema,
  name,
  muscleGroups: z.array(z.enum(MUSCLE_GROUPS)).min(1)
    // Tidied to one order without repeats, whatever order they were picked in.
    .transform((picked) => MUSCLE_GROUPS.filter((m) => picked.includes(m))),
  equipment: z.enum(EQUIPMENT),
  notes: z.string().trim().max(300),
  archived: z.boolean(),
}) satisfies z.ZodType<Input<Exercise>>

export const workoutSchema = z.object({
  id: idSchema,
  name,
  archived: z.boolean(),
  exercises: z.array(z.object({ exerciseId: idSchema, ...target })).max(50)
    .refine((list) => unique(list, (e) => e.exerciseId), 'An exercise is listed twice'),
}) satisfies z.ZodType<Input<Workout>>

const setSchema = z.object({
  position: z.int().min(1).max(99),
  weightKg: z.number().min(0).max(MAX_WEIGHT_KG),
  reps,
})

export const sessionSchema = z.object({
  id: idSchema,
  workoutId: idSchema,
  workoutName: name,
  startedAt: timeSchema,
  finishedAt: timeSchema,
  exercises: z.array(z.object({
    exerciseId: idSchema,
    exerciseName: name,
    target: z.object(target) satisfies z.ZodType<SetTarget>,
    sets: z.array(setSchema).min(1).max(99)
      .refine((list) => unique(list, (s) => s.position), 'Two sets have the same position'),
  })).min(1).max(50)
    .refine((list) => unique(list, (e) => e.exerciseId), 'An exercise is listed twice'),
}) satisfies z.ZodType<Input<Session>>

export const settingsSchema = z.object({
  unit: z.enum(['kg', 'lb']),
  background: z.enum(BACKGROUNDS),
}) satisfies z.ZodType<Input<Settings>>
