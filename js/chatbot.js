(()=>{
  const root=document.getElementById('aiChat');
  if(!root)return;
  const toggle=document.getElementById('aiChatToggle');
  const close=document.getElementById('aiChatClose');
  const panel=document.getElementById('aiChatPanel');
  const form=document.getElementById('aiChatForm');
  const input=document.getElementById('aiChatInput');
  const send=document.getElementById('aiChatSend');
  const messages=document.getElementById('aiChatMessages');
  const suggestions=document.getElementById('aiChatSuggestions');
  const history=[];
  function setOpen(open){root.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));panel.setAttribute('aria-hidden',String(!open));if(open)input.focus();}
  toggle.addEventListener('click',()=>setOpen(!root.classList.contains('is-open')));
  close.addEventListener('click',()=>setOpen(false));
  function addMessage(text,who,extra=''){const el=document.createElement('div');el.className=`ai-msg ai-msg-${who} ${extra}`;el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el;}
  async function ask(text){const clean=text.trim();if(!clean)return;addMessage(clean,'user');history.push({role:'user',content:clean});suggestions.hidden=true;input.value='';input.disabled=true;send.disabled=true;const typing=addMessage('Thinking…','bot','ai-chat-typing');
    try{const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:history.slice(-12)})});let data={};try{data=await res.json()}catch{}if(!res.ok)throw new Error(data.error||'The assistant could not respond. Please try again.');const answer=String(data.reply||'I could not create a reply. Please try again.');typing.remove();addMessage(answer,'bot');history.push({role:'assistant',content:answer});if(history.length>16)history.splice(0,history.length-16);
    }catch(err){typing.remove();addMessage(err.message||'Something went wrong. Please try again.','bot','ai-msg-error');history.pop();}
    finally{input.disabled=false;send.disabled=false;input.focus();}}
  form.addEventListener('submit',e=>{e.preventDefault();ask(input.value)});
  suggestions.addEventListener('click',e=>{const b=e.target.closest('button');if(b)ask(b.textContent)});
})();
