# Krikbuzz Live

A responsive live cricket score and fan-engagement demo. It runs on Node.js 22+ using built-in HTTP, SQLite, and crypto APIs. No third-party packages are required. An optional OpenAI-compatible AI endpoint can be configured with `AI_CHAT_COMPLETIONS_URL`, `AI_API_KEY`, and `AI_MODEL`.

## Run locally

```sh
npm start
```

Open `http://localhost:3000`. The server creates `krikbuzz.sqlite` in the project directory unless `DB_PATH` is set.

## Checks

```sh
npm test
```

## Features

- Synthetic demo match with a first and second innings, 10-wicket innings caps, per-innings scorecards, and a match-complete state.
- Live/upcoming score summaries from SportScore, with attribution. This panel is independent from the demo ball feed.
- Fan signup/login, run predictions, leaderboard, moderated chat, match-data questions, and WebSocket updates.
- AI commentary and chat moderation when an OpenAI-compatible endpoint is configured; deterministic commentary and word-list moderation otherwise.

## API

- `GET /api/health`
- `GET /api/matches`
- `GET /api/live-scores`
- `GET /api/matches/demo/balls?since=0`
- `POST /api/matches/demo/predictions` `{innings,over,bucket}` (bearer token)
- `GET /api/matches/demo/leaderboard`
- `POST /api/matches/demo/chat` `{text}` (bearer token)
- `GET /api/matches/demo/chat`
- `POST /api/matches/demo/ask` `{question}`
- `POST /api/matches/demo/simulate` (admin bearer token)

Signup never grants admin. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as private service variables before startup to create an admin account. The admin-only simulation endpoint requires an admin JWT.

## Operations and limits

SportScore has no push feed and its free data does not include ball-by-ball coverage for every match; the panel is a score summary and does not replace the simulated ball feed. The feed checks about once a minute and can show cached data when the provider is unavailable.

The demo has two synthetic innings. Each innings ends at ten wickets; after the second innings the match is marked complete and the simulator stops. A new match needs an explicit reset or match-creation flow; the app does not silently loop completed matches.

SQLite is appropriate for the current single Railway replica with its persistent `/data` volume. Running multiple replicas requires moving to a shared database and adding cross-replica WebSocket fan-out, for example through a managed PostgreSQL database and a pub/sub service.

Without all three AI variables (`AI_CHAT_COMPLETIONS_URL`, `AI_API_KEY`, and `AI_MODEL`), commentary and moderation use the documented local fallbacks. Use an account and key from an AI provider that supports the OpenAI chat-completions request format; store the key only in Railway Variables, never in the repository.

The existing automated suite checks API, authorization, prediction, moderation, scoring, and WebSocket behavior. It is not a complete screen-reader audit or a browser-driven check of every interface flow.

