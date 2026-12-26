# AI usage log

The application supports Groq through the OpenAI-compatible chat-completions interface. The public Railway app references the private values `AI_CHAT_COMPLETIONS_URL`, `AI_API_KEY`, and `AI_MODEL` from the connected Railway service. No key is stored in source control.

Commentary uses only the current delivery and stored score. Chat moderation asks for a block/allow result. Calls have a six-second timeout and use local fallbacks when configuration is absent or the provider is unavailable. Ask the Match is rule-based and grounded in persisted score data.

The configured model is `openai/gpt-oss-120b`. Railway reports the variables on the public service and the deployment is online. A live provider response has not yet been confirmed through a production chat message. No test message was inserted into the production chat history.

AI assistance was used to author and review project source, tests, documentation, and UI copy.
