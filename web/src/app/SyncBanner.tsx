import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { Button } from '../ui/ui'
import { useAccount } from './account'
import { plural } from './format'

const RETRY_MS = 15_000

export function useSyncStatus() {
  const { sync } = useAccount().api
  return useSyncExternalStore(sync.subscribe, sync.status)
}

/** Says when the server is away or sessions are waiting, and keeps trying to send them. */
export function SyncBanner() {
  const { sync } = useAccount().api
  const client = useQueryClient()
  const status = useSyncStatus()
  const unsettled = !status.reachable || status.waiting > 0

  useEffect(() => {
    const retry = () => { if (document.visibilityState === 'visible') void sync.retry() }
    retry()
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    const timer = unsettled ? setInterval(retry, RETRY_MS) : undefined
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', retry)
      clearInterval(timer)
    }
  }, [sync, unsettled])

  // Back in touch: swap the device's copy for the real thing.
  const before = useRef(status)
  useEffect(() => {
    const was = before.current
    before.current = status
    if ((!was.reachable && status.reachable) || status.waiting < was.waiting) void client.invalidateQueries()
  }, [status, client])

  if (!unsettled && status.rejected.length === 0) return null
  return (
    <div role="status" className="mb-3 grid gap-2 rounded-2xl bg-[var(--butter)] px-4 py-3 text-[15px] font-semibold text-on-accent">
      {unsettled && (
        <div className="flex items-center justify-between gap-3">
          <p>
            {status.reachable ? '' : 'Can’t reach the server. '}
            {status.waiting > 0
              ? `${plural(status.waiting, 'session')} saved on this device, waiting to sync.`
              : 'Showing what’s saved on this device.'}
          </p>
          <Button variant="quiet" className="shrink-0 px-2! text-on-accent! underline" onClick={() => void sync.retry()}>Try now</Button>
        </div>
      )}
      {status.rejected.map((r) => (
        <p key={r.id}>
          {r.workoutName} couldn’t sync: {r.reason}.{' '}
          <Link to={`/progress/sessions/${r.id}`} className="underline">Open it to fix or delete</Link>
        </p>
      ))}
    </div>
  )
}
