import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { exerciseHistory, fromKg, measure } from '@prgm/shared'
import type { Metric, Session, Unit } from '@prgm/shared'
import { useExercises, useSessions, useSettings } from '../app/data'
import { formatDate, formatDuration, formatNumber, formatSet, plural } from '../app/format'
import { Icon } from '../ui/Icon'
import { LineChart } from '../ui/LineChart'
import { Button, Empty, PageTitle, Segmented } from '../ui/ui'

export function ProgressPage() {
  const [params, setParams] = useSearchParams()
  const sessions = useSessions().data
  const unit = useSettings().data?.unit
  if (!sessions || !unit) return null
  const view = params.get('view') === 'history' ? 'history' : 'exercise'
  return (
    <>
      <PageTitle>Progress</PageTitle>
      {sessions.length === 0 ? <Empty>Finish a workout and it shows up here.</Empty> : (
        <>
          <Segmented label="View" value={view}
            options={[{ value: 'exercise', label: 'By exercise' }, { value: 'history', label: 'Session history' }]}
            onChange={(v) => setParams((p) => { p.set('view', v); return p }, { replace: true })} />
          {view === 'exercise'
            ? <ByExercise sessions={sessions} unit={unit} selected={params.get('exercise')}
                onSelect={(id) => setParams((p) => { p.set('exercise', id); return p }, { replace: true })} />
            : <History sessions={sessions} />}
        </>
      )}
    </>
  )
}

const LABELS: Record<Metric, string> = {
  topWeight: 'Top weight', oneRepMax: 'Est. 1RM', volume: 'Volume', mostReps: 'Best set', totalReps: 'Total reps',
}
const RANGES = [
  { value: '90', label: '3 months' }, { value: '365', label: '1 year' }, { value: 'all', label: 'All' },
] as const
type Range = (typeof RANGES)[number]['value']

function ByExercise({ sessions, unit, selected, onSelect }:
  { sessions: Session[]; unit: Unit; selected: string | null; onSelect: (id: string) => void }) {
  const exercises = useExercises().data ?? []
  const [metricChoice, setMetric] = useState<Metric>('topWeight')
  const [range, setRange] = useState<Range>('90')
  const [workoutChoice, setWorkout] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const trained = new Set(sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)))
  // An exercise opened from the library is listed even before it has any data.
  const options = exercises.filter((e) => trained.has(e.id) || e.id === selected)
  const id = options.some((e) => e.id === selected) ? selected! : sessions[0]!.exercises[0]?.exerciseId ?? options[0]?.id ?? ''

  const inRange = useMemo(() => {
    const from = range === 'all' ? '' : new Date(Date.now() - Number(range) * 86_400_000).toISOString()
    return exerciseHistory(sessions, id).filter((p) => p.date >= from)
  }, [sessions, id, range])

  // Heavy and light days on one line hide the trend, so start with the workout
  // that uses this exercise most.
  const workouts = [...Map.groupBy(inRange, (p) => p.workoutId)]
    .map(([workoutId, list]) => ({ id: workoutId, name: list.at(-1)!.workoutName, count: list.length }))
    .sort((a, b) => b.count - a.count)
  const workout = workoutChoice === 'all' || workouts.some((w) => w.id === workoutChoice)
    ? workoutChoice : workouts[0]?.id
  const history = useMemo(
    () => (workout === 'all' ? inRange : inRange.filter((p) => p.workoutId === workout)), [inRange, workout])

  // Unweighted history has nothing useful to say about load, so chart reps.
  const weighted = history.some((p) => p.sets.some((s) => s.weightKg > 0))
  const metrics: Metric[] = weighted ? ['topWeight', 'oneRepMax', 'volume'] : ['mostReps', 'totalReps']
  const metric = metrics.includes(metricChoice) ? metricChoice : metrics[0]!
  const points = useMemo(() => history.map((p) => {
    const value = measure(p.sets, metric)
    return {
      date: p.date,
      value: metric === 'mostReps' || metric === 'totalReps' ? value
        : metric === 'volume' ? Math.round(fromKg(value, unit)) : fromKg(value, unit),
      detail: p.sets.map((s) => formatSet(s, unit)).join(', '),
    }
  }), [history, metric, unit])

  const rows = [...history].reverse()
  return (
    <>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <select className="field font-semibold" aria-label="Exercise" value={id} onChange={(e) => { onSelect(e.target.value); setWorkout(null); setShowAll(false) }}>
          {options.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <Segmented label="Time range" options={[...RANGES]} value={range} onChange={setRange} />
        {workouts.length > 1 && (
          <select className="field" aria-label="Workout" value={workout ?? ''} onChange={(e) => setWorkout(e.target.value)}>
            {workouts.map((w) => <option key={w.id} value={w.id}>In {w.name}</option>)}
            <option value="all">In all workouts</option>
          </select>
        )}
      </div>
      {points.length === 0 ? <div className="mt-4"><Empty>No sessions with this exercise in this period.</Empty></div> : (
        <>
          <div className="card mt-4">
          <div className="mb-3">
            <Segmented label="Measure" value={metric} onChange={setMetric}
              options={metrics.map((m) => ({ value: m, label: LABELS[m] }))} />
          </div>
          <p className="mb-3">
            <span className="text-[28px] leading-tight font-bold">{formatNumber(points.at(-1)!.value)} {weighted ? unit : 'reps'}</span>
            <span className="ml-2 text-[15px] text-muted">{formatDate(points.at(-1)!.date)}</span>
          </p>
          <LineChart points={points} label={LABELS[metric]} unit={weighted ? unit : 'reps'} />
          {metric === 'oneRepMax' && (
            <p className="mt-2 text-[15px] text-muted">Estimated with the Epley formula. It is less reliable for sets above about 10 reps.</p>
          )}
          </div>
          <h2 className="mt-6 mb-2 text-lg font-bold">Sets logged</h2>
          <ul className="card rows py-1.5!">
            {(showAll ? rows : rows.slice(0, 8)).map((p) => (
              <li key={p.sessionId}>
                <Link to={`/progress/sessions/${p.sessionId}`}
                  className="-mx-2 block rounded-lg px-2 py-2.5 hover:bg-surface sm:flex sm:justify-between sm:gap-4">
                  <span className="block text-[15px] text-muted">{formatDate(p.date)}, {p.workoutName}</span>
                  <span className="flex flex-wrap gap-x-4 tabular-nums">
                    {p.sets.map((s) => <span key={s.position} className="whitespace-nowrap">{formatSet(s, unit)}</span>)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!showAll && rows.length > 8 && (
            <Button variant="quiet" className="mt-2 -ml-4" onClick={() => setShowAll(true)}>Show all {rows.length}</Button>
          )}
        </>
      )}
    </>
  )
}

function History({ sessions }: { sessions: Session[] }) {
  const [limit, setLimit] = useState(20)
  const months = new Map<string, Session[]>()
  for (const s of sessions.slice(0, limit)) {
    const month = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    months.set(month, [...(months.get(month) ?? []), s])
  }
  return (
    <>
      {[...months].map(([month, list]) => (
        <section key={month} aria-label={month} className="mt-5">
          <h2 className="mb-2 text-lg font-bold">{month}</h2>
          <ul className="card rows py-1.5!">
            {list.map((s) => (
              <li key={s.id}>
                <Link to={`/progress/sessions/${s.id}`} className="-mx-2 flex min-h-15 items-center justify-between gap-3 rounded-lg px-2 hover:bg-surface">
                  <span>
                    <span className="block font-semibold wrap-anywhere">{s.workoutName}</span>
                    <span className="block text-[15px] text-muted">
                      {formatDate(s.startedAt)}, {formatDuration(s.startedAt, s.finishedAt)}, {plural(countLogged(s), 'set')}
                    </span>
                  </span>
                  <span className="text-muted"><Icon name="chevronRight" size={18} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {sessions.length > limit && (
        <Button variant="secondary" className="mt-4 w-full" onClick={() => setLimit(limit + 20)}>
          Show older ({formatNumber(sessions.length - limit)} more)
        </Button>
      )}
    </>
  )
}
const countLogged = (s: Session) => s.exercises.reduce((n, e) => n + e.sets.length, 0)
