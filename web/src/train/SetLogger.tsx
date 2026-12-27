import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { formatTarget } from '@prgm/shared'
import type { Exercise, PreviousPerformance } from '@prgm/shared'
import { useExercises, usePrevious } from '../app/data'
import { formatDate, formatSet } from '../app/format'
import { ExercisePicker } from '../ui/ExercisePicker'
import { Icon } from '../ui/Icon'
import { Button, Dialog, IconButton } from '../ui/ui'
import { beatsPrevious, draftExercise, setState, weightFromKg } from './draft'
import type { Draft, DraftExercise, DraftSet } from './draft'

export function useIsBodyweight() {
  const { data } = useExercises()
  return (id: string) => data?.find((e) => e.id === id)?.equipment === 'Bodyweight'
}

/** Weight and reps entry, used for the live session and for editing a past one. */
export function SetLogger({ draft, onChange, before }:
  { draft: Draft; onChange: (draft: Draft) => void; before?: string }) {
  const { data: library = [] } = useExercises()
  const ids = draft.exercises.map((e) => e.exerciseId)
  const { data: previous } = usePrevious(draft.workoutId, ids, before)
  const [picking, setPicking] = useState<'add' | number | null>(null)

  const setExercises = (exercises: DraftExercise[]) => onChange({ ...draft, exercises })

  function pick(exercise: Exercise) {
    if (picking === 'add') {
      setExercises([...draft.exercises, draftExercise(exercise, { sets: 3, repMin: null, repMax: null })])
    } else {
      setExercises(draft.exercises.map((e, i) => (i === picking ? draftExercise(exercise, e.target) : e)))
    }
    setPicking(null)
  }

  // Enter moves to the next box, so a whole workout can be typed without tapping.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    const inputs = [...e.currentTarget.querySelectorAll('input')]
    const next = inputs[inputs.indexOf(e.target) + 1]
    if (next) next.focus()
    else e.target.blur()
  }

  return (
    <div onKeyDown={onKeyDown}>
      {draft.exercises.map((entry, i) => (
        <ExerciseBlock
          key={entry.exerciseId}
          entry={entry}
          unit={draft.unit}
          exercise={library.find((e) => e.id === entry.exerciseId)}
          previous={previous?.find((p) => p.exerciseId === entry.exerciseId)}
          previousLoaded={previous !== undefined}
          onChange={(next) => setExercises(draft.exercises.map((e, j) => (j === i ? next : e)))}
          onSwap={() => setPicking(i)}
          onRemove={() => setExercises(draft.exercises.filter((_, j) => j !== i))}
        />
      ))}
      <Button variant="secondary" className="mt-5 w-full" onClick={() => setPicking('add')}>
        <Icon name="plus" size={18} />Add exercise
      </Button>
      {picking !== null && (
        <ExercisePicker
          title={picking === 'add' ? 'Add exercise' : `Swap ${draft.exercises[picking]?.name}`}
          exclude={ids} onPick={pick} onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}

const ROW = 'grid grid-cols-[1.25rem_minmax(0,1fr)_5rem_4rem_1.5rem] items-center gap-2 sm:grid-cols-[2rem_9rem_7rem_6rem_1.5rem] sm:gap-3'

function ExerciseBlock({ entry, exercise, previous, previousLoaded, unit, onChange, onSwap, onRemove }: {
  entry: DraftExercise
  exercise: Exercise | undefined
  previous: PreviousPerformance | undefined
  previousLoaded: boolean
  unit: Draft['unit']
  onChange: (entry: DraftExercise) => void
  onSwap: () => void
  onRemove: () => void
}) {
  const [menu, setMenu] = useState(false)
  const bodyweight = exercise?.equipment === 'Bodyweight'

  const updateSet = (index: number, change: Partial<DraftSet>) =>
    onChange({ ...entry, sets: entry.sets.map((s, i) => (i === index ? { ...s, ...change } : s)) })
  const run = (action: () => void) => () => { setMenu(false); action() }

  return (
    <section aria-label={entry.name} className="border-t border-line py-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg leading-snug font-bold">{entry.name}</h2>
          <p className="text-[15px] text-muted">Target {formatTarget(entry.target)}</p>
          {exercise?.notes && <p className="text-[15px]">{exercise.notes}</p>}
          {previous && !previous.sameWorkout && (
            <p className="text-[15px] text-muted">Previous from {previous.workoutName}, {formatDate(previous.date)}</p>
          )}
        </div>
        <IconButton icon="more" label={`Options for ${entry.name}`} onClick={() => setMenu(true)} className="-mt-1.5 -mr-2" />
      </div>

      <div className={`${ROW} mt-2 text-sm text-muted`} aria-hidden="true">
        <span>Set</span><span className="pl-2.5">Previous</span>
        <span className="text-center">{bodyweight ? `+ ${unit}` : unit}</span><span className="text-center">Reps</span><span />
      </div>
      {entry.sets.map((set, i) => {
        const before = previous?.sets.find((s) => s.position === i + 1)
        const state = setState(set, bodyweight)
        const better = state === 'done' && beatsPrevious(set, before, unit)
        return (
          <div key={i} className={`${ROW} mt-2`}>
            <span className="font-semibold tabular-nums">{i + 1}</span>
            {before ? (
              <button type="button"
                aria-label={`Set ${i + 1}: use previous, ${formatSet(before, unit)}`}
                onClick={() => updateSet(i, {
                  ...(before.weightKg === 0 ? { weight: '' } : weightFromKg(before.weightKg, unit)), reps: String(before.reps),
                })}
                className="min-h-11 justify-self-start rounded-lg bg-surface px-2.5 text-left whitespace-nowrap tabular-nums hover:bg-accent-soft">
                {formatSet(before, unit)}
              </button>
            ) : (
              <span className="px-2.5 text-muted">{previousLoaded ? '–' : ''}</span>
            )}
            <input className="field px-1 text-center text-lg font-semibold tabular-nums" type="text" inputMode="decimal"
              enterKeyHint="next" autoComplete="off" maxLength={7}
              aria-label={`${entry.name} set ${i + 1} weight in ${unit}`} value={set.weight}
              onFocus={(e) => e.target.select()}
              onChange={(e) => updateSet(i, { weight: e.target.value.replace(/[^\d.,]/g, '') })} />
            <input className="field px-1 text-center text-lg font-semibold tabular-nums" type="text" inputMode="numeric"
              enterKeyHint="next" autoComplete="off" maxLength={3}
              aria-label={`${entry.name} set ${i + 1} reps`} value={set.reps}
              onFocus={(e) => e.target.select()}
              onChange={(e) => updateSet(i, { reps: e.target.value.replace(/\D/g, '') })} />
            <span className={better ? 'text-good' : 'text-accent'} role="img"
              aria-label={better ? 'Done, better than previous' : state === 'done' ? 'Done' : 'Not done'}>
              {state === 'done' && <Icon name={better ? 'up' : 'check'} />}
            </span>
          </div>
        )
      })}
      <Button variant="quiet" className="mt-1 -ml-2 px-2!"
        onClick={() => onChange({ ...entry, sets: [...entry.sets, { weight: '', reps: '' }] })}>
        <Icon name="plus" size={18} />Add set
      </Button>

      {menu && (
        <Dialog title={entry.name} onClose={() => setMenu(false)}>
          <p className="mb-3 text-muted">Changes apply to this session only. Your saved workout stays the same.</p>
          <div className="grid gap-2">
            {entry.sets.length > 1 && (
              <Button variant="secondary" onClick={run(() => onChange({ ...entry, sets: entry.sets.slice(0, -1) }))}>
                Remove set {entry.sets.length}
              </Button>
            )}
            <Button variant="secondary" onClick={run(onSwap)}>Swap for another exercise</Button>
            <Button variant="danger" onClick={run(onRemove)}>Remove from this session</Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
