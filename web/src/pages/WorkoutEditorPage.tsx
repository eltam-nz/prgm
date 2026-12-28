import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Exercise, Input, Workout } from '@prgm/shared'
import { newId } from '../api/storage'
import { useExercises, useSaveWorkout, useWorkouts } from '../app/data'
import { ExercisePicker } from '../ui/ExercisePicker'
import { Icon } from '../ui/Icon'
import { useUnsavedChanges } from '../ui/useUnsavedChanges'
import { Button, Confirm, ErrorNote, Field, IconButton, NotFound, PageTitle } from '../ui/ui'

export function WorkoutEditorPage() {
  const { id } = useParams()
  const workouts = useWorkouts().data
  const exercises = useExercises().data
  if (!workouts || !exercises) return null
  const existing = workouts.find((w) => w.id === id)
  if (id && !existing) return <NotFound what="workout" />
  return <Editor key={id} existing={existing} library={exercises} />
}

/** The number stays as text while it is being edited. */
interface Row { exerciseId: string; sets: string }

const readRow = (row: Row) => ({ exerciseId: row.exerciseId, sets: Number(row.sets) || 1 })

function Editor({ existing, library }: { existing: Workout | undefined; library: Exercise[] }) {
  const navigate = useNavigate()
  const save = useSaveWorkout()
  const [name, setName] = useState(existing?.name ?? '')
  const [rows, setRows] = useState<Row[]>(() => (existing?.exercises ?? []).map((e) => ({
    exerciseId: e.exerciseId, sets: String(e.sets),
  })))
  const [picking, setPicking] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const unsaved = useUnsavedChanges([name, rows], 'workout')

  const update = (index: number, change: Partial<Row>) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...change } : r)))
  function move(index: number, by: number) {
    const next = [...rows]
    next.splice(index + by, 0, ...next.splice(index, 1))
    setRows(next)
  }
  function store(workout: Input<Workout>) {
    save.mutate(workout, { onSuccess: () => { unsaved.markSaved(); navigate('/workouts') } })
  }
  const ready = name.trim() !== '' && rows.length > 0

  return (
    <>
      <PageTitle back={{ to: '/workouts', label: 'Workouts' }}>{existing ? 'Edit workout' : 'New workout'}</PageTitle>
      <form onSubmit={(e) => {
        e.preventDefault()
        if (ready) store({ id: existing?.id ?? newId(), name: name.trim(), archived: false, exercises: rows.map(readRow) })
      }}>
        <Field label="Name">
          {(fieldId) => <input id={fieldId} className="field text-lg font-semibold" maxLength={60} placeholder="Push, Legs, Full body…"
            autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>

        <h2 className="mt-6 mb-2 text-lg font-bold">Exercises</h2>
        <ol className="grid gap-3">
          {rows.map((row, i) => {
            const label = library.find((e) => e.id === row.exerciseId)?.name ?? 'Unknown exercise'
            return (
              <li key={row.exerciseId} className="card py-3!">
                <div className="flex items-center">
                  <span className="mr-auto font-semibold">{label}</span>
                  <IconButton icon="chevronUp" label={`Move ${label} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon="chevronDown" label={`Move ${label} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} />
                  <IconButton icon="close" label={`Remove ${label}`} className="-mr-2" onClick={() => setRows(rows.filter((_, j) => j !== i))} />
                </div>
                <label className="flex w-fit items-center gap-2 text-muted">
                  <input className="field w-16! px-1! text-center text-lg font-semibold tabular-nums" inputMode="numeric" autoComplete="off"
                    maxLength={2} aria-label={`${label}: number of sets`} value={row.sets}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => update(i, { sets: e.target.value.replace(/\D/g, '') })} />
                  {row.sets === '1' ? 'set' : 'sets'}
                </label>
              </li>
            )
          })}
        </ol>
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setPicking(true)}>
          <Icon name="plus" size={18} />Add exercise
        </Button>

        {save.isError && <ErrorNote error={save.error}>Couldn’t save the workout.</ErrorNote>}
        <div className="mt-6 grid gap-2">
          <Button type="submit" disabled={!ready || save.isPending}>Save workout</Button>
          {!ready && <p className="text-center text-[15px] text-muted">Add a name and at least one exercise to save.</p>}
          {existing && <Button variant="danger" onClick={() => setDeleting(true)}>Delete workout</Button>}
        </div>
      </form>

      {picking && (
        <ExercisePicker title="Add exercise" exclude={rows.map((r) => r.exerciseId)} onClose={() => setPicking(false)}
          onPick={(e) => { setRows([...rows, { exerciseId: e.id, sets: '3' }]); setPicking(false) }} />
      )}
      {deleting && existing && (
        <Confirm title={`Delete ${existing.name}?`} body="Sessions you’ve already logged with it are kept." danger action="Delete workout"
          onClose={() => setDeleting(false)} onConfirm={() => { setDeleting(false); store({ ...existing, archived: true }) }} />
      )}
      {unsaved.dialog}
    </>
  )
}
