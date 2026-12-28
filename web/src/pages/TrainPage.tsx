import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useExercises, useSaveSession, useSessions } from '../app/data'
import { formatDate, plural } from '../app/format'
import { countSets, draftToSession } from '../train/draft'
import { useDraft } from '../train/DraftProvider'
import { SetLogger, useIsBodyweight } from '../train/SetLogger'
import { Button, Confirm, ErrorNote, PageTitle } from '../ui/ui'

export function TrainPage() {
  const navigate = useNavigate()
  const { draft, setDraft } = useDraft()
  const isBodyweight = useIsBodyweight()
  const libraryLoaded = useExercises().isSuccess
  const last = useSessions().data?.find((s) => s.workoutId === draft?.workoutId)
  const save = useSaveSession()
  const [asking, setAsking] = useState<'finish' | 'discard' | null>(null)

  // After saving, the draft is gone but the move to the saved session is still under way.
  if (!draft) return save.isSuccess ? null : <Navigate to="/" replace />
  if (!libraryLoaded) return null
  const counts = countSets(draft, isBodyweight)
  const missing = counts.blank + counts.incomplete

  function finish() {
    setAsking(null)
    const session = draftToSession(draft!, isBodyweight, new Date().toISOString())
    // The draft is only cleared once the session is safely stored.
    save.mutate(session, {
      onSuccess: async () => {
        await navigate(`/progress/sessions/${session.id}`, { replace: true, state: { justFinished: true } })
        setDraft(null)
      },
    })
  }

  return (
    <>
      <PageTitle back={{ to: '/', label: 'Choose a workout' }}
        sub={last ? `Last done ${formatDate(last.startedAt)}` : 'First time doing this workout'}>
        {draft.workoutName}
      </PageTitle>
      <SetLogger draft={draft} onChange={setDraft} />
      {save.isError && <ErrorNote error={save.error}>Couldn’t save the session. Your sets are still on this device.</ErrorNote>}
      <div className="mt-6 grid gap-2">
        <Button className="min-h-14 text-lg!" disabled={counts.done === 0 || save.isPending}
          onClick={() => (missing ? setAsking('finish') : finish())}>
          Finish workout ({plural(counts.done, 'set')})
        </Button>
        <Button variant="danger" onClick={() => setAsking('discard')}>Discard session</Button>
      </div>
      {asking === 'finish' && (
        <Confirm title="Finish now?" cancel="Keep training" action="Finish workout"
          body={[
            counts.incomplete ? `${plural(counts.incomplete, 'set')} missing a weight or reps.` : '',
            counts.blank ? `${plural(counts.blank, 'set')} left blank.` : '',
            'Only complete sets are saved.',
          ].filter(Boolean).join(' ')}
          onClose={() => setAsking(null)} onConfirm={finish} />
      )}
      {asking === 'discard' && (
        <Confirm title="Discard this session?" body="Everything you entered in it is deleted." danger
          cancel="Keep training" action="Discard" onClose={() => setAsking(null)}
          onConfirm={() => { setDraft(null); navigate('/') }} />
      )}
    </>
  )
}
