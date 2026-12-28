import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@prgm/shared'
import type { Api, Backend, SignedInUser } from '../api/api'
import { ApiError } from '../api/errors'
import { DraftProvider } from '../train/DraftProvider'
import { ErrorCard } from './ErrorPage'

interface Account {
  user: User
  api: Api
  /** Null when there is nothing to sign out of. */
  signOut: (() => Promise<void>) | null
}

/** The server's own page. Comes back to where the person was. */
const SIGN_IN = '/eltam/sign-in'
function GoToSignIn() {
  useEffect(() => {
    window.location.assign(`${SIGN_IN}?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
  }, [])
  return null
}

const AccountContext = createContext<Account | null>(null)

export function useAccount(): Account {
  const account = useContext(AccountContext)
  if (!account) throw new Error('useAccount needs an AccountProvider')
  return account
}

type State = { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'ready'; me: SignedInUser | null }

/** Finds the signed-in account and binds everything below it to that account. */
export function AccountProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  useEffect(() => {
    let live = true
    backend.currentUser().then(
      (me) => live && setState({ status: 'ready', me }),
      (error: unknown) => live && setState({ status: 'error', error }),
    )
    return () => { live = false }
  }, [backend])
  const onSignedOut = useCallback(() => setState({ status: 'ready', me: null }), [])

  if (state.status === 'loading') return null
  if (state.status === 'error') return <ErrorCard error={state.error} />
  if (!state.me) return <GoToSignIn />
  // The key gives each account a fresh tree, so no cached data can cross over.
  return <SignedIn key={state.me.user.id} backend={backend} me={state.me} onSignedOut={onSignedOut}>{children}</SignedIn>
}

function SignedIn({ backend, me, onSignedOut, children }:
  { backend: Backend; me: SignedInUser; onSignedOut: () => void; children: ReactNode }) {
  const account = useMemo((): Account => ({
    user: me.user,
    api: backend.forUser(me.user, onSignedOut),
    signOut: backend.signOut && (async () => { await backend.signOut!(me.user); window.location.assign(SIGN_IN) }),
  }), [backend, me, onSignedOut])
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // The server may be on the local network, and there is a copy on the device.
        networkMode: 'always',
        retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status < 500),
        // With nothing to show, let the error page explain instead of a blank screen.
        throwOnError: (_error, query) => query.state.data === undefined,
      },
    },
  }))
  return (
    <AccountContext value={account}>
      <QueryClientProvider client={client}>
        <DraftProvider userId={me.user.id}>{children}</DraftProvider>
      </QueryClientProvider>
    </AccountContext>
  )
}
