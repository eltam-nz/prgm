import { Link, useSearchParams } from 'react-router'
import { MUSCLE_GROUPS } from '@prgm/shared'
import { useExercises } from '../app/data'
import { matchesSearch } from '../ui/ExercisePicker'
import { Icon } from '../ui/Icon'
import { Button, buttonClass, Empty, PageTitle } from '../ui/ui'

export function ExercisesPage() {
  const exercises = useExercises().data
  // Kept in the address, so coming back from an exercise finds the same list.
  const [params, setParams] = useSearchParams()
  if (!exercises) return null

  const set = (key: string, value: string) => setParams((p) => {
    if (value) p.set(key, value)
    else p.delete(key)
    return p
  }, { replace: true })
  const search = params.get('search') ?? ''
  const muscle = MUSCLE_GROUPS.find((m) => m === params.get('muscle'))
  const archivedCount = exercises.filter((e) => e.archived).length
  const viewingArchive = params.has('archived') && archivedCount > 0
  const shown = exercises.filter((e) =>
    e.archived === viewingArchive && (!muscle || e.muscleGroups.includes(muscle)) && matchesSearch(e, search))
  const from = { from: `/exercises${params.size ? `?${params}` : ''}` }

  return (
    <>
      <PageTitle action={<Link to="/exercises/new" state={from} className={buttonClass()}><Icon name="plus" size={18} />New</Link>}>
        Exercises
      </PageTitle>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_9rem] gap-2">
        <input className="field" type="search" aria-label="Search exercises" placeholder="Search"
          value={search} onChange={(e) => set('search', e.target.value)} />
        <select className="field" aria-label="Muscle" value={muscle ?? ''} onChange={(e) => set('muscle', e.target.value)}>
          <option value="">All muscles</option>
          {MUSCLE_GROUPS.map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      {shown.length === 0 && <Empty>No matching exercises.</Empty>}
      {/* An exercise is listed under every muscle it works. */}
      {MUSCLE_GROUPS.filter((group) => !muscle || group === muscle).map((group) => {
        const list = shown.filter((e) => e.muscleGroups.includes(group))
        if (list.length === 0) return null
        return (
          <section key={group} aria-label={group} className="mt-5">
            <h2 className="mb-2 text-lg font-bold">{group}</h2>
            <ul className="card rows py-1.5!">
              {list.map((e) => (
                <li key={e.id}>
                  <Link to={`/exercises/${e.id}`} state={from}
                    className="-mx-2 flex min-h-14 items-center justify-between gap-3 rounded-xl px-2 py-1.5 hover:bg-surface">
                    <span className="wrap-anywhere">
                      <span className="block font-semibold">{e.name}</span>
                      <span className="block text-[15px] text-muted">{[e.equipment, ...(e.muscleGroups.length > 1 ? [e.muscleGroups.join(' + ')] : [])].join(', ')}</span>
                    </span>
                    <span className="flex shrink-0 items-center text-[15px] font-semibold text-accent-text">Edit<Icon name="chevronRight" size={18} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {archivedCount > 0 && (
        <Button variant="quiet" className="mt-6 -ml-4" onClick={() => set('archived', viewingArchive ? '' : '1')}>
          {viewingArchive ? 'Back to active exercises' : `Show archived (${archivedCount})`}
        </Button>
      )}
    </>
  )
}
