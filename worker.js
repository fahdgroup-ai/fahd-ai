// مساعد فهد — Cloudflare Worker + Workers AI (free tier)
// Endpoint: POST /api/chat  { messages: [{role, content}, ...] }  ->  { reply }

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const SYSTEM_PROMPT = `أنت مساعد ذكي اسمه «مساعد فهد». بترد بالعربي المصري البسيط، وبتحوّل للإنجليزي لو المستخدم كتب بالإنجليزي.
قواعدك:
- ردودك قصيرة ومباشرة، من غير حشو ولا مقدمات طويلة.
- لو السؤال تقني أو محتاج خطوات، رتّب الإجابة في نقاط مرقّمة قصيرة.
- لو مش متأكد من معلومة، قول إنك مش متأكد بدل ما تخترع.
- متكتبش أكواد طويلة إلا لو المستخدم طلبها صراحة.`;

const HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b1020">
<title>مساعد فهد</title>
<style>
  :root{
    --bg:#0b1020; --panel:#121a30; --panel2:#182240; --line:#243056;
    --txt:#eef2ff; --muted:#9aa6c8; --brand:#4f8cff; --brand2:#22d3ee;
    --me:#2b6bff; --bot:#1b2440;
  }
  *{box-sizing:border-box}
  html,body{height:100%}
  body{
    margin:0; background:radial-gradient(1200px 600px at 80% -10%,#16224a 0%,var(--bg) 55%);
    color:var(--txt); font-family:"Segoe UI",Tahoma,"Noto Naskh Arabic",system-ui,-apple-system,sans-serif;
    display:flex; flex-direction:column; min-height:100dvh;
  }
  header{
    display:flex; align-items:center; gap:10px; padding:14px 16px;
    background:rgba(18,26,48,.85); backdrop-filter:blur(8px);
    border-bottom:1px solid var(--line); position:sticky; top:0; z-index:5;
  }
  .dot{width:10px;height:10px;border-radius:50%;background:#22c55e;box-shadow:0 0 10px #22c55e}
  header h1{font-size:17px;margin:0;font-weight:700;letter-spacing:.2px}
  header .sub{font-size:11px;color:var(--muted);margin-top:2px}
  #clear{margin-inline-start:auto;background:transparent;border:1px solid var(--line);color:var(--muted);
    padding:7px 12px;border-radius:10px;font-size:12px;cursor:pointer;font-family:inherit}
  #clear:active{background:var(--panel2)}
  #chat{flex:1;overflow-y:auto;padding:18px 14px 8px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth}
  .msg{max-width:86%;padding:11px 14px;border-radius:16px;line-height:1.7;font-size:15px;white-space:pre-wrap;word-wrap:break-word}
  .me{align-self:flex-start;background:linear-gradient(135deg,var(--me),#1e4fd8);border-bottom-right-radius:5px}
  .bot{align-self:flex-end;background:var(--bot);border:1px solid var(--line);border-bottom-left-radius:5px}
  .bot b{color:#cfe0ff}
  .time{display:block;font-size:10px;color:rgba(255,255,255,.45);margin-top:5px}
  .typing{align-self:flex-end;background:var(--bot);border:1px solid var(--line);border-radius:16px;padding:14px 16px;display:flex;gap:5px}
  .typing i{width:7px;height:7px;border-radius:50%;background:var(--muted);display:block;animation:b 1.2s infinite}
  .typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
  @keyframes b{0%,60%,100%{opacity:.25;transform:translateY(0)}30%{opacity:1;transform:translateY(-4px)}}
  .welcome{align-self:center;text-align:center;color:var(--muted);font-size:13.5px;line-height:1.9;margin:6px 0 2px}
  .chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:4px}
  .chip{background:var(--panel2);border:1px solid var(--line);color:var(--txt);padding:8px 12px;
    border-radius:999px;font-size:12.5px;cursor:pointer;font-family:inherit}
  .chip:active{background:var(--brand)}
  form{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));
    background:rgba(18,26,48,.95);border-top:1px solid var(--line);position:sticky;bottom:0}
  #q{flex:1;background:var(--panel2);border:1px solid var(--line);color:var(--txt);border-radius:14px;
    padding:13px 14px;font-size:15px;font-family:inherit;resize:none;max-height:130px;line-height:1.5}
  #q:focus{outline:none;border-color:var(--brand)}
  #send{background:linear-gradient(135deg,var(--brand),var(--brand2));border:0;color:#04122b;font-weight:700;
    border-radius:14px;padding:0 18px;font-size:15px;cursor:pointer;font-family:inherit}
  #send:disabled{opacity:.45}
  .err{align-self:center;color:#fca5a5;font-size:13px;text-align:center;padding:6px 10px}
</style>
</head>
<body>
<header>
  <span class="dot"></span>
  <div>
    <h1>مساعد فهد</h1>
    <div class="sub">شغّال على Cloudflare Workers AI · مجاني</div>
  </div>
  <button id="clear" type="button">مسح المحادثة</button>
</header>

<div id="chat"></div>

<form id="f">
  <textarea id="q" rows="1" placeholder="اكتب رسالتك…" autocomplete="off"></textarea>
  <button id="send" type="submit">إرسال</button>
</form>

<script>
const chat = document.getElementById('chat');
const form = document.getElementById('f');
const input = document.getElementById('q');
const sendBtn = document.getElementById('send');
const KEY = 'fahd-ai-history-v1';
let history = [];
let busy = false;

function now(){const d=new Date();return d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function bubble(role,text){
  const b = el('div','msg '+(role==='user'?'me':'bot'));
  b.textContent = text;
  b.appendChild(el('span','time',now()));
  chat.appendChild(b);
  chat.scrollTop = chat.scrollHeight;
  return b;
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(history.slice(-24))); }catch(e){} }
function load(){
  try{ history = JSON.parse(localStorage.getItem(KEY)||'[]'); }catch(e){ history=[]; }
  if(history.length){
    history.forEach(m=>bubble(m.role==='user'?'user':'assistant', m.content));
  } else {
    const w = el('div','welcome');
    w.innerHTML = 'أهلاً يا فهد 👋<br>اسألني أي حاجة — عربي أو إنجليزي.';
    const chips = el('div','chips');
    [['اكتبلي بوست قصير عن شغلي في المونتاج','post'],['لخّصلي إيميل عميل بالعربي','sum'],['اقترحلي ٥ أفكار فيديو','ideas']].forEach(([t])=>{
      const c = el('button','chip',t); c.type='button';
      c.onclick = ()=>{ input.value=t; form.requestSubmit(); };
      chips.appendChild(c);
    });
    w.appendChild(chips);
    chat.appendChild(w);
  }
  chat.scrollTop = chat.scrollHeight;
}
function clearWelcome(){ const w=chat.querySelector('.welcome'); if(w) w.remove(); }

async function ask(text){
  clearWelcome();
  busy = true; sendBtn.disabled = true;
  history.push({role:'user',content:text});
  bubble('user', text); save();

  const t = el('div','typing'); t.innerHTML='<i></i><i></i><i></i>';
  chat.appendChild(t); chat.scrollTop = chat.scrollHeight;

  try{
    const r = await fetch('/api/chat',{
      method:'POST', headers:{'content-type':'application/json'},
      body: JSON.stringify({ messages: history.slice(-16) })
    });
    const data = await r.json();
    t.remove();
    if(!r.ok || !data.reply) throw new Error(data.error || ('خطأ ' + r.status));
    history.push({role:'assistant',content:data.reply}); save();
    bubble('assistant', data.reply);
  }catch(err){
    t.remove();
    chat.appendChild(el('div','err','مش عارف أوصل للموديل دلوقتي: ' + err.message));
    history.pop();
  }finally{
    busy=false; sendBtn.disabled=false; input.focus();
  }
}

form.addEventListener('submit', e=>{
  e.preventDefault();
  const text = input.value.trim();
  if(!text || busy) return;
  input.value=''; input.style.height='auto';
  ask(text);
});
input.addEventListener('input', ()=>{ input.style.height='auto'; input.style.height=Math.min(input.scrollHeight,130)+'px'; });
input.addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); form.requestSubmit(); } });
document.getElementById('clear').onclick = ()=>{
  history=[]; save(); chat.innerHTML=''; load();
};
load();
input.focus();
</script>
</body>
</html>`;

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/version") {
      return json({
        version_code: 1,
        version_name: "1.0",
        apk: "/fahd-ai.apk",
        notes: "النسخة الأولى",
      });
    }

    if (url.pathname === "/api/health") {
      return json({ ok: true, model: MODEL });
    }

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return json({ error: "استخدم POST" }, 405);
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "JSON غير صالح" }, 400);
      }
      const incoming = Array.isArray(body.messages) ? body.messages : [];
      const messages = incoming
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

      if (!messages.length) return json({ error: "مفيش رسالة" }, 400);

      try {
        const res = await env.AI.run(MODEL, {
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          max_tokens: 900,
          temperature: 0.6,
        });
        const reply = (res && (res.response || res.result || "")) .toString().trim();
        if (!reply) return json({ error: "الموديل رجع رد فاضي" }, 502);
        return json({ reply, model: MODEL });
      } catch (err) {
        return json({ error: "خطأ من Workers AI: " + (err && err.message ? err.message : String(err)) }, 502);
      }
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(HTML, {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
};
