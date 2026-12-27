# Architecture

```text
Browser (semantic HTML/CSS/JS)
  | HTTP JSON + WebSocket /ws
Node.js server (one process)
  |-- node:sqlite --> SQLite on the persistent Railway /data volume
  |-- HTTPS JSON --> SportScore (60-second shared cache)
  `-- HTTPS JSON --> optional OpenAI-compatible chat completions (Groq is configured privately)
```

## Data model

`users` stores unique email, display name, role, salt and scrypt password hash. Signup always assigns `fan`; the admin panel and simulator endpoint use the signed server role. `balls` stores sequence, innings, over, ball, runs, wickets, extras, legal-delivery flag and timestamp. `predictions` enforces one entry per user/innings/over. `chat` stores validated messages and timestamps. `commentary` stores generated commentary by sequence.

## Event and replay flow

One guarded interval starts when the server starts. It inserts each simulated delivery before broadcasting it. A connecting socket reads persisted rows with `seq > since` in ascending order before joining the in-process broadcast set, preserving the replay-to-live order in the single-instance deployment. The frontend reconnects from its last sequence. A two-innings match stops after the second ten-wicket innings. An admin can archive a completed match and start a fresh demo; the sequence counter remains monotonic and the demo prediction rows are cleared.

## SportScore feed

The server fetches SportScore's cricket match summaries and caches the normalized response for 60 seconds. The browser polls the local endpoint once a minute. Provider data has visible attribution and stays separate from the synthetic delivery history because the free feed does not guarantee ball-by-ball coverage.

## AI boundaries

Groq is called through its OpenAI-compatible chat-completions API using private Railway variables. Commentary receives only the delivery and stored score; chat moderation requests a block/allow verdict. Requests have a six-second timeout. If variables are missing or the provider fails, deterministic commentary and a conservative abusive-term fallback apply. Ask the Match remains rule-based over stored data and declines unsupported questions. No API key is in source control. The production app has the provider configured, but a live AI response has not been confirmed with a production chat write.

## Scaling path

The current database adapter is SQLite-specific. Adding replicas requires a PostgreSQL-backed persistence layer for users, deliveries, predictions, chat, and commentary. WebSocket broadcasts also need a shared Redis pub/sub channel, and simulator ownership must be coordinated so multiple replicas do not each produce deliveries. Railway currently has no PostgreSQL or Redis service attached. Provisioning and the persistence-layer migration are pending a cost/plan decision; simply increasing replicas would be unsafe.

## Accessibility and coverage

The UI includes a skip link, visible keyboard focus, labelled controls/dialog, `aria-pressed` prediction choices, and polite live status messages. Automated tests cover API authorization and fan/admin roles, scoring, replay, moderation, migrations and match completion. A full screen-reader audit and complete browser test of all user journeys are still pending.
