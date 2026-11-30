AUDITORIUM CONSULTANCY WEBSITE + OPENAI CHATBOT

Deploy this folder to Vercel. Keep index.html, css/, js/, api/, package.json and vercel.json together
at the project ROOT (api/ must be next to index.html, not inside another folder).

OPENAI SETUP
1. Create an API key at https://platform.openai.com/api-keys (API billing is separate from ChatGPT).
2. In Vercel: Project > Settings > Environment Variables.
3. Add OPENAI_API_KEY = your secret key. Never put the key in HTML or browser JavaScript.
4. Optional: OPENAI_MODEL (default gpt-5.5). If your account can't use it, set e.g. gpt-4o-mini.
5. Apply to Production (and Preview), save, then REDEPLOY (variables only apply to new deployments).

TROUBLESHOOTING
- Chat says "could not generate a response": fixed in v1.1.1 (token budget was too small for GPT-5 reasoning).
- Chat says "service not found": api/chat.js is not deployed at the project root.
- Other errors: Vercel > Logs > Functions shows the full OpenAI error.

CHANGES IN v1.1.1
- api/chat.js: max_output_tokens 500 -> 2500, reasoning effort "low" for GPT-5/o-series,
  clearer error messages + logging, 40s timeout.
- js/chatbot.js: suggestion chips now hide reliably after first message.

v1.1.2
- Chatbot renamed AUDIT-AI and made general-purpose (answers any question, greetings included) while still knowing the company details.

v1.1.3
- "Failed to fetch" fix: chatbot shows a clear message; works only from the live URL (not file://).
- If the website is hosted on a different domain than the Vercel API, set window.AUDIT_AI_API_URL in index.html
  to "https://YOUR-PROJECT.vercel.app/api/chat". CORS allows auditoriumconsultancy.com by default;
  add more origins with the ALLOWED_ORIGINS environment variable.

v1.2.0 (ChatGPT-style)
- Answers stream in word-by-word and render Markdown (bold, lists, code blocks, links).
- Longer questions (4000 chars) and conversation memory (last 20 messages).
- Optional live web search: add ENABLE_WEB_SEARCH=true in Vercel env vars (auto-falls back if your model/account rejects it).
- Wider chat window.
