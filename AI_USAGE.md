# AI usage log

The application supports an optional OpenAI-compatible chat completions provider, configured through private environment variables. If configured, commentary uses only the stored delivery and score, and chat moderation asks the provider for an abuse verdict. Both have a short timeout. They fall back when the provider is absent or unavailable.

The deployed demo currently has no provider key configured. Ball commentary therefore uses a deterministic template from the stored event and score. Chat uses a local abusive-term fallback and returns HTTP 422 for matching terms. Ask the Match is rule-based over stored match state and explicitly declines unknown data. No external AI API key is stored in source control.

AI assistance was used to author and review project source, tests, documentation, and UI copy.
