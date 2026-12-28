import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Eltam, Person } from '../server/src/eltam'

export const PEOPLE: Record<string, Person> = {
  matt: { id: 'eltam-1', username: 'Matt', name: 'Matt' },
  robin: { id: 'eltam-2', username: 'robin', name: 'Robin' },
}
/** Takes the cookie's word for who someone is. The real check is tested against a running app. */
export const standInEltam: Pick<Eltam, 'handle'> = {
  async handle(req: IncomingMessage, res: ServerResponse) {
    if (req.url === '/api/health') return 'public'
    const person = PEOPLE[/person=(\w+)/.exec(req.headers.cookie ?? '')?.[1] ?? '']
    if (person) return person
    res.writeHead(401, { 'content-type': 'application/json' }).end('{"error":"Sign in first."}')
    return null
  },
}
