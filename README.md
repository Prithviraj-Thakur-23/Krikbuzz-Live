# Krikbuzz Live

A responsive live cricket score and fan-engagement demo. It runs on Node.js 22+ using built-in HTTP, SQLite, and crypto APIs. An optional OpenAI-compatible chat-completions provider powers delivery commentary and chat moderation when all three AI variables are configured.

## Run locally

```sh
npm start
```

Open `http://localhost:3000`. Set `DB_PATH` to a persistent file when running outside the default project directory. See `.env.example` for safe variable names and placeholders.

## Checks

```sh
npm test
```

The automated suite covers health, fan/admin roles, predictions, chat limits and moderation, scoring, replay, migrations, and match completion.

## Features

- Synthetic demo match with first and second innings, ten-wicket caps, per-innings scorecards, and a completed state.
- Live/upcoming score summaries from SportScore, with attribution. These summaries are separate from the synthetic ball feed.
- Fan signup/login, run predictions, leaderboard, moderated chat, and questions grounded in stored match data.
- Role-gated admin panel for requesting a simulated delivery and restarting a completed demo match.
- Keyboard-friendly controls, visible focus, a skip link, labelled sign-in dialog, and live status feedback.
- Groq chat completions when configured; deterministic commentary and conservative word-list moderation remain available as fallbacks.

## API

- `GET /api/health`
- `POST /api/auth/signup` and `POST /api/auth/login`
- `GET /api/auth/me` (bearer token)
- `GET /api/matches`
- `GET /api/live-scores`
- `GET /api/matches/demo/balls?since=0`
- `POST /api/matches/demo/predictions` `{innings,over,bucket}` (bearer token)
- `GET /api/matches/demo/leaderboard`
- `POST /api/matches/demo/chat` `{text}` (bearer token)
- `GET /api/matches/demo/chat`
- `POST /api/matches/demo/ask` `{question}`
- `POST /api/matches/demo/simulate` (admin bearer token)

Signup always creates a fan. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as private Railway variables to create an admin on startup. Admin controls only appear after the server confirms the signed-in role. Do not put production credentials in the repository or in chat.

## Operations and limits

The demo has two synthetic innings. Each ends at ten wickets; the second innings ends the match and stops the simulator. An admin can start a fresh demo from the control panel; the previous delivery history is archived and the demo prediction leaderboard is cleared. Delivery sequence numbers continue increasing across restarts.

SportScore has no push feed and its free data does not guarantee ball-by-ball coverage for every match. The panel is a score summary, not a real delivery feed, and refreshes about once a minute.

The public Railway service uses SQLite with its persistent `/data` volume and one replica. Multiple replicas need a shared PostgreSQL database and cross-instance WebSocket fan-out. No shared database or pub/sub service is provisioned yet.

The deployed public service references `AI_CHAT_COMPLETIONS_URL`, `AI_API_KEY`, and `AI_MODEL` from the connected Railway service. The provider values remain private. Provider requests time out after six seconds and use documented local fallbacks when unavailable. A successful Groq request has not been confirmed by sending a test chat to production.

The current automated suite is not a full screen-reader audit. The live layout and selected keyboard interactions have been checked, but every fan/admin browser flow has not been exercised end to end.
