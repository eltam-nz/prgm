import { Link } from 'react-router'
import { useExercises, useWorkouts } from '../app/data'
import { plural } from '../app/format'
import { Icon } from '../ui/Icon'
import { WorkoutTile } from '../ui/WorkoutTile'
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
      <ul className="grid gap-3 lg:grid-cols-2">
        {workouts.map((w, i) => (
          <li key={w.id}>
            <Link to={`/workouts/${w.id}`} className="card block h-full hover:bg-raised">
              <span className="flex items-center gap-3">
                <WorkoutTile index={i} />
                <span className="mr-auto text-xl font-bold wrap-anywhere">{w.name}</span>
                <span className="flex items-center text-[15px] font-semibold text-accent-text">Edit<Icon name="chevronRight" size={18} /></span>
              </span>
              <span className="mt-3 block">
                {w.exercises.map((e) => (
                  <span key={e.exerciseId} className="flex justify-between gap-3 text-[15px] text-muted">
                    <span>{exercises.find((x) => x.id === e.exerciseId)?.name}</span>
                    <span className="shrink-0 tabular-nums">{plural(e.sets, 'set')}</span>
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
