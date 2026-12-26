# Krikbuzz Live

A responsive live cricket score and fan-engagement demo. It runs on Node.js 22+ using built-in HTTP, SQLite, and crypto APIs. No third-party packages are required. An optional OpenAI-compatible AI endpoint can be configured with `AI_CHAT_COMPLETIONS_URL`, `AI_API_KEY`, and `AI_MODEL`.

## Run locally

1. Install Node.js 22 or newer.
2. Copy `.env.example` to `.env` and set a long random `JWT_SECRET` (the app reads environment variables directly; load them in your shell or hosting service).
3. Run `npm start`, then open http://localhost:3000.
4. Create a fan account in the sign-in dialog. Passwords are stored as salted scrypt hashes.

`npm test` runs the API smoke and rule tests. The demo match starts simulating immediately, one delivery every 2.5 seconds. Local SQLite data is in `krikbuzz.sqlite`.

## Demo and accounts

Open the deployed URL and create a fan account in the sign-in dialog. Signup never grants admin. The deployed demo admin is `admin@krikbuzz.test`; its password is configured only in private Railway variables and shared directly with the project owner. For a new admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as private service variables before startup. The admin-only `POST /api/matches/demo/simulate` requires an admin JWT.

## API

- `GET /api/health`
- `POST /api/auth/signup` `{email,password,name}`
- `POST /api/auth/login` `{email,password}`
- `GET /api/matches`
- `GET /api/live-scores` (SportScore feed, cached for 60 seconds)
- `GET /api/matches/demo/balls?since=0`
- `POST /api/matches/demo/predictions` `{innings,over,bucket}` (bearer token)
- `GET /api/matches/demo/leaderboard`
- `POST /api/matches/demo/chat` `{text}` (bearer token)
- `GET /api/matches/demo/chat`
- `POST /api/matches/demo/ask` `{question}`
- `POST /api/matches/demo/simulate` (admin bearer token)
- WebSocket `/ws?matchId=demo&since=0`

## Deployment

Run `npm start`; Railway can detect Node.js from `package.json`. Set `JWT_SECRET`, optionally `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and attach a persistent volume mounted at the path used by `DB_PATH` to preserve SQLite across redeploys. The process listens on Railway's `PORT`. Health check path: `/api/health`.

## Feature status and limitations

Implemented: live demo simulator, persisted ordered ball events, replayable WebSocket updates, responsive score/feed UI, salted password hashing and JWTs, server-enforced fan/admin roles, over predictions and scoring, leaderboard, chat rate limits and moderation fallback, stored-data Ask the Match, optional AI-provider integration with timeout fallback, and asynchronous commentary. A separate real-score panel reads SportScore's public cricket match feed, caches it for 60 seconds, and includes the required visible attribution. The demo simulator remains separate and models wides, no-balls, byes, and leg-byes while capping wickets at ten.

Known limitations: SportScore has no push feed and its free data does not include ball-by-ball coverage for every match; the panel is a score summary and does not replace the simulated ball feed. SportScore documents roughly 10,000 requests per 24 hours per IP, 60-second edge caching, and no uptime guarantee. The demo simulator is a single innings and keeps emitting demo events after ten wickets. SQLite is single-instance storage and needs a persistent volume plus one replica. The deployed app has no AI provider key, so it uses deterministic commentary and a conservative word-list moderation fallback. Mobile assistive-technology audits are not included.

## Test log

Run `npm test`. Results are recorded after local verification during this project task.

Verified locally on 2026-12-27: `node --check server.js`, `node --check scoring.js`, `node --check sportscore.js`, `node --check public/app.js`, and `npm test` all passed. Node test runner: 7 tests passed, 0 failed. Coverage includes health, auth, role enforcement, prediction uniqueness and lock timing, prediction scoring, moderation/rate limits, grounded Q&A, multi-client WebSocket delivery and replay, demo-data migration, and SportScore feed normalization.






