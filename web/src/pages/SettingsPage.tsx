import { useState } from 'react'
import type { Settings, Theme, Unit } from '@prgm/shared'
import { useQueryClient } from '@tanstack/react-query'
import { resetSampleData } from '../api/mockBackend'
import { useAccount } from '../app/account'
import { useSaveSettings, useSettings } from '../app/data'
import { isPreview } from '../app/router'
import { convertDraft } from '../train/draft'
import { useDraft } from '../train/DraftProvider'
import { Button, Confirm, ErrorNote, PageTitle, Segmented } from '../ui/ui'

export function SettingsPage() {
  const { api, user } = useAccount()
  const client = useQueryClient()
  const settings = useSettings().data
  const save = useSaveSettings()
  const { draft, setDraft } = useDraft()
  const [resetting, setResetting] = useState(false)
  if (!settings) return null

  const update = (change: Partial<Settings>) => save.mutate({ unit: settings.unit, theme: settings.theme, ...change }, {
    onSuccess: ({ unit }) => { if (draft) setDraft(convertDraft(draft, unit)) },
  })

  async function download() {
    const [exercises, workouts, sessions] = await Promise.all([api.listExercises(), api.listWorkouts(), api.listSessions()])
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
      <div className="grid gap-6">
        <section>
          <h2 className="mb-1.5 font-semibold">Weight unit</h2>
          <Segmented<Unit> label="Weight unit" value={settings.unit} onChange={(unit) => update({ unit })}
            options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]} />
          <p className="mt-1.5 text-[15px] text-muted">Everything you’ve logged is converted for display.</p>
        </section>
        <section>
          <h2 className="mb-1.5 font-semibold">Theme</h2>
          <Segmented<Theme> label="Theme" value={settings.theme} onChange={(theme) => update({ theme })}
            options={[{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </section>
        {save.isError && <ErrorNote>Couldn’t save your settings. Try again.</ErrorNote>}
        <section>
          <h2 className="mb-1.5 font-semibold">Your data</h2>
          {isPreview
            ? <p className="text-[15px] text-muted">Export to a JSON file is turned off in this preview.</p>
            : <Button variant="secondary" onClick={download}>Export as JSON</Button>}
        </section>
        <section className="border-t border-line pt-5">
          <h2 className="mb-1.5 font-semibold">Preview with sample data</h2>
          <p className="mb-3 text-[15px] text-muted">There is no server yet. The training history is made up, and your changes are kept in this browser only.</p>
          <Button variant="secondary" onClick={() => setResetting(true)}>Reset sample data</Button>
        </section>
      </div>
      {resetting && (
        <Confirm title="Reset sample data?" body="Everything you’ve added or changed in this preview is deleted." danger action="Reset"
          onClose={() => setResetting(false)}
          onConfirm={() => { resetSampleData(user.id); setDraft(null); setResetting(false); void client.invalidateQueries() }} />
      )}
    </>
  )
}
