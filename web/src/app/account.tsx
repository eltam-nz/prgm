import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from '@prgm/shared'
import type { Api, Backend } from '../api/api'
import { DraftProvider } from '../train/DraftProvider'

interface Account {
  user: User
  api: Api
}
const AccountContext = createContext<Account | null>(null)

export function useAccount(): Account {
  const account = useContext(AccountContext)
  if (!account) throw new Error('useAccount needs an AccountProvider')
  return account
}

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; user: User | null }

/** Finds the signed-in account and binds everything below it to that account. */
export function AccountProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  useEffect(() => {
    let live = true
    backend.currentUser().then(
      (user) => live && setState({ status: 'ready', user }),
      () => live && setState({ status: 'error' }),
    )
    return () => { live = false }
  }, [backend])

  if (state.status === 'loading') return null
  if (state.status === 'error') return <p className="p-6">Couldn’t load your account. Reload to try again.</p>
  // The sign-in page goes here when accounts are added.
  if (!state.user) return <p className="p-6">You’re signed out.</p>
  // The key gives each account a fresh tree, so no cached data can cross over.
  return <SignedIn key={state.user.id} backend={backend} user={state.user}>{children}</SignedIn>
}

function SignedIn({ backend, user, children }: { backend: Backend; user: User; children: ReactNode }) {
  const account = useMemo(() => ({ user, api: backend.forUser(user) }), [backend, user])
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  }))
  return (
    <AccountContext value={account}>
      <QueryClientProvider client={client}>
        <DraftProvider userId={user.id}>{children}</DraftProvider>
      </QueryClientProvider>
    </AccountContext>
  )
}
