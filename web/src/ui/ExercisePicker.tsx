import { useState } from 'react'
import type { Exercise } from '@prgm/shared'
import { useExercises } from '../app/data'
import { Dialog } from './ui'

export function matchesSearch(exercise: Exercise, search: string): boolean {
  const text = `${exercise.name} ${exercise.muscleGroups.join(' ')} ${exercise.equipment}`.toLowerCase()
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

export function ExercisePicker({ title, exclude, onPick, onClose }: {
  title: string; exclude: string[]; onPick: (exercise: Exercise) => void; onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const { data = [] } = useExercises()
  const shown = data.filter((e) => !e.archived && !exclude.includes(e.id) && matchesSearch(e, search))
  return (
    <Dialog title={title} onClose={onClose}>
      <input className="field" type="search" aria-label="Search exercises" placeholder="Search name or muscle"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="mt-2 h-[45dvh] overflow-y-auto">
        {shown.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onPick(e)}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-2 text-left hover:bg-surface">
              <span className="font-medium">{e.name}</span>
              <span className="text-right text-[15px] text-muted">{e.muscleGroups.join(', ')}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="p-4 text-center text-muted">No matching exercises.</li>}
      </ul>
    </Dialog>
  )
}
