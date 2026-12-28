import { useState } from 'react'
import { Icon } from '../ui/Icon'
import { Button, ErrorNote, Field } from '../ui/ui'

export function SignInPage({ onSignIn }: { onSignIn: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  return (
    <div className="glass-backdrop grid min-h-dvh place-items-center p-4">
      <form className="card w-full max-w-sm p-6!" onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        await onSignIn(password).catch((reason: unknown) => { setError(reason); setBusy(false) })
      }}>
        <h1 className="mb-6 flex items-center gap-2 text-3xl font-extrabold tracking-wide">
          <span className="text-accent"><Icon name="barbell" size={32} /></span>PRGM
        </h1>
        <Field label="Password">
          {(id) => <input id={id} className="field" type="password" autoComplete="current-password" autoFocus
            value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        {error != null && <ErrorNote error={error}>Couldn’t sign in.</ErrorNote>}
        <Button type="submit" className="mt-4 w-full" disabled={!password || busy}>Sign in</Button>
      </form>
    </div>
  )
}
