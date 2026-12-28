import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Exercise, Input, Session, Settings, Workout } from '@prgm/shared'
import { useAccount } from './account'

export function useExercises() {
  const { api } = useAccount()
  return useQuery({ queryKey: ['exercises'], queryFn: () => api.listExercises() })
}
export function useWorkouts() {
  const { api } = useAccount()
  return useQuery({ queryKey: ['workouts'], queryFn: () => api.listWorkouts() })
}
export function useSessions() {
  const { api } = useAccount()
  return useQuery({ queryKey: ['sessions'], queryFn: () => api.listSessions() })
}
export function useSettings() {
  const { api } = useAccount()
  return useQuery({ queryKey: ['settings'], queryFn: () => api.getSettings() })
}
export function usePrevious(workoutId: string, exerciseIds: string[], before?: string) {
  const { api } = useAccount()
  return useQuery({
    queryKey: ['previous', workoutId, exerciseIds, before],
    queryFn: () => api.previousPerformance(workoutId, exerciseIds, before),
    placeholderData: (old) => old,
  })
}

function useSave<T, R>(save: (value: T) => Promise<R>, keys: string[]) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: save,
    // Saving must be attempted even when the browser thinks it is offline: the
    // server may be on the local network.
    networkMode: 'always',
    onSuccess: () => Promise.all(keys.map((key) => client.invalidateQueries({ queryKey: [key] }))),
  })
}
export function useSaveExercise() {
  const { api } = useAccount()
  return useSave((e: Input<Exercise>) => api.saveExercise(e), ['exercises'])
}
export function useSaveWorkout() {
  const { api } = useAccount()
  return useSave((w: Input<Workout>) => api.saveWorkout(w), ['workouts'])
}
export function useSaveSession() {
  const { api } = useAccount()
  return useSave((s: Input<Session>) => api.saveSession(s), ['sessions', 'previous'])
}
export function useDeleteSession() {
  const { api } = useAccount()
  return useSave((id: string) => api.deleteSession(id), ['sessions', 'previous'])
}
export function useSaveSettings() {
  const { api } = useAccount()
  return useSave((s: Input<Settings>) => api.saveSettings(s), ['settings'])
}
