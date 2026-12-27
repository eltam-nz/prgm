# prgm

A simple, self-hosted gym log. Pick a workout, enter weight and reps for each set, and see what you did last time right beside the inputs.

## Status

1. **Clickable UI with sample data** (this phase; under review)
2. Review and adjust the workflow
3. Backend: Fastify, SQLite, API and tests
4. Connect the UI to the API, with entries kept on the device if the connection drops
5. Docker image, `docker-compose.yml`, backup instructions
6. Optional extras: rest timer, supersets, timed exercises, CSV import, home-screen install

There is no server or Docker image yet. Data lives in the browser.

## Run it

```bash
npm install
npm run dev
```

Vite prints a network address you can open on a phone on the same Wi-Fi.

`npm test`, `npm run typecheck` and `npm run build` do what they say. `npm run build:preview` makes a single HTML file for reviewing the UI.

## Layout

- `shared/`: types and pure training logic (previous-set lookup, 1RM, units), to be reused by the server
- `web/src/api/api.ts`: the only interface the pages use for data; `mockBackend.ts` is the stand-in the real API will replace
- `web/src/train/`: the session in progress, saved on the device at every keystroke
- `web/src/pages/`: one file per page

## Accounts

The app has one account for now, but is built for several:

- Every record has a `userId`, and each account owns its own exercise library.
- An `Api` is always bound to one account and no method accepts a user id. The server must likewise take the account from the login, never from the request.
- `AccountProvider` is where sign-in plugs in. Switching account rebuilds everything below it, so cached data can't cross over.
- Browser storage is kept separately per account.
