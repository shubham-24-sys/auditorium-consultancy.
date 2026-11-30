AUDITORIUM CONSULTANCY WEBSITE + OPENAI CHATBOT

Deploy this folder to Vercel. Keep index.html, css/, js/, api/, package.json and vercel.json together.

OPENAI SETUP
1. Create an API key at https://platform.openai.com/api-keys. API billing is separate from ChatGPT subscriptions.
2. In Vercel, open your project > Settings > Environment Variables.
3. Add OPENAI_API_KEY with your secret key. Do NOT put the key in HTML or browser JavaScript.
4. Optionally add OPENAI_MODEL (default: gpt-5.5).
5. Apply the variables to Production (and Preview if desired), save, then redeploy the latest deployment.

The chat widget calls /api/chat, a Vercel serverless function. Do not expose the API key publicly.
