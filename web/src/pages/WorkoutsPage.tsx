import { Link } from 'react-router'
import { formatTarget } from '@prgm/shared'
import { useExercises, useWorkouts } from '../app/data'
import { Icon } from '../ui/Icon'
import { buttonClass, Empty, PageTitle } from '../ui/ui'

export function WorkoutsPage() {
  const workouts = useWorkouts().data
  const exercises = useExercises().data
  if (!workouts || !exercises) return null
  return (
    <>
      <PageTitle action={<Link to="/workouts/new" className={buttonClass()}><Icon name="plus" size={18} />New</Link>}>
        Workouts
      </PageTitle>
      {workouts.length === 0 && <Empty>No workouts yet. Create one to start training.</Empty>}
      <ul>
        {workouts.map((w) => (
          <li key={w.id} className="border-t border-line">
            <Link to={`/workouts/${w.id}`} className="-mx-2 block rounded-lg px-2 py-4 hover:bg-surface">
              <span className="flex items-center justify-between gap-3">
                <span className="text-lg font-bold wrap-anywhere">{w.name}</span>
                <span className="flex items-center text-[15px] font-semibold text-accent">Edit<Icon name="chevronRight" size={18} /></span>
              </span>
              <span className="mt-1 block">
                {w.exercises.map((e) => (
                  <span key={e.exerciseId} className="flex justify-between gap-3 text-[15px] text-muted">
                    <span>{exercises.find((x) => x.id === e.exerciseId)?.name}</span>
                    <span className="shrink-0 tabular-nums">{formatTarget(e)}</span>
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
