import { expect, it } from 'vitest'
import { mockBackend } from './mockBackend'
import { storage, userKey } from './storage'

it('keeps accounts apart', async () => {
  const a = mockBackend.forUser({ id: 'a', name: 'A' }, () => {})
  const b = mockBackend.forUser({ id: 'b', name: 'B' }, () => {})
  await a.saveWorkout({ id: 'mine', name: 'Mine', exercises: [], archived: false })
  await a.deleteSession((await a.listSessions())[0]!.id)

  expect((await a.listWorkouts()).find((w) => w.id === 'mine')?.userId).toBe('a')
  expect((await b.listWorkouts()).some((w) => w.id === 'mine')).toBe(false)
  expect((await b.listSessions()).length).toBe((await a.listSessions()).length + 1)
})

it('never dates sample sessions in the future', async () => {
  const api = mockBackend.forUser({ id: 'c', name: 'C' }, () => {})
  const [latest] = await api.listSessions()
  expect(Date.parse(latest!.finishedAt)).toBeLessThan(Date.now())
})

it('gives settings saved before backgrounds existed a default', async () => {
  const api = mockBackend.forUser({ id: 'd', name: 'D' }, () => {})
  await api.listSessions()
  const key = userKey('d', 'data')
  const data = JSON.parse(storage.get(key)!)
  data.settings = { userId: 'd', unit: 'lb', theme: 'dark' }
  storage.set(key, JSON.stringify(data))
  expect(await api.getSettings()).toMatchObject({ unit: 'lb', background: 'sand' })
})
