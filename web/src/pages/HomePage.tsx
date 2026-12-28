import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Workout } from '@prgm/shared'
import { newId } from '../api/storage'
import { useExercises, useSessions, useSettings, useWorkouts } from '../app/data'
import { daysAgo, plural } from '../app/format'
import { countSets, startDraft } from '../train/draft'
import { useDraft } from '../train/DraftProvider'
import { useIsBodyweight } from '../train/SetLogger'
import { Icon } from '../ui/Icon'
import { WorkoutTile } from '../ui/WorkoutTile'
import { buttonClass, Confirm, Empty, PageTitle } from '../ui/ui'

export function HomePage() {
  const navigate = useNavigate()
  const { draft, setDraft } = useDraft()
  const isBodyweight = useIsBodyweight()
  const workouts = useWorkouts().data
  const exercises = useExercises().data
  const sessions = useSessions().data
  const settings = useSettings().data
  const [replacing, setReplacing] = useState<Workout | null>(null)
  if (!workouts || !exercises || !sessions || !settings) return null

  function start(workout: Workout) {
    setDraft(startDraft(newId(), workout, exercises!, settings!.unit, new Date()))
    navigate('/train')
  }
  function choose(workout: Workout) {
    if (!draft) return start(workout)
    if (draft.workoutId === workout.id) return navigate('/train')
    setReplacing(workout)
  }
  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name

  return (
    <>
      <PageTitle>Choose a workout</PageTitle>
      {draft && (
        <Link to="/train" className="mb-3 flex min-h-16 items-center justify-between gap-3 rounded-3xl bg-accent px-4 py-3 text-on-accent">
          <span>
            <span className="block text-lg leading-snug font-bold">Resume {draft.workoutName}</span>
            <span className="text-[15px]">{plural(countSets(draft, isBodyweight).done, 'set')} done</span>
          </span>
          <Icon name="chevronRight" />
        </Link>
      )}
      {workouts.length === 0 ? (
        <Empty action={<Link to="/workouts/new" className={buttonClass()}>Create a workout</Link>}>
          You need a workout before you can train.
        </Empty>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {workouts.map((w, i) => {
            const last = sessions.find((s) => s.workoutId === w.id)
            return (
              <li key={w.id}>
                <button type="button" onClick={() => choose(w)} disabled={w.exercises.length === 0}
                  className="card flex h-full w-full items-start gap-3.5 text-left hover:bg-raised disabled:opacity-50">
                  <WorkoutTile index={i} />
                  <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-xl font-bold wrap-anywhere">{w.name}</span>
                    <span className="shrink-0 text-[15px] text-muted">{last ? daysAgo(last.startedAt) : 'Not done yet'}</span>
                  </span>
                  <span className="mt-0.5 block text-[15px] text-muted">
                    {w.exercises.map((e) => nameOf(e.exerciseId)).filter(Boolean).join(', ') || 'No exercises'}
                  </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {replacing && draft && (
        <Confirm title={`Discard ${draft.workoutName}?`}
          body={`You have an unfinished ${draft.workoutName} session. Starting ${replacing.name} deletes what you entered.`}
          cancel="Keep it" action={`Discard and start ${replacing.name}`} danger
          onClose={() => setReplacing(null)} onConfirm={() => start(replacing)} />
      )}
    </>
  )
}
