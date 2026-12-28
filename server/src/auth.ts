import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { User } from '@prgm/shared'
import type { Db } from './db'

const COOKIE = 'prgm_login'
const LOGIN_DAYS = 365
const MAX_FAILURES = 10
const FAILURE_WINDOW_MS = 15 * 60_000

const sha256 = (text: string) => createHash('sha256').update(text).digest()

/**
 * Works out which account a request belongs to. This is the only place that
 * decides it, so real accounts replace this file and nothing downstream.
 *
 * Today: with no password everyone is the owner, otherwise the owner is
 * whoever has logged in with it.
 */
export function registerAuth(app: FastifyInstance, db: Db, owner: User, password: string | null) {
  // Keyed with the password, so changing it signs every device out.
  const hashToken = (token: string) => createHmac('sha256', password ?? '').update(token).digest('hex')
  const failures = new Map<string, { count: number; until: number }>()

  function currentUser(request: FastifyRequest): User | null {
    if (password === null) return owner
    const token = request.cookies[COOKIE]
    if (!token) return null
    const user = db.prepare(`
      SELECT u.id, u.name FROM logins l JOIN users u ON u.id = l.user_id
      WHERE l.token_hash = ? AND l.expires_at > ?`).get(hashToken(token), new Date().toISOString())
    return (user as User | undefined) ?? null
  }

  app.post('/api/login', async (request, reply) => {
    const now = Date.now()
    for (const [ip, f] of failures) if (f.until <= now) failures.delete(ip)
    const failed = failures.get(request.ip)
    if (failed && failed.count >= MAX_FAILURES) {
      return reply.code(429).send({ error: 'Too many wrong passwords. Try again in 15 minutes.' })
    }
    const body = z.object({ password: z.string().max(1000) }).parse(request.body)
    if (password !== null) {
      if (!timingSafeEqual(sha256(body.password), sha256(password))) {
        failures.set(request.ip, { count: (failed?.count ?? 0) + 1, until: now + FAILURE_WINDOW_MS })
        return reply.code(401).send({ error: 'Wrong password' })
      }
      failures.delete(request.ip)
      const token = randomBytes(32).toString('base64url')
      const expires = new Date(now + LOGIN_DAYS * 86_400_000)
      db.prepare('DELETE FROM logins WHERE expires_at <= ?').run(new Date(now).toISOString())
      db.prepare('INSERT INTO logins (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .run(hashToken(token), owner.id, expires.toISOString())
      reply.setCookie(COOKIE, token, {
        path: '/', httpOnly: true, sameSite: 'strict', expires,
        // Home servers are often plain HTTP, where a Secure cookie would be dropped.
        secure: request.protocol === 'https',
      })
    }
    return { user: owner, canSignOut: password !== null }
  })

  app.post('/api/logout', async (request, reply) => {
    const token = request.cookies[COOKIE]
    if (token) db.prepare('DELETE FROM logins WHERE token_hash = ?').run(hashToken(token))
    return reply.clearCookie(COOKIE, { path: '/' }).code(204).send()
  })

  return currentUser
}
