import { describe, expect, it } from 'vitest'
import { estimatedOneRepMax, exerciseHistory, findPrevious, formatTarget, fromKg, parseNumber, toKg } from './index'
import type { LoggedSet, Session } from './index'

const set = (position: number, weightKg: number, reps: number): LoggedSet => ({ position, weightKg, reps })

function session(id: string, workoutId: string, date: string, sets: LoggedSet[]): Session {
  return {
    id, userId: 'u', workoutId, workoutName: workoutId, startedAt: date, finishedAt: date,
    exercises: [{ exerciseId: 'bench', exerciseName: 'Bench', target: { sets: 3, repMin: 6, repMax: 8 }, sets }],
  }
}

describe('findPrevious', () => {
  const heavy = session('1', 'heavy', '2026-01-01T10:00:00Z', [set(1, 100, 5)])
  const light = session('2', 'light', '2026-01-04T10:00:00Z', [set(1, 60, 12)])

  it('prefers the same workout over a more recent different one', () => {
    expect(findPrevious([light, heavy], 'heavy', 'bench')).toMatchObject({ sessionId: '1', sameWorkout: true })
  })
  it('falls back to the latest session of any workout', () => {
    expect(findPrevious([heavy, light], 'new', 'bench')).toMatchObject({ sessionId: '2', sameWorkout: false })
  })
  it('takes the latest whatever the input order', () => {
    const newer = session('3', 'heavy', '2026-01-08T10:00:00Z', [set(1, 102.5, 5)])
    expect(findPrevious([newer, heavy], 'heavy', 'bench')?.sessionId).toBe('3')
    expect(findPrevious([heavy, newer], 'heavy', 'bench')?.sessionId).toBe('3')
  })
  it('ignores sessions where the exercise was skipped', () => {
    const skipped = session('4', 'heavy', '2026-01-09T10:00:00Z', [])
    expect(findPrevious([heavy, skipped], 'heavy', 'bench')?.sessionId).toBe('1')
  })
  it('can look back from a past session', () => {
    expect(findPrevious([heavy, light], 'light', 'bench', light.startedAt)?.sessionId).toBe('1')
    expect(findPrevious([heavy], 'heavy', 'bench', heavy.startedAt)).toBeNull()
  })
})

it('orders exercise history oldest first', () => {
  const a = session('a', 'w', '2026-01-01T10:00:00Z', [set(1, 1, 1)])
  const b = session('b', 'w', '2026-02-01T10:00:00Z', [set(1, 1, 1)])
  expect(exerciseHistory([b, a], 'bench').map((p) => p.sessionId)).toEqual(['a', 'b'])
})

it('estimates one-rep max', () => {
  expect(estimatedOneRepMax(set(1, 100, 1))).toBe(100)
  expect(estimatedOneRepMax(set(1, 90, 10))).toBeCloseTo(120)
})

it('keeps pound plate weights exact through storage in kg', () => {
  for (const lb of [2.5, 45, 101.25, 135, 227.5, 315]) expect(fromKg(toKg(lb, 'lb'), 'lb')).toBe(lb)
  expect(fromKg(41.25, 'kg')).toBe(41.25)
})

it('parses typed numbers', () => {
  expect(parseNumber('82,5')).toBe(82.5)
  expect(parseNumber('80.')).toBe(80)
  for (const bad of ['', '.', '1.2.3', 'abc', '-5']) expect(parseNumber(bad)).toBeNull()
})

it('formats targets', () => {
  expect(formatTarget({ sets: 3, repMin: 6, repMax: 8 })).toBe('3 × 6–8')
  expect(formatTarget({ sets: 3, repMin: 5, repMax: 5 })).toBe('3 × 5')
  expect(formatTarget({ sets: 1, repMin: null, repMax: null })).toBe('1 set')
})
