import { useRef, useState } from 'react'
import { useBlocker, useNavigate, useParams } from 'react-router'
import { parseNumber } from '@prgm/shared'
import type { Exercise, Input, Workout } from '@prgm/shared'
import { newId } from '../api/storage'
import { useExercises, useSaveWorkout, useWorkouts } from '../app/data'
import { ExercisePicker } from '../ui/ExercisePicker'
import { Icon } from '../ui/Icon'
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

/** Numbers stay as text while they are being edited. */
interface Row { exerciseId: string; sets: string; repMin: string; repMax: string }

function readRow(row: Row) {
  // Zero sets or reps means the box was left empty in spirit.
  const read = (text: string) => parseNumber(text) || null
  let [repMin, repMax] = [read(row.repMin), read(row.repMax)]
  if (repMin !== null && repMax !== null && repMin > repMax) [repMin, repMax] = [repMax, repMin]
  return { exerciseId: row.exerciseId, sets: read(row.sets) ?? 1, repMin, repMax }
}

function Editor({ existing, library }: { existing: Workout | undefined; library: Exercise[] }) {
  const navigate = useNavigate()
  const save = useSaveWorkout()
  const [name, setName] = useState(existing?.name ?? '')
  const [rows, setRows] = useState<Row[]>(() => (existing?.exercises ?? []).map((e) => ({
    exerciseId: e.exerciseId, sets: String(e.sets), repMin: String(e.repMin ?? ''), repMax: String(e.repMax ?? ''),
  })))
  const [picking, setPicking] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const [initial] = useState(() => JSON.stringify([name, rows]))
  const saved = useRef(false)
  const blocker = useBlocker(() => !saved.current && JSON.stringify([name, rows]) !== initial)

  const update = (index: number, change: Partial<Row>) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...change } : r)))
  function move(index: number, by: number) {
    const next = [...rows]
    next.splice(index + by, 0, ...next.splice(index, 1))
    setRows(next)
  }
  function store(workout: Input<Workout>) {
    save.mutate(workout, { onSuccess: () => { saved.current = true; navigate('/workouts') } })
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
            const box = (key: 'sets' | 'repMin' | 'repMax', what: string) => (
              <input className="field w-13! px-1! text-center font-semibold tabular-nums" inputMode="numeric" autoComplete="off"
                maxLength={key === 'sets' ? 2 : 3} aria-label={`${label}: ${what}`} value={row[key]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => update(i, { [key]: e.target.value.replace(/\D/g, '') })} />
            )
            return (
              <li key={row.exerciseId} className="card py-3!">
                <div className="flex items-center">
                  <span className="mr-auto font-semibold">{label}</span>
                  <IconButton icon="chevronUp" label={`Move ${label} up`} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton icon="chevronDown" label={`Move ${label} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} />
                  <IconButton icon="close" label={`Remove ${label}`} className="-mr-2" onClick={() => setRows(rows.filter((_, j) => j !== i))} />
                </div>
                <div className="flex items-center gap-2 text-[15px] text-muted">
                  {box('sets', 'number of sets')} sets of {box('repMin', 'lowest target reps')} to {box('repMax', 'highest target reps')} reps
                </div>
              </li>
            )
          })}
        </ol>
        {rows.length > 0 && <p className="mt-1 text-[15px] text-muted">Rep targets are optional.</p>}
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
          onPick={(e) => { setRows([...rows, { exerciseId: e.id, sets: '3', repMin: '8', repMax: '12' }]); setPicking(false) }} />
      )}
      {deleting && existing && (
        <Confirm title={`Delete ${existing.name}?`} body="Sessions you’ve already logged with it are kept." danger action="Delete workout"
          onClose={() => setDeleting(false)} onConfirm={() => { setDeleting(false); store({ ...existing, archived: true }) }} />
      )}
      {blocker.state === 'blocked' && (
        <Confirm title="Leave without saving?" body="Your changes to this workout will be lost." danger
          cancel="Keep editing" action="Leave" onClose={() => blocker.reset()} onConfirm={() => blocker.proceed()} />
      )}
    </>
  )
}
