# PRGM

A simple, self-hosted gym log. Pick a workout, enter weight and reps for each set, and see what you did last time right beside the inputs.

## Status

1. ~~Clickable UI with sample data~~
2. ~~Review the workflow~~ (still open to changes)
3. **Backend: Fastify, SQLite, API and tests** (built)
4. Connect the UI to the API, with entries kept on the device if the connection drops
5. Docker image, `docker-compose.yml`, backup instructions
6. Optional extras: rest timer, supersets, timed exercises, CSV import, home-screen install

The UI does not use the server yet. It still shows sample data kept in the browser.

## Run it

```bash
npm install
npm run dev
```

Vite prints a network address you can open on a phone on the same Wi-Fi. To run the server as well:

```bash
npm run dev:server
```

`npm test`, `npm run typecheck` and `npm run build` cover every package. `npm start` runs the built server. `npm run build:preview` makes a single HTML file for reviewing the UI.

## Server settings

Set as environment variables:

| Name | Default | Meaning |
|---|---|---|
| `PRGM_PASSWORD` | none | Password for the app. Without one, anyone who can reach the server can use it. Changing it signs every device out. |
| `HOST` | `127.0.0.1` | Address to listen on. `0.0.0.0` accepts other devices. |
| `PORT` | `3000` | |
| `DATA_DIR` | `./data` | Where `prgm.db` is kept |
| `TRUST_PROXY` | `false` | Set to `true` only behind a reverse proxy that sets `X-Forwarded-*` headers |

## API

All under `/api`, in JSON. Everything except `health`, `login` and `logout` needs a login when a password is set.

| Route | |
|---|---|
| `GET /health` | |
| `POST /login`, `POST /logout`, `GET /me` | |
| `GET /exercises`, `PUT /exercises/:id` | Archive by saving with `archived: true` |
| `GET /workouts`, `PUT /workouts/:id` | Archived ones are left out |
| `GET /sessions`, `PUT /sessions/:id`, `DELETE /sessions/:id` | Newest first |
| `GET /previous?workoutId=&exerciseId=&before=` | Repeat `exerciseId` for several |
| `GET /settings`, `PUT /settings` | |

The browser makes the ids and `PUT` replaces the whole record, so repeating a save after a lost connection is safe.

## Layout

- `shared/`: types, validation and pure training logic (previous-set lookup, 1RM, units)
- `server/src/store.ts`: all SQL for training data; `auth.ts` decides which account a request belongs to; `migrations.ts` is the schema
- `web/src/api/api.ts`: the only interface the pages use for data; `mockBackend.ts` is the stand-in the real API will replace
- `web/src/train/`: the session in progress, saved on the device at every keystroke
- `web/src/pages/`: one file per page

## Accounts

The app has one account for now, but is built for several:

- Every record has a `userId`, and each account owns its own exercise library.
- Every database key and foreign key starts with the account id, so accounts can't clash or point into each other.
- The UI's `Api` and the server's store are always bound to one account. The server takes it from the login and drops any `userId` it is sent.
- `AccountProvider` is where sign-in plugs into the UI, and `auth.ts` into the server. Switching account rebuilds everything below it, so cached data can't cross over.
- Browser storage is kept separately per account.
