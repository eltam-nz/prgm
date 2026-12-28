import type { Background } from '@prgm/shared'
import { storage } from '../api/storage'

const KEY = 'prgm:v1:background'

function show(background: string) {
  const root = document.documentElement
  root.dataset.background = background
  // Colours the phone's status bar to match.
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')?.setAttribute(
    'content', getComputedStyle(root).getPropertyValue('--mid').trim())
}

export function applyBackground(background: Background) {
  show(background)
  storage.set(KEY, background)
}

/** Shows the last background straight away, instead of flashing the default. */
export function restoreBackground() {
  const last = storage.get(KEY)
  if (last) show(last)
}
