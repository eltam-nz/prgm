import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { storage, userKey } from '../api/storage'
import type { Draft } from './draft'

/**
 * The session in progress. It is written to this device on every keystroke, so
 * a locked phone, a refresh or a lost connection never loses a set.
 */
interface DraftStore {
  draft: Draft | null
  setDraft: (draft: Draft | null) => void
}
const DraftContext = createContext<DraftStore | null>(null)

export function useDraft(): DraftStore {
  const store = useContext(DraftContext)
  if (!store) throw new Error('useDraft needs a DraftProvider')
  return store
}

function load(key: string): Draft | null {
  const raw = storage.get(key)
  return raw ? (JSON.parse(raw) as Draft) : null
}

export function DraftProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const key = userKey(userId, 'draft')
  const [draft, setState] = useState(() => load(key))

  const setDraft = useCallback((next: Draft | null) => {
    if (next) storage.set(key, JSON.stringify(next))
    else storage.remove(key)
    setState(next)
  }, [key])

  // Stay in step with the same account open in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) setState(load(key)) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])

  return <DraftContext value={{ draft, setDraft }}>{children}</DraftContext>
}
