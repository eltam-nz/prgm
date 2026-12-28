import { useState } from 'react'
import { BACKGROUNDS } from '@prgm/shared'
import type { Settings, Unit } from '@prgm/shared'
import { useQueryClient } from '@tanstack/react-query'
import { UnreachableError } from '../api/errors'
import { resetSampleData } from '../api/mockBackend'
import { useAccount } from '../app/account'
import { useSyncStatus } from '../app/SyncBanner'
import { useSaveSettings, useSettings } from '../app/data'
import { isPreview } from '../app/mode'
import { convertDraft } from '../train/draft'
import { useDraft } from '../train/DraftProvider'
import { Icon } from '../ui/Icon'
import { Button, Confirm, ErrorNote, PageTitle, Segmented } from '../ui/ui'

export function SettingsPage() {
  const { api, user, signOut } = useAccount()
  const sync = useSyncStatus()
  const client = useQueryClient()
  const settings = useSettings().data
  const save = useSaveSettings()
  const { draft, setDraft } = useDraft()
  const [resetting, setResetting] = useState(false)
  const [failed, setFailed] = useState<{ what: string; error: unknown } | null>(null)
  if (!settings) return null

  const update = (change: Partial<Settings>) => save.mutate({ unit: settings.unit, background: settings.background, ...change }, {
    onSuccess: ({ unit }) => { if (draft) setDraft(convertDraft(draft, unit)) },
  })

  async function download() {
    setFailed(null)
    const [exercises, workouts, sessions] = await Promise.all([api.listExercises(), api.listWorkouts(), api.listSessions()])
    // The device's own copy leaves out older sessions, which a backup must not.
    if (!api.sync.status().reachable) throw new UnreachableError()
    const json = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), exercises, workouts, sessions }, null, 2)
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'prgm-export.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  return (
    <>
      <PageTitle>Settings</PageTitle>
      <div className="grid gap-3">
        <section className="card">
          <h2 className="mb-1.5 font-semibold">Weight unit</h2>
          <Segmented<Unit> label="Weight unit" value={settings.unit} onChange={(unit) => update({ unit })}
            options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]} />
          <p className="mt-1.5 text-[15px] text-muted">Everything you’ve logged is converted for display.</p>
        </section>
        <section className="card">
          <h2 className="mb-2 font-semibold">Background</h2>
          <div role="group" aria-label="Background" className="grid grid-cols-3 gap-2">
            {BACKGROUNDS.map((background) => {
              const active = background === settings.background
              return (
                // The attribute gives the swatch its own background's colours.
                <button key={background} type="button" data-background={background} aria-pressed={active}
                  onClick={() => update({ background })}
                  className={`glass-backdrop flex min-h-20 items-end justify-between rounded-2xl p-3 font-semibold capitalize ${
                    active ? 'border-2 border-ink' : 'border border-line'}`}>
                  {background}{active && <Icon name="check" size={18} />}
                </button>
              )
            })}
          </div>
        </section>
        {save.isError && <ErrorNote error={save.error}>Couldn’t save your settings.</ErrorNote>}
        <section className="card">
          <h2 className="mb-1.5 font-semibold">Your data</h2>
          {isPreview
            ? <p className="text-[15px] text-muted">Export to a JSON file is turned off in this preview.</p>
            : <Button variant="secondary" onClick={() => download().catch((error: unknown) => setFailed({ what: 'Couldn’t export your data.', error }))}>Export as JSON</Button>}
        </section>
        {isPreview && (
        <section className="card">
          <h2 className="mb-1.5 font-semibold">Preview with sample data</h2>
          <p className="mb-3 text-[15px] text-muted">There is no server yet. The training history is made up, and your changes are kept in this browser only.</p>
          <Button variant="secondary" onClick={() => setResetting(true)}>Reset sample data</Button>
        </section>
        )}
        {signOut && (
          <section className="card">
            <h2 className="mb-1.5 font-semibold">Signed in as {user.name}</h2>
            <p className="mb-3 text-[15px] text-muted">Your name and PIN are managed in Eltam.</p>
            {sync.waiting > 0 && (
              <p className="mb-3 text-[15px]">Sessions waiting to sync stay on this device until you sign in again.</p>
            )}
            <Button variant="secondary" onClick={() => signOut().catch((error: unknown) => setFailed({ what: 'Couldn’t sign out.', error }))}>
              Sign out
            </Button>
          </section>
        )}
        {failed && <ErrorNote error={failed.error}>{failed.what}</ErrorNote>}
      </div>
      {resetting && (
        <Confirm title="Reset sample data?" body="Everything you’ve added or changed in this preview is deleted." danger action="Reset"
          onClose={() => setResetting(false)}
          onConfirm={() => { resetSampleData(user.id); setDraft(null); setResetting(false); void client.invalidateQueries() }} />
      )}
    </>
  )
}
