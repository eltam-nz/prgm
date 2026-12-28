import { useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { Confirm } from './ui'

/** Asks before leaving a form whose values differ from when it opened. Render `dialog`. */
export function useUnsavedChanges(values: unknown, what: string) {
  const [initial] = useState(() => JSON.stringify(values))
  const saved = useRef(false)
  const blocker = useBlocker(() => !saved.current && JSON.stringify(values) !== initial)
  return {
    markSaved: () => { saved.current = true },
    dialog: blocker.state === 'blocked' && (
      <Confirm title="Leave without saving?" body={`Your changes to this ${what} will be lost.`} danger
        cancel="Keep editing" action="Leave" onClose={() => blocker.reset()} onConfirm={() => blocker.proceed()} />
    ),
  }
}
