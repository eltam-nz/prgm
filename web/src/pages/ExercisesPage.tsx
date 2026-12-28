import { useState } from 'react'
import { Link } from 'react-router'
import { EQUIPMENT, MUSCLE_GROUPS } from '@prgm/shared'
import type { Equipment, Exercise, MuscleGroup } from '@prgm/shared'
import { newId } from '../api/storage'
import { useExercises, useSaveExercise, useWorkouts } from '../app/data'
import { plural } from '../app/format'
import { matchesSearch } from '../ui/ExercisePicker'
import { Icon } from '../ui/Icon'
import { Button, buttonClass, Dialog, Empty, ErrorNote, Field, PageTitle } from '../ui/ui'

export function ExercisesPage() {
  const exercises = useExercises().data
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup | ''>('')
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  if (!exercises) return null

  const archivedCount = exercises.filter((e) => e.archived).length
  const viewingArchive = showArchived && archivedCount > 0
  const shown = exercises.filter((e) =>
    e.archived === viewingArchive && (!muscle || e.muscleGroup === muscle) && matchesSearch(e, search))

  return (
    <>
      <PageTitle action={<Button onClick={() => setEditing('new')}><Icon name="plus" size={18} />New</Button>}>
        Exercises
      </PageTitle>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_9rem] gap-2">
        <input className="field" type="search" aria-label="Search exercises" placeholder="Search"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="field" aria-label="Muscle group" value={muscle}
          onChange={(e) => setMuscle(e.target.value as MuscleGroup | '')}>
          <option value="">All muscles</option>
          {MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      {shown.length === 0 && <Empty>No matching exercises.</Empty>}
      {MUSCLE_GROUPS.map((group) => {
        const list = shown.filter((e) => e.muscleGroup === group)
        if (list.length === 0) return null
        return (
          <section key={group} aria-label={group} className="mt-5">
            <h2 className="mb-2 text-lg font-bold">{group}</h2>
            <ul className="card rows py-1.5!">
              {list.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => setEditing(e)}
                    className="-mx-2 flex min-h-12 w-[calc(100%+16px)] items-center justify-between gap-3 rounded-xl px-2 text-left hover:bg-surface">
                    <span className="wrap-anywhere">{e.name}</span>
                    <span className="shrink-0 text-[15px] text-muted">{e.equipment}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {archivedCount > 0 && (
        <Button variant="quiet" className="mt-6 -ml-4" onClick={() => setShowArchived(!viewingArchive)}>
          {viewingArchive ? 'Back to active exercises' : `Show archived (${archivedCount})`}
        </Button>
      )}
      {editing && (
        <ExerciseForm existing={editing === 'new' ? undefined : editing} library={exercises} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

function ExerciseForm({ existing, library, onClose }:
  { existing: Exercise | undefined; library: Exercise[]; onClose: () => void }) {
  const save = useSaveExercise()
  const usedIn = useWorkouts().data?.filter((w) => w.exercises.some((e) => e.exerciseId === existing?.id)) ?? []
  const [name, setName] = useState(existing?.name ?? '')
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(existing?.muscleGroup ?? 'Chest')
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'Barbell')
  const [notes, setNotes] = useState(existing?.notes ?? '')

  const trimmed = name.trim()
  const duplicate = library.find((e) => e.id !== existing?.id && e.name.toLowerCase() === trimmed.toLowerCase())
  const store = (archived: boolean) => save.mutate(
    { id: existing?.id ?? newId(), name: trimmed, muscleGroup, equipment, notes: notes.trim(), archived },
    { onSuccess: onClose },
  )

  return (
    <Dialog title={existing ? 'Edit exercise' : 'New exercise'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => {
        e.preventDefault()
        if (trimmed && !duplicate) store(existing?.archived ?? false)
      }}>
        <div>
          <Field label="Name">
            {(id) => <input id={id} className="field" maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          {duplicate && (
            <p className="mt-1 text-[15px] text-danger-text">
              {duplicate.name} is already in your library{duplicate.archived ? ', archived' : ''}.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Muscle group">
            {(id) => (
              <select id={id} className="field" value={muscleGroup} onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}>
                {MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}
              </select>
            )}
          </Field>
          <Field label="Equipment">
            {(id) => (
              <select id={id} className="field" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
                {EQUIPMENT.map((m) => <option key={m}>{m}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="Notes (shown while training)">
          {(id) => <textarea id={id} className="field" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />}
        </Field>
        {save.isError && <ErrorNote error={save.error}>Couldn’t save the exercise.</ErrorNote>}
        <Button type="submit" disabled={!trimmed || !!duplicate || save.isPending}>Save exercise</Button>
        {existing && (
          <div className="border-t border-line pt-3">
            <div className="grid grid-cols-2 gap-2">
              <Link to={`/progress?exercise=${existing.id}`} className={buttonClass('quiet')}>See progress</Link>
              <Button variant={existing.archived ? 'quiet' : 'danger'} disabled={!trimmed || !!duplicate} onClick={() => store(!existing.archived)}>
                {existing.archived ? 'Restore' : 'Archive'}
              </Button>
            </div>
            {!existing.archived && (
              <p className="mt-2 text-[15px] text-muted">
                Archiving hides it from the library and keeps its history.
                {usedIn.length > 0 && ` It stays in ${plural(usedIn.length, 'workout')}: ${usedIn.map((w) => w.name).join(', ')}.`}
              </p>
            )}
          </div>
        )}
      </form>
    </Dialog>
  )
}
