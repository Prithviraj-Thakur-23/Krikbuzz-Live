# Test log

Last run: 27 December 2026

- `node --check server.js` — passed.
- `node --check public/app.js` — passed.
- `npm test` — 8 passed, 0 failed.

Coverage includes health and authentication, fan/admin authorization, prediction validation and scoring, moderation and chat rate limits, WebSocket replay/fan-out, score migrations, completed-match behavior, and an admin restart that preserves increasing delivery sequence numbers.

Not covered by this run: a full screen-reader audit, every production browser flow, and a successful live Groq response.
