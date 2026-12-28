/**
 * Append only: never edit a step that has shipped.
 *
 * Every key starts with user_id, foreign keys included. Two accounts can hold
 * the same id without clashing, and a row can't point into another account.
 */
export const migrations: string[] = [
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE logins (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  ) STRICT;

  CREATE TABLE settings (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    unit TEXT NOT NULL,
    background TEXT NOT NULL
  ) STRICT;

  CREATE TABLE exercises (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    name TEXT NOT NULL COLLATE NOCASE,
    muscle_group TEXT NOT NULL,
    equipment TEXT NOT NULL,
    notes TEXT NOT NULL,
    archived INTEGER NOT NULL,
    PRIMARY KEY (user_id, id),
    UNIQUE (user_id, name)
  ) STRICT;

  CREATE TABLE workouts (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    archived INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, id)
  ) STRICT;

  CREATE TABLE workout_exercises (
    user_id TEXT NOT NULL,
    workout_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    sets INTEGER NOT NULL,
    rep_min INTEGER,
    rep_max INTEGER,
    PRIMARY KEY (user_id, workout_id, exercise_id),
    FOREIGN KEY (user_id, workout_id) REFERENCES workouts(user_id, id) ON DELETE CASCADE,
    FOREIGN KEY (user_id, exercise_id) REFERENCES exercises(user_id, id)
  ) STRICT;

  CREATE TABLE sessions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    workout_id TEXT NOT NULL,
    workout_name TEXT NOT NULL,
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id, workout_id) REFERENCES workouts(user_id, id)
  ) STRICT;
  CREATE INDEX sessions_by_time ON sessions (user_id, started_at);

  CREATE TABLE session_exercises (
    user_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    exercise_name TEXT NOT NULL,
    target_sets INTEGER NOT NULL,
    rep_min INTEGER,
    rep_max INTEGER,
    PRIMARY KEY (user_id, session_id, exercise_id),
    FOREIGN KEY (user_id, session_id) REFERENCES sessions(user_id, id) ON DELETE CASCADE,
    FOREIGN KEY (user_id, exercise_id) REFERENCES exercises(user_id, id)
  ) STRICT;
  CREATE INDEX session_exercises_by_exercise ON session_exercises (user_id, exercise_id);

  CREATE TABLE sets (
    user_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    weight_kg REAL NOT NULL,
    reps INTEGER NOT NULL,
    PRIMARY KEY (user_id, session_id, exercise_id, position),
    FOREIGN KEY (user_id, session_id, exercise_id)
      REFERENCES session_exercises(user_id, session_id, exercise_id) ON DELETE CASCADE
  ) STRICT;
  `,

  // Exercises can work several muscles: a JSON list replaces the single one.
  // Rep targets were dropped from the app at the same time. Their columns stay,
  // unused, so upgrading throws nothing away.
  `
  ALTER TABLE exercises ADD COLUMN muscle_groups TEXT NOT NULL DEFAULT '[]';
  UPDATE exercises SET muscle_groups = json_array(muscle_group);
  ALTER TABLE exercises DROP COLUMN muscle_group;
  `,

  // Eltam signs people in now. Accounts keep their own id, which their data and
  // browsers use, and gain a link to the person in Eltam. Old logins are useless.
  `
  ALTER TABLE users ADD COLUMN eltam_id TEXT;
  CREATE UNIQUE INDEX users_by_eltam_id ON users (eltam_id);
  DELETE FROM logins;
  `,
]
