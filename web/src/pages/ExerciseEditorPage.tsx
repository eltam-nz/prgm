import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { EQUIPMENT, MUSCLE_GROUPS } from '@prgm/shared'
import type { Equipment, Exercise, MuscleGroup } from '@prgm/shared'
import { newId } from '../api/storage'
import { useExercises, useSaveExercise, useWorkouts } from '../app/data'
import { plural } from '../app/format'
import { Icon } from '../ui/Icon'
import { Button, buttonClass, ErrorNote, Field, NotFound, PageTitle } from '../ui/ui'
import { useUnsavedChanges } from '../ui/useUnsavedChanges'

export function ExerciseEditorPage() {
  const { id } = useParams()
  const exercises = useExercises().data
  if (!exercises) return null
  const existing = exercises.find((e) => e.id === id)
  if (id && !existing) return <NotFound what="exercise" />
  return <Editor key={id} existing={existing} library={exercises} />
}

function Editor({ existing, library }: { existing: Exercise | undefined; library: Exercise[] }) {
  const navigate = useNavigate()
  const back = (useLocation().state as { from?: string } | null)?.from ?? '/exercises'
  const save = useSaveExercise()
  const usedIn = useWorkouts().data?.filter((w) => w.exercises.some((e) => e.exerciseId === existing?.id)) ?? []
  const [name, setName] = useState(existing?.name ?? '')
  const [muscles, setMuscles] = useState<MuscleGroup[]>(existing?.muscleGroups ?? [])
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'Barbell')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const unsaved = useUnsavedChanges([name, muscles, equipment, notes], 'exercise')

  const trimmed = name.trim()
  const duplicate = library.find((e) => e.id !== existing?.id && e.name.toLowerCase() === trimmed.toLowerCase())
  const ready = trimmed !== '' && !duplicate && muscles.length > 0
  const store = (archived: boolean) => save.mutate(
    { id: existing?.id ?? newId(), name: trimmed, muscleGroups: muscles, equipment, notes: notes.trim(), archived },
    { onSuccess: () => { unsaved.markSaved(); navigate(back) } },
  )
  const toggle = (muscle: MuscleGroup) =>
    setMuscles(MUSCLE_GROUPS.filter((m) => (m === muscle ? !muscles.includes(m) : muscles.includes(m))))

  return (
    <>
      <PageTitle back={{ to: back, label: 'Exercises' }}>{existing ? 'Edit exercise' : 'New exercise'}</PageTitle>
      <form className="grid gap-3" onSubmit={(e) => {
        e.preventDefault()
        if (ready) store(existing?.archived ?? false)
      }}>
        <div className="card grid gap-5">
          <div>
            <Field label="Name">
              {(id) => <input id={id} className="field text-lg font-semibold" maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            {duplicate && (
              <p className="mt-1 text-[15px] text-danger-text">
                {duplicate.name} is already in your library{duplicate.archived ? ', archived' : ''}.
              </p>
            )}
          </div>
          <fieldset>
            <legend className="mb-2 text-[15px] font-medium">Muscles worked</legend>
            <div className="flex flex-wrap gap-2">
              {MUSCLE_GROUPS.map((m) => {
                const on = muscles.includes(m)
                return (
                  <button key={m} type="button" aria-pressed={on} onClick={() => toggle(m)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-2xl border px-3.5 font-semibold ${
                      on ? 'border-accent bg-accent text-on-accent' : 'border-line-strong bg-inset hover:bg-surface'}`}>
                    {on && <Icon name="check" size={16} />}{m}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <Field label="Equipment">
            {(id) => (
              <select id={id} className="field" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
                {EQUIPMENT.map((m) => <option key={m}>{m}</option>)}
              </select>
            )}
          </Field>
          <Field label="Notes (shown while training)">
            {(id) => <textarea id={id} className="field" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />}
          </Field>
        </div>
        {save.isError && <ErrorNote error={save.error}>Couldn’t save the exercise.</ErrorNote>}
        <Button type="submit" disabled={!ready || save.isPending}>Save exercise</Button>
        {!ready && !duplicate && <p className="text-center text-[15px] text-muted">Add a name and at least one muscle to save.</p>}
        {existing && (
          <>
            <Link to={`/progress?exercise=${existing.id}`} className={buttonClass('secondary')}>See progress</Link>
            <Button variant="danger" disabled={!ready || save.isPending} onClick={() => store(!existing.archived)}>
              {existing.archived ? 'Restore exercise' : 'Archive exercise'}
            </Button>
            {!existing.archived && (
              <p className="text-center text-[15px] text-muted">
                Archiving hides it from the library and keeps its history.
                {usedIn.length > 0 && ` It stays in ${plural(usedIn.length, 'workout')}: ${usedIn.map((w) => w.name).join(', ')}.`}
              </p>
            )}
          </>
        )}
      </form>
      {unsaved.dialog}
    </>
  )
}
