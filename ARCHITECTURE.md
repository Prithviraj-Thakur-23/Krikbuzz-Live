# Architecture

```text
Browser (HTML/CSS/JS)
  | HTTP JSON + WebSocket /ws
Node.js server (one process)
  |-- built-in node:sqlite --> SQLite database (persistent Railway volume)
  `-- HTTPS JSON ----------> SportScore REST API (shared 60-second cache)
```

## Data model

`users` stores unique email, display name, role, salt and scrypt password hash. `balls` stores the immutable sequence, innings, over, ball, runs, wickets, extras, legal-delivery flag and timestamp; `(match_id, seq)` is the primary key. `predictions` has a uniqueness constraint on `(user_id, innings, over_no)`. `chat` stores validated messages and timestamps. `commentary` stores asynchronous deterministic summaries by ball sequence.

## Event and replay flow

One guarded interval starts when the server starts. It writes each simulated delivery to SQLite before broadcasting a `type: ball` event. A connecting socket synchronously reads rows with `seq > since` in ascending order before the event loop can run the next simulator tick, then joins the same broadcast set. This keeps the single-process replay-to-live handoff ordered. Reconnect uses the client's last sequence. This design requires one server replica; multi-instance fan-out needs shared sequencing and a pub/sub layer.

## SportScore feed

The server requests SportScore's public cricket matches endpoint and caches the normalized summary for 60 seconds so site visits do not multiply upstream requests. The browser polls the local `/api/live-scores` endpoint once per minute. Provider data is displayed in its own score panel with visible attribution; it is not merged into the demo simulator's ball history because the free feed does not guarantee ball-by-ball updates for every match.

## Scoring and predictions

Legal deliveries alone advance the innings over count. Wides are stored as illegal deliveries. Match totals are recomputed from persisted events. Predictions can target a future over, are rejected as soon as any delivery starts that over, and are unique per user/innings/over. At six legal balls, runs in that over determine the bucket and scores are awarded: 10 exact, 3 adjacent.

## Auth and AI boundaries

Passwords use Node scrypt with per-user random salts. JWT signatures use HMAC SHA-256 and an environment secret. Signup always assigns fan role; admin bootstrap only happens from environment variables. Commentary uses event fields and stored totals only and runs after the event broadcast. Ask the Match answers only score, wicket and over questions from SQLite-derived match state and explicitly declines unsupported questions. An optional OpenAI-compatible chat-completions service can provide commentary and chat moderation when configured through private environment variables; requests have a short timeout and fall back locally. The deployed demo has no AI key configured, so it uses deterministic commentary and a conservative word-list moderation fallback that returns HTTP 422 for matching terms.

## Trade-offs

The dependency-free Node/SQLite implementation is simple to run and demo. It is not designed for horizontally scaled deployment or production-grade moderation/AI. A mounted persistent volume and one Railway replica are needed to keep SQLite data. The SportScore score panel is real provider data; the interactive ball feed remains a synthetic demo and is not driven by the provider.


