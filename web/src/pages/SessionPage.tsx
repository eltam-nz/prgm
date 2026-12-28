import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { fromKg, volumeKg } from '@prgm/shared'
import type { Session, Unit } from '@prgm/shared'
import { useDeleteSession, useExercises, useSaveSession, useSessions, useSettings } from '../app/data'
import { formatDate, formatDuration, formatNumber, formatSet, plural } from '../app/format'
import { countSets, draftToSession, sessionToDraft } from '../train/draft'
import { SetLogger, useIsBodyweight } from '../train/SetLogger'
import { Button, Confirm, ErrorNote, NotFound, PageTitle } from '../ui/ui'

const BACK = { to: '/progress?view=history', label: 'Session history' }

export function SessionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const justFinished = Boolean((useLocation().state as { justFinished?: boolean } | null)?.justFinished)
  const sessions = useSessions().data
  const unit = useSettings().data?.unit
  const remove = useDeleteSession()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (!sessions || !unit) return null
  const session = sessions.find((s) => s.id === id)
  if (!session) return remove.isSuccess ? null : <NotFound what="session" />
  if (editing) return <EditSession session={session} unit={unit} onDone={() => setEditing(false)} />

  const sets = session.exercises.flatMap((e) => e.sets)
  return (
    <>
      <PageTitle back={BACK} sub={`${formatDate(session.startedAt)}, ${formatDuration(session.startedAt, session.finishedAt)}`}
        action={<Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}>
        {justFinished ? `${session.workoutName} saved` : session.workoutName}
      </PageTitle>
      <p className="mb-4 text-muted">
        {plural(sets.length, 'set')}, {formatNumber(Math.round(fromKg(volumeKg(sets), unit)))} {unit} total volume
      </p>
      <ul className="card rows py-1.5!">
        {session.exercises.map((e) => (
          <li key={e.exerciseId} className="py-3">
            <h2 className="font-semibold">{e.exerciseName}</h2>
            <p className="flex flex-wrap gap-x-5 tabular-nums">
              {e.sets.map((s) => <span key={s.position} className="whitespace-nowrap">{formatSet(s, unit)}</span>)}
            </p>
          </li>
        ))}
      </ul>
      {remove.isError && <ErrorNote error={remove.error}>Couldn’t delete the session.</ErrorNote>}
      <Button variant="danger" className="mt-4 -ml-4" onClick={() => setDeleting(true)}>Delete session</Button>
      {deleting && (
        <Confirm title="Delete this session?" body="Its sets are removed from your progress. This can’t be undone." danger action="Delete session"
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            setDeleting(false)
            remove.mutate(session.id, { onSuccess: () => navigate('/progress?view=history', { replace: true }) })
          }} />
      )}
    </>
  )
}

function EditSession({ session, unit, onDone }: { session: Session; unit: Unit; onDone: () => void }) {
  const save = useSaveSession()
  const isBodyweight = useIsBodyweight()
  const libraryLoaded = useExercises().isSuccess
  const [draft, setDraft] = useState(() => sessionToDraft(session, unit))
  if (!libraryLoaded) return null
  const { done, incomplete } = countSets(draft, isBodyweight)
  return (
    <>
      <PageTitle sub={formatDate(session.startedAt)}>Edit {session.workoutName}</PageTitle>
      <SetLogger draft={draft} onChange={setDraft} before={session.startedAt} />
      {incomplete > 0 && <ErrorNote>{plural(incomplete, 'set')} missing a weight or reps. Fill or clear before saving.</ErrorNote>}
      {save.isError && <ErrorNote error={save.error}>Couldn’t save your changes.</ErrorNote>}
      <div className="mt-6 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
        <Button disabled={done === 0 || incomplete > 0 || save.isPending}
          onClick={() => save.mutate(draftToSession(draft, isBodyweight, session.finishedAt), { onSuccess: onDone })}>
          Save changes
        </Button>
      </div>
    </>
  )
}
