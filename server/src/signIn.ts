import { createEltam } from './eltam'

/** The only addresses that open without signing in. */
const PUBLIC = new Set([
  '/api/health', '/favicon.svg', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/manifest.webmanifest',
])

/** Throws if either setting is missing, so the app can't start without a login. */
export const createSignIn = (env: NodeJS.ProcessEnv) => createEltam({
  url: env.ELTAM_URL,
  key: env.ELTAM_APP_KEY,
  appName: 'PRGM',
  background: 'sand',
  icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h2m16 0h2M8 12h8M6 6v12M18 6v12M4 9v6M20 9v6"/></svg>',
  isPublic: (path) => PUBLIC.has(path),
})
