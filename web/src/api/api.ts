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
  /** Resolves once the session is safe, on the server or waiting on this device. */
  saveSession(session: Input<Session>): Promise<Session>
  deleteSession(id: string): Promise<void>

  /** `before` limits the search to sessions started before that time. */
  previousPerformance(
    workoutId: string, exerciseIds: string[], before?: string,
  ): Promise<PreviousPerformance[]>

  getSettings(): Promise<Settings>
  saveSettings(settings: Input<Settings>): Promise<Settings>

  sync: Sync
}

export interface SyncStatus {
  /** False while the server can't be reached and the device's own copy is shown. */
  reachable: boolean
  /** Sessions saved on this device that will be sent when possible. */
  waiting: number
  /** Sessions the server refused. They stay on the device until fixed or deleted. */
  rejected: { id: string; workoutName: string; reason: string }[]
}

export interface Sync {
  status(): SyncStatus
  subscribe(listener: () => void): () => void
  /** Sends what is waiting, and checks whether the server is back. */
  retry(): Promise<void>
}

export interface SignedInUser {
  user: User
  /** False when the server has no password. */
  canSignOut: boolean
}

export interface Backend {
  /** Null means nobody is signed in. */
  currentUser(): Promise<SignedInUser | null>
  signIn(password: string): Promise<SignedInUser>
  signOut(user: User): Promise<void>
  /** `onSignedOut` is called if the server stops accepting the login. */
  forUser(user: User, onSignedOut: () => void): Api
}
