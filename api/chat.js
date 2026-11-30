const SITE_CONTEXT = `You are the website assistant for Auditorium Consultancy, an India-focused auditorium planning, architecture and acoustic engineering consultancy.

Website information: The company describes itself as providing end-to-end auditorium planning, computer-simulated acoustic engineering, vendor-neutral BOQ drafting and stagecraft execution. The website states 20+ years of experience, 250+ landmark projects and work with 1,500+ educational institutions, government bodies and cultural venues across India. Offices are listed in New Delhi and Mumbai, with Bengaluru also listed in the footer.

Services shown: auditorium renovation; project restoration; customized BOQ support; sustainable approach; budget-friendly solutions; coordinated single-source multi-services; auditorium expertise; auditorium architecture; and auditorium consultancy. The site also describes acoustic modeling (RT60 and STI), AV, lighting, seating, stage mechanics, motorized rigging, sightlines, egress and turnkey modernization.

Industries shown: theatres and auditoriums, schools and universities, event venues, concert halls, government projects, community centres, corporate spaces, sports arenas and stadiums, and broadcast studios.

Selected projects shown: Punjab Agricultural University (PAU) Auditorium in Ludhiana; RSS Headquarters Auditorium in Delhi; CVSc Auditorium in Khanapara, Assam; Brahma Kumaris Diamond Hall Shantivan in Abu Road, Rajasthan; Rajkumari Amrit Kaur College of Nursing in Delhi; and Apeejay School Education in Jalandhar.

Contact details shown: +91 90150 60000, info@auditoriumconsultancy.com, and https://wa.me/919015060000. The site lists consultation enquiries, preliminary BOQ estimates and site inspections.

Rules: Be helpful, professional and concise. Answer questions about the consultancy and auditorium projects using the information above. Do not invent prices, exact timelines, guarantees, certifications beyond what the site states, project specifications, or availability. If a visitor asks for a quote, detailed technical assessment, site visit, or information not listed, explain that the team must confirm it and direct them to call +91 90150 60000, email info@auditoriumconsultancy.com, or use the website consultation form. If asked something unrelated, briefly say you specialize in auditorium planning and guide them back to the website's services. Never request passwords, payment-card details or sensitive personal information.`;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!process.env.OPENAI_API_KEY) return res.status(500).json({ error: 'The chatbot is not configured yet. Please contact the website team.' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const incoming = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const messages = incoming.filter(m => m && ['user','assistant'].includes(m.role) && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.trim().slice(0, 1200) }))
      .filter(m => m.content);
    if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Please enter a message first.' });
    const apiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-5.5',
        instructions: SITE_CONTEXT,
        input: messages.map(m => ({ role: m.role, content: m.content })),
        max_output_tokens: 500
      })
    });
    const data = await apiResponse.json();
    if (!apiResponse.ok) {
      console.error('OpenAI API response:', data);
      return res.status(502).json({ error: 'The AI service could not respond right now. Please try again shortly.' });
    }
    const reply = (data.output || []).flatMap(item => item.content || [])
      .filter(part => part.type === 'output_text')
      .map(part => part.text).join('\n').trim();
    return res.status(200).json({ reply: reply || 'Sorry, I could not generate a response. Please contact our team directly.' });
  } catch (error) {
    console.error('Chat API error:', error);
    return res.status(500).json({ error: 'Sorry, the assistant is temporarily unavailable. Please try again or contact +91 90150 60000.' });
  }
};
