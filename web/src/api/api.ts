import type {
  Exercise, Input, PreviousPerformance, Session, Settings, User, Workout,
} from '@prgm/shared'

/**
 * Everything the pages need from a backend.
 *
 * An `Api` is always bound to one account. No method takes a user id, so a page
 * cannot ask for someone else's data, and adding sign-in only changes how the
 * account is found (`Backend.currentUser`), not the pages.
 */
export interface Api {
  listExercises(): Promise<Exercise[]>
  saveExercise(exercise: Input<Exercise>): Promise<Exercise>

  listWorkouts(): Promise<Workout[]>
  saveWorkout(workout: Input<Workout>): Promise<Workout>

  /** Newest first. */
  listSessions(): Promise<Session[]>
  saveSession(session: Input<Session>): Promise<Session>
  deleteSession(id: string): Promise<void>

  /** `before` limits the search to sessions started before that time. */
  previousPerformance(
    workoutId: string, exerciseIds: string[], before?: string,
  ): Promise<PreviousPerformance[]>

  getSettings(): Promise<Settings>
  saveSettings(settings: Input<Settings>): Promise<Settings>
}

export interface Backend {
  /** Null means nobody is signed in. */
  currentUser(): Promise<User | null>
  forUser(user: User): Api
}
