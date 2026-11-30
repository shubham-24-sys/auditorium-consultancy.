(() => {
  const root = document.getElementById('aiChat');
  if (!root) return;
  const toggle = document.getElementById('aiChatToggle');
  const close = document.getElementById('aiChatClose');
  const panel = document.getElementById('aiChatPanel');
  const form = document.getElementById('aiChatForm');
  const input = document.getElementById('aiChatInput');
  const send = document.getElementById('aiChatSend');
  const messages = document.getElementById('aiChatMessages');
  const suggestions = document.getElementById('aiChatSuggestions');
  const history = [];
  const API = (window.AUDIT_AI_API_URL || '/api/chat');

  /* ---------- tiny, safe Markdown renderer (escapes HTML first) ---------- */
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function fmt(t) {
    return t
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  }
  function inline(t) {
    const parts = t.split('`');
    if (parts.length % 2 === 0) return fmt(esc(t)); // unclosed backtick while streaming
    return parts.map((p, i) => i % 2 ? '<code>' + esc(p) + '</code>' : fmt(esc(p))).join('');
  }
  function md(src) {
    let html = '';
    src.split('```').forEach((part, idx) => {
      if (idx % 2 === 1) {
        const nl = part.indexOf('\n');
        html += '<pre><code>' + esc((nl > -1 ? part.slice(nl + 1) : part).replace(/\n$/, '')) + '</code></pre>';
        return;
      }
      let list = null, para = [];
      const closeList = () => { if (list) { html += '</' + list + '>'; list = null; } };
      const flush = () => { if (para.length) { html += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; } };
      for (const raw of part.split('\n')) {
        const line = raw.trimEnd();
        let m;
        if (!line.trim()) { flush(); closeList(); continue; }
        if ((m = line.match(/^#{1,6}\s+(.*)$/))) { flush(); closeList(); html += '<h4>' + inline(m[1]) + '</h4>'; continue; }
        if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) { flush(); if (list !== 'ul') { closeList(); html += '<ul>'; list = 'ul'; } html += '<li>' + inline(m[1]) + '</li>'; continue; }
        if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { flush(); if (list !== 'ol') { closeList(); html += '<ol>'; list = 'ol'; } html += '<li>' + inline(m[1]) + '</li>'; continue; }
        closeList(); para.push(line);
      }
      flush(); closeList();
    });
    return html;
  }

  /* ---------- UI ---------- */
  function setOpen(open) {
    root.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));
    if (open) input.focus();
  }
  toggle.addEventListener('click', () => setOpen(!root.classList.contains('is-open')));
  close.addEventListener('click', () => setOpen(false));

  function addMessage(text, who, extra = '') {
    const el = document.createElement('div');
    el.className = `ai-msg ai-msg-${who} ${extra}`;
    el.textContent = text;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
    return el;
  }
  function showBot(el, text) {
    el.classList.remove('ai-chat-typing');
    el.classList.add('ai-md');
    el.innerHTML = md(text);
    messages.scrollTop = messages.scrollHeight;
  }

  async function ask(text) {
    const clean = text.trim();
    if (!clean) return;
    addMessage(clean, 'user');
    history.push({ role: 'user', content: clean });
    suggestions.hidden = true; suggestions.style.display = 'none';
    input.value = ''; input.disabled = true; send.disabled = true;
    const bubble = addMessage('Thinking…', 'bot', 'ai-chat-typing');
    try {
      if (location.protocol === 'file:') throw new Error('AUDIT-AI cannot run from a local file. Please open the website from its live URL (not by double-clicking index.html).');
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-20), stream: true })
      });
      const ct = res.headers.get('content-type') || '';
      let answer = '';
      if (!res.ok || ct.includes('application/json')) {
        let data = {}; try { data = await res.json(); } catch { /* ignore */ }
        if (!res.ok) throw new Error(data.error || 'The assistant could not respond. Please try again.');
        answer = String(data.reply || '');
      } else if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += dec.decode(value, { stream: true });
          showBot(bubble, answer);
        }
      } else {
        answer = await res.text();
      }
      answer = answer.trim() || 'I could not create a reply. Please try again.';
      showBot(bubble, answer);
      history.push({ role: 'assistant', content: answer });
      if (history.length > 24) history.splice(0, history.length - 24);
    } catch (err) {
      bubble.remove();
      history.pop();
      addMessage(err instanceof TypeError
        ? 'Cannot reach the AUDIT-AI server. Please check your internet connection and try again, or contact us on +91 90150 60000.'
        : (err.message || 'Something went wrong. Please try again.'), 'bot', 'ai-msg-error');
    } finally {
      input.disabled = false; send.disabled = false; input.focus();
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  suggestions.addEventListener('click', e => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
})();
