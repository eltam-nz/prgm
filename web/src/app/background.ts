import type { Background } from '@prgm/shared'
import { storage } from '../api/storage'

const KEY = 'prgm:v1:background'

export function applyBackground(background: Background) {
  document.documentElement.dataset.background = background
  storage.set(KEY, background)
}

/** Shows the last background straight away, instead of flashing the default. */
export function restoreBackground() {
  const last = storage.get(KEY)
  if (last) document.documentElement.dataset.background = last
}
