# PRGM

A simple, self-hosted gym log. Pick a workout, enter weight and reps for each set, and see what you did last time right beside the inputs.

## Status

1. ~~Clickable UI with sample data~~
2. ~~Review the workflow~~ (still open to changes)
3. ~~Backend: Fastify, SQLite, API and tests~~
4. ~~Connect the UI to the API, with entries kept on the device if the connection drops~~
5. ~~Docker image, `docker-compose.yml`, backup instructions~~
6. Optional extras: rest timer, supersets, timed exercises, CSV import, home-screen install

## Run it with Docker

In a copy of this repository:

```bash
cp .env.example .env
```

People sign in with [Eltam](#signing-in), so add PRGM there first: **Apps > Add app**. Put the two settings it gives you in `.env`, then:

```bash
docker compose up -d --build
```

The app joins an existing Docker network called `proxy`, shared with cloudflared and Eltam, and opens no ports of its own. In the Cloudflare dashboard, add a public hostname to the tunnel with the service `http://prgm:3000`. If the network doesn't exist yet, run `docker network create proxy` and attach cloudflared to it.

It only works at its HTTPS address. Don't publish a port: browsers refuse the sign-in cookie over plain HTTP, so opening it by local IP address can't work.

It restarts with Docker, runs without root, and keeps its data in the `prgm_data` volume. To update, get the new code and run the same `docker compose up -d --build`. The database is upgraded on start, so back up first.

## Signing in

Eltam holds everyone's username and PIN. PRGM asks it who someone is and keeps no passwords. Only the health check, the icons and the web app manifest open without signing in.

Anyone Eltam gives access to PRGM gets their own empty account the first time they sign in. To give someone the data from before Eltam instead, set `ELTAM_LINK` to `their-eltam-username:owner` **before they first sign in**. It is used once, and after that the account follows their Eltam id even if they change username.

If the wrong link was set and an empty account appeared, stop the app, restore the backup from before the change, correct `ELTAM_LINK` and start it again. Keep the value somewhere: a backup from before Eltam needs it again.

If Eltam is down, people who were using PRGM in the last 15 minutes can carry on, and an open page keeps saving to the device. Nobody new can sign in.

## Back up and restore

Back up while it runs, then copy the backups somewhere else:

```bash
docker compose exec prgm node server/dist/backup.js
```

```bash
docker compose cp prgm:/data/backups ./prgm-backups
```

Backups inside the volume are lost if the volume is, and old ones are never deleted for you. `docker compose down -v` deletes the volume and everything in it.

To restore, stop the app, restore, and start it again. What was there before is backed up first:

```bash
docker compose stop
```

```bash
docker compose run --rm prgm node server/dist/restore.js /data/backups/FILE.db
```

```bash
docker compose up -d
```

To bring in a backup from another computer, first run `docker compose cp FILE.db prgm:/data/backups/`.

## Run it without Docker

Needs Node 22 or newer.

```bash
npm install
npm run build
ELTAM_URL=... ELTAM_APP_KEY=... npm start
```

Open it at `http://localhost:3000`; any other address needs HTTPS in front. Data goes in `server/data/prgm.db`. `npm run backup -w server` backs it up.

For development, run `npm run dev:server` and `npm run dev` in two terminals, the first with the same two settings, and open the address Vite shows as `localhost`. `npm run demo` shows the UI with sample data and no server.

`npm test`, `npm run typecheck` and `npm run build` cover every package. `npm run build:preview` makes a single HTML file for reviewing the UI.

## Server settings

Set as environment variables. Docker sets `HOST` and `DATA_DIR` for you, and takes the `ELTAM_` ones from `.env` or Portainer:

| Name | Default | Meaning |
|---|---|---|
| `ELTAM_URL` | required | Where Eltam answers apps, from its Connect page |
| `ELTAM_APP_KEY` | required | This app's key, from the same page. Keep it out of the repository |
| `ELTAM_LINK` | none | Who gets an existing account, as `eltam-username:account` |
| `HOST` | `127.0.0.1` | Address to listen on |
| `PORT` | `3000` | |
| `DATA_DIR` | `./data` | Where `prgm.db` is kept |
| `WEB_DIR` | `web/dist` | The built web app to serve |

## API

All under `/api`, in JSON. Everything except `health` needs a login. Changes are only accepted from the app's own pages.

| Route | |
|---|---|
| `GET /health` | |
| `GET /me` | Signing in and out is under `/eltam/`, outside `/api` |
| `GET /exercises`, `PUT /exercises/:id` | Archive by saving with `archived: true` |
| `GET /workouts`, `PUT /workouts/:id` | Archived ones are left out |
| `GET /sessions`, `PUT /sessions/:id`, `DELETE /sessions/:id` | Newest first |
| `GET /previous?workoutId=&exerciseId=&before=` | Repeat `exerciseId` for several |
| `GET /settings`, `PUT /settings` | |

The browser makes the ids and `PUT` replaces the whole record, so repeating a save after a lost connection is safe.

## When the connection drops

- The session in progress is saved on the device at every keystroke.
- A finished session is written to a queue on the device before it is sent, and leaves the queue only once the server confirms it. The app retries every 15 seconds while open.
- Meanwhile the app shows its last copy of your data, with up to 60 recent sessions. Changes to workouts, exercises and settings need the server.
- The page itself still has to load from the server, so an app that isn't already open can't be opened offline. That needs home-screen install (step 6) and HTTPS.

## Layout

- `shared/`: types, validation and pure training logic (previous-set lookup, 1RM, units)
- `server/src/store.ts`: all SQL for training data; `eltam.ts` checks who a request is from, before anything else runs, and is copied from the eltam-login skill; `users.ts` finds their account; `migrations.ts` is the schema
- `web/src/api/api.ts`: the only interface the pages use for data. `httpBackend.ts` talks to the server and handles being offline; `mockBackend.ts` is the sample data for the demo
- `tests/`: the browser's client run against the real server over an unreliable network
- `web/src/train/`: the session in progress, saved on the device at every keystroke
- `web/src/pages/`: one file per page

## Accounts

- Every record has a `userId`, and each account owns its own exercise library.
- Every database key and foreign key starts with the account id, so accounts can't clash or point into each other.
- The UI's `Api` and the server's store are always bound to one account. The server takes it from the login and drops any `userId` it is sent.
- `users.eltam_id` links an account to a person in Eltam. The account's own id never changes, because data and browser storage use it.
- In the UI, `AccountProvider` rebuilds everything below it for each account, so cached data can't cross over.
- Browser storage is kept separately per account.
