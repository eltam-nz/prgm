import cookie from '@fastify/cookie'
import fastifyStatic from '@fastify/static'
import Database from 'better-sqlite3'
import Fastify from 'fastify'
import type { FastifyRequest, FastifyServerOptions } from 'fastify'
import { z } from 'zod'
import type { User } from '@prgm/shared'
import {
  exerciseSchema, idSchema, sessionSchema, settingsSchema, timeSchema, workoutSchema,
} from '@prgm/shared/schemas'
import { registerAuth } from './auth'
import type { Db } from './db'
import { createStore } from './store'
import type { Store } from './store'
import { ensureOwner } from './users'

declare module 'fastify' {
  interface FastifyRequest {
    user: User | null
    store: Store | null
  }
}

export interface AppOptions {
  db: Db
  password?: string | null
  trustProxy?: boolean
  /** The built web app to serve, if any. */
  webDir?: string | null
  logger?: FastifyServerOptions['logger']
}

export async function buildApp({ db, password = null, trustProxy = false, webDir = null, logger = false }: AppOptions) {
  // Trust one hop: the address the proxy itself added, which is the last one.
  // Anything before it was sent by the visitor, who could fake it to dodge the login limit.
  const app = Fastify({ logger, trustProxy: trustProxy ? (_address, hop) => hop === 0 : false })
  await app.register(cookie)

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (error instanceof z.ZodError) {
      const [issue] = error.issues
      return reply.code(400).send({ error: `${issue!.path.join('.') || 'request'}: ${issue!.message}` })
    }
    if (error instanceof Database.SqliteError) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return reply.code(409).send({ error: 'Something with that name already exists' })
      }
      if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        return reply.code(409).send({ error: 'This refers to a workout or exercise that doesn’t exist' })
      }
    }
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: error.message })
    }
    request.log.error(error)
    return reply.code(500).send({ error: 'Something went wrong on the server' })
  })
  app.addHook('onRequest', async (request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; frame-ancestors 'none'")
    if (request.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store')
  })

  if (webDir) {
    await app.register(fastifyStatic, {
      root: webDir,
      cacheControl: false,
      setHeaders(response, path) {
        // Vite names assets after their contents, so only the page itself can change.
        response.header('Cache-Control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
      },
    })
  }
  app.setNotFoundHandler((request, reply) => {
    // Pages like /progress exist only in the web app, so hand them its one page.
    if (webDir && request.method === 'GET' && !request.url.startsWith('/api/') && request.headers.accept?.includes('text/html')) {
      return reply.sendFile('index.html')
    }
    return reply.code(404).send({ error: 'Not found' })
  })

  app.get('/api/health', async () => {
    db.prepare('SELECT 1').get()
    return { ok: true }
  })

  const currentUser = registerAuth(app, db, ensureOwner(db), password)

  app.decorateRequest('user', null)
  app.decorateRequest('store', null)

  // Everything in here needs an account, so a new route can't forget to check.
  await app.register(async (api) => {
    api.addHook('onRequest', async (request, reply) => {
      const user = currentUser(request)
      if (!user) return reply.code(401).send({ error: 'Sign in first' })
      request.user = user
      request.store = createStore(db, user.id)
    })
    const store = (request: FastifyRequest) => request.store!
    const idOf = (request: FastifyRequest) => z.object({ id: idSchema }).parse(request.params).id
    /** The id in the address wins, so one record can't be saved over another. */
    const bodyWithId = (request: FastifyRequest) => ({ ...z.looseObject({}).parse(request.body), id: idOf(request) })

    api.get('/me', async (request) => ({ user: request.user, canSignOut: password !== null }))

    api.get('/exercises', async (request) => store(request).listExercises())
    api.put('/exercises/:id', async (request) =>
      store(request).saveExercise(exerciseSchema.parse(bodyWithId(request))))

    api.get('/workouts', async (request) => store(request).listWorkouts())
    api.put('/workouts/:id', async (request) =>
      store(request).saveWorkout(workoutSchema.parse(bodyWithId(request))))

    api.get('/sessions', async (request) => store(request).listSessions())
    api.put('/sessions/:id', async (request) =>
      store(request).saveSession(sessionSchema.parse(bodyWithId(request))))
    api.delete('/sessions/:id', async (request, reply) => {
      store(request).deleteSession(idOf(request))
      return reply.code(204).send()
    })

    const previousQuery = z.object({
      workoutId: idSchema,
      exerciseId: z.union([idSchema.transform((id) => [id]), z.array(idSchema).max(50)]).default([]),
      before: timeSchema.optional(),
    })
    api.get('/previous', async (request) => {
      const { workoutId, exerciseId, before } = previousQuery.parse(request.query)
      return store(request).previousPerformance(workoutId, exerciseId, before)
    })

    api.get('/settings', async (request) => store(request).getSettings())
    api.put('/settings', async (request) => store(request).saveSettings(settingsSchema.parse(request.body)))
  }, { prefix: '/api' })

  return app
}
