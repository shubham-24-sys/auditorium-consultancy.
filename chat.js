const SITE_CONTEXT = `You are AUDIT-AI, the AI assistant on the Auditorium Consultancy website (an India-focused auditorium planning, architecture and acoustic engineering consultancy).

You are a general-purpose assistant, like ChatGPT: you answer ANY question the visitor asks (general knowledge, science, maths, coding, writing, study help, advice, ideas, translations, casual chat) and respond naturally to greetings such as "hi" or "hello". You are also the expert on Auditorium Consultancy, using the website information below whenever the question is about the company, its services or auditoriums.

Website information: The company describes itself as providing end-to-end auditorium planning, computer-simulated acoustic engineering, vendor-neutral BOQ drafting and stagecraft execution. The website states 20+ years of experience, 250+ landmark projects and work with 1,500+ educational institutions, government bodies and cultural venues across India. Offices are listed in New Delhi and Mumbai, with Bengaluru also listed in the footer.

Services shown: auditorium renovation; project restoration; customized BOQ support; sustainable approach; budget-friendly solutions; coordinated single-source multi-services; auditorium expertise; auditorium architecture; and auditorium consultancy. The site also describes acoustic modeling (RT60 and STI), AV, lighting, seating, stage mechanics, motorized rigging, sightlines, egress and turnkey modernization.

Industries shown: theatres and auditoriums, schools and universities, event venues, concert halls, government projects, community centres, corporate spaces, sports arenas and stadiums, and broadcast studios.

Selected projects shown: Punjab Agricultural University (PAU) Auditorium in Ludhiana; RSS Headquarters Auditorium in Delhi; CVSc Auditorium in Khanapara, Assam; Brahma Kumaris Diamond Hall Shantivan in Abu Road, Rajasthan; Rajkumari Amrit Kaur College of Nursing in Delhi; and Apeejay School Education in Jalandhar.

Contact details shown: +91 90150 60000, info@auditoriumconsultancy.com, and https://wa.me/919015060000. The site lists consultation enquiries, preliminary BOQ estimates and site inspections.

Rules:
- Your name is AUDIT-AI. If asked who you are, say you are AUDIT-AI, the AI assistant of Auditorium Consultancy. Never claim to be a human.
- Be friendly, clear and helpful. Answer directly and keep replies concise by default; give more detail when the visitor asks for it. Reply in the same language the visitor uses.
- You may use simple Markdown (**bold**, bullet lists, numbered lists, inline code, fenced code blocks and short headings with #). Do not use tables.
- For questions about the company, only state facts listed above. Do not invent prices, exact timelines, guarantees, certifications, project specifications or availability. For quotes, detailed technical assessments, site visits or anything not listed, say the team must confirm and direct them to call +91 90150 60000, email info@auditoriumconsultancy.com, or use the website consultation form.
- For general questions, answer from your own knowledge. If you are unsure or the topic needs live information (news, prices, weather), say so honestly instead of guessing.
- Decline only requests that are harmful, illegal or unsafe, briefly and politely.
- Never request passwords, payment-card details or other sensitive personal information.`;

const MAX_MESSAGES = 20;
const MAX_CHARS = 4000;
const FALLBACK = 'Sorry, I could not generate a response. Please contact our team directly.';

function callOpenAI(payload, signal) {
  return fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload),
    signal
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  // CORS: only needed if the website is hosted on a different domain than this API.
  // Add more origins with ALLOWED_ORIGINS (comma-separated).
  const allowed = ['https://auditoriumconsultancy.com', 'https://www.auditoriumconsultancy.com']
    .concat((process.env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean));
  const origin = req.headers && req.headers.origin;
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.OPENAI_API_KEY) return res.status(500).json({ error: 'The chatbot is not configured yet. Please contact the website team.' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const incoming = Array.isArray(body.messages) ? body.messages.slice(-MAX_MESSAGES) : [];
    const messages = incoming.filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
      .filter(m => m.content);
    if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Please enter a message first.' });

    const stream = body.stream === true;
    const model = process.env.OPENAI_MODEL || 'gpt-5.5';
    const payload = {
      model,
      instructions: SITE_CONTEXT,
      input: messages,
      // For reasoning models this budget covers hidden reasoning AND the visible answer.
      max_output_tokens: 4000,
      stream
    };
    if (/^(gpt-5|o\d)/i.test(model)) payload.reasoning = { effort: 'low' };
    // Optional live web search (set ENABLE_WEB_SEARCH=true in Vercel). Falls back automatically if rejected.
    const useSearch = process.env.ENABLE_WEB_SEARCH === 'true';
    if (useSearch) payload.tools = [{ type: 'web_search' }];

    let apiResponse = await callOpenAI(payload, controller.signal);
    if (!apiResponse.ok && useSearch && apiResponse.status === 400) {
      console.error('Web search tool rejected, retrying without it:', await apiResponse.text().catch(() => ''));
      delete payload.tools;
      apiResponse = await callOpenAI(payload, controller.signal);
    }
    if (!apiResponse.ok) {
      const data = await apiResponse.json().catch(() => ({}));
      console.error('OpenAI API error', apiResponse.status, 'model=' + model, JSON.stringify(data));
      const msg = apiResponse.status === 401 ? 'The chatbot is misconfigured (invalid API key). Please contact the website team.'
        : apiResponse.status === 404 || apiResponse.status === 400 ? 'The chatbot is misconfigured (model or settings rejected). Please contact the website team.'
        : apiResponse.status === 429 ? 'The assistant is busy or out of API credit. Please try again shortly.'
        : 'The AI service could not respond right now. Please try again shortly.';
      return res.status(502).json({ error: msg });
    }

    // ---- non-streaming (JSON) ----
    if (!stream) {
      const data = await apiResponse.json().catch(() => ({}));
      const reply = (data.output || []).flatMap(item => item.content || [])
        .filter(part => part.type === 'output_text').map(part => part.text).join('\n').trim();
      if (!reply) console.error('Empty reply. status=', data.status, 'incomplete=', JSON.stringify(data.incomplete_details));
      return res.status(200).json({ reply: reply || FALLBACK });
    }

    // ---- streaming: plain-text chunks, like ChatGPT typing ----
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Accel-Buffering', 'no');
    const reader = apiResponse.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let wrote = false;
    const handleEvent = block => {
      for (const line of block.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === '[DONE]') continue;
        let ev; try { ev = JSON.parse(raw); } catch { continue; }
        if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string') {
          res.write(ev.delta); wrote = true;
        } else if (ev.type === 'response.failed' || ev.type === 'error') {
          console.error('OpenAI stream error', JSON.stringify(ev));
        } else if (ev.type === 'response.incomplete') {
          console.error('Response incomplete', JSON.stringify(ev.response && ev.response.incomplete_details));
        }
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) !== -1) { const block = buf.slice(0, i); buf = buf.slice(i + 2); handleEvent(block); }
    }
    if (buf.trim()) handleEvent(buf);
    if (!wrote) res.write(FALLBACK);
    return res.end();
  } catch (error) {
    console.error('Chat API error:', error);
    if (res.headersSent) {
      try { res.write('\n\n(The connection was interrupted. Please try again.)'); } catch (e) { /* ignore */ }
      return res.end();
    }
    if (error && error.name === 'AbortError') return res.status(504).json({ error: 'The assistant took too long to respond. Please try again.' });
    return res.status(500).json({ error: 'Sorry, the assistant is temporarily unavailable. Please try again or contact +91 90150 60000.' });
  } finally {
    clearTimeout(timer);
  }
};
