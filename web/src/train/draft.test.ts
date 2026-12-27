import { expect, it } from 'vitest'
import type { Exercise, Workout } from '@prgm/shared'
import { beatsPrevious, convertDraft, countSets, draftToSession, sessionToDraft, startDraft } from './draft'

const exercise = (id: string, equipment: Exercise['equipment']): Exercise =>
  ({ id, userId: 'u', name: id, muscleGroup: 'Back', equipment, notes: '', archived: false })
const library = [exercise('row', 'Barbell'), exercise('pullup', 'Bodyweight')]
const workout: Workout = {
  id: 'w', userId: 'u', name: 'Pull', archived: false,
  exercises: ['row', 'pullup'].map((exerciseId) => ({ exerciseId, sets: 3, repMin: 6, repMax: 8 })),
}
const isBodyweight = (id: string) => id === 'pullup'
const draft = () => startDraft('s', workout, library, 'kg', new Date('2026-01-01T10:00:00Z'))

it('saves complete sets, keeps their position and drops the rest', () => {
  const d = draft()
  d.exercises[0]!.sets = [{ weight: '60', reps: '8' }, { weight: '60', reps: '' }, { weight: '62,5', reps: '6' }]
  expect(countSets(d, isBodyweight)).toEqual({ done: 2, incomplete: 1, blank: 3 })
  const saved = draftToSession(d, isBodyweight, 'end')
  expect(saved.exercises).toHaveLength(1)
  expect(saved.exercises[0]!.sets).toEqual([
    { position: 1, weightKg: 60, reps: 8 }, { position: 3, weightKg: 62.5, reps: 6 },
  ])
  // Editing it later shows set 2 as still blank.
  const again = sessionToDraft({ ...saved, userId: 'u' }, 'kg')
  expect(again.exercises[0]!.sets.map((s) => s.reps)).toEqual(['8', '', '6'])
})

it('allows a blank weight only for bodyweight exercises', () => {
  const d = draft()
  for (const e of d.exercises) e.sets[0] = { weight: '', reps: '8' }
  const saved = draftToSession(d, isBodyweight, 'end')
  expect(saved.exercises.map((e) => e.exerciseId)).toEqual(['pullup'])
  expect(saved.exercises[0]!.sets[0]!.weightKg).toBe(0)
})

it('converts typed weights when the unit changes', () => {
  const d = draft()
  d.exercises[0]!.sets[0] = { weight: '135', reps: '5' }
  const back = convertDraft(convertDraft({ ...d, unit: 'lb' }, 'kg'), 'lb')
  expect(back.exercises[0]!.sets[0]!.weight).toBe('135')
})

it('does not change stored weights when a session is edited in another unit', () => {
  const d = { ...draft(), unit: 'lb' as const }
  d.exercises[0]!.sets[0] = { weight: '135', reps: '5' }
  const saved = { ...draftToSession(d, isBodyweight, 'end'), userId: 'u' }
  const resaved = draftToSession(sessionToDraft(saved, 'kg'), isBodyweight, 'end')
  expect(resaved.exercises[0]!.sets).toEqual(saved.exercises[0]!.sets)
})

it('knows when a set beats the previous one', () => {
  const previous = { position: 1, weightKg: 80, reps: 8 }
  const beats = (weight: string, reps: string) => beatsPrevious({ weight, reps }, previous, 'kg')
  expect(beats('80', '9')).toBe(true)
  expect(beats('82.5', '8')).toBe(true)
  expect(beats('80', '8')).toBe(false)
  expect(beats('85', '5')).toBe(false)
  // Copying the number shown in pounds is a match, not an improvement.
  expect(beatsPrevious({ weight: '181.9', reps: '8' }, { ...previous, weightKg: 82.5 }, 'lb')).toBe(false)
})
