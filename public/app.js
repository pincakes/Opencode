/* Exam Reviewer — app logic. Study data lives in data.js (unchanged from the original). */

/* ---------------------------------------------------------------- helpers */

const $ = (s) => document.querySelector(s);
const sh = (a) => [...a].sort(() => Math.random() - 0.5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function escHTML(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* Turn Gemini's Markdown/LaTeX into plain, phone-readable text. */
function cleanAI(raw) {
  let s = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');

  // LaTeX chemistry/text commands
  s = s.replace(/\\ce\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\(?:text|mathrm|textrm|mathbf|operatorname|mbox)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1/$2)');

  // Common math symbols
  const symbols = [
    ['\\longrightarrow', '→'], ['\\rightarrow', '→'], ['\\to', '→'],
    ['\\times', '×'], ['\\cdot', '·'], ['\\pm', '±'], ['\\approx', '≈'],
    ['\\degree', '°'], ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'], ['\\Delta', 'Δ'],
    ['\\qquad', '  '], ['\\quad', '  '], ['\\,', ' '], ['\\;', ' '], ['\\!', ''],
    ['\\%', '%'], ['\\&', '&'], ['\\_', '_'], ['\\left', ''], ['\\right', ''],
  ];
  for (const [from, to] of symbols) s = s.split(from).join(to);

  // Superscript/subscript braces: keep the value, drop the braces
  s = s.replace(/\^\{([^{}]*)\}/g, '$1').replace(/_\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\(?:begin|end)\{[^{}]*\}/g, '');
  s = s.replace(/\\[A-Za-z]+/g, '');
  s = s.replace(/\$\$/g, '').replace(/\$/g, '');

  // Headings and bullets first, so a bullet * is not mistaken for an italic marker
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '');
  s = s.replace(/^\s*[-*+]\s+/gm, '• ');

  // Markdown emphasis and code
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
  s = s.replace(/\*([^*\n]+)\*/g, '$1').replace(/_([^_\n]+)_/g, '$1');
  s = s.replace(/`([^`\n]+)`/g, '$1');

  return s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

function loadJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
  catch (e) { return fallback; }
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}
async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}

/* ------------------------------------------------------- persisted state */

let P = loadJSON('rv1', { k: {}, m: {} });
if (!P || typeof P !== 'object') P = { k: {}, m: {} };
if (!P.k || typeof P.k !== 'object') P.k = {};
if (!P.m || typeof P.m !== 'object') P.m = {};
const saveProgress = () => { try { localStorage.setItem('rv1', JSON.stringify(P)); } catch (e) {} };

let st = { sub: 'all', mode: 'cards', deck: [], n: 0, fl: 0, only: 0, qz: null };
const pl = () => all.filter((x) => st.sub == 'all' || x.s == st.sub);
function deck() { st.deck = sh(pl().filter((x) => !st.only || P.m[x.id])); st.n = 0; st.fl = 0; }

function mcq(x) {
  if (x.m) return { o: x.m.o, i: x.m.i, e: x.m.e };
  if (x.a.length > 90) return null;
  const d = sh(all.filter((y) => y.s == x.s && !y.m && y.id != x.id && y.a.length <= 90 && y.a != x.a)).slice(0, 3);
  if (d.length < 3) return null;
  const o = sh([x.a, ...d.map((y) => y.a)]);
  return { o, i: o.indexOf(x.a), e: '' };
}

const loadSaved = () => { const a = loadJSON('rv_ai_saved', []); return Array.isArray(a) ? a : []; };
function saveExplanation(question, answer, source) {
  if (!answer || !String(answer).trim()) { toast('Nothing to save yet.'); return; }
  const items = loadSaved();
  items.push({ question: String(question || 'AI explanation').slice(0, 500), answer: String(answer), date: Date.now(), source: source || 'AI Tutor' });
  try { localStorage.setItem('rv_ai_saved', JSON.stringify(items.slice(-100))); } catch (e) {}
  toast('Saved on this device for offline reading.');
}

function loadMaterials() {
  const m = loadJSON('rv_materials', { texts: [], pdfs: [] });
  return { texts: Array.isArray(m?.texts) ? m.texts : [], pdfs: Array.isArray(m?.pdfs) ? m.pdfs : [] };
}
const saveMaterials = (m) => { try { localStorage.setItem('rv_materials', JSON.stringify(m)); } catch (e) {} };
function materialsPayload() {
  const m = loadMaterials();
  const out = [];
  for (const t of m.texts) out.push({ type: 'text', name: String(t.name || 'Study notes').slice(0, 120), text: String(t.text || '').slice(0, 30000) });
  for (const p of m.pdfs) out.push({ type: 'document', name: String(p.name || 'PDF').slice(0, 120), uri: String(p.uri || ''), mimeType: 'application/pdf' });
  return out;
}

let chat = loadJSON('rv_chat', []);
if (!Array.isArray(chat)) chat = [];
let chatId = loadJSON('rv_chat_id', '');
if (typeof chatId !== 'string') chatId = '';
const persistChat = () => {
  try { localStorage.setItem('rv_chat', JSON.stringify(chat.slice(-200))); localStorage.setItem('rv_chat_id', chatId); }
  catch (e) {}
};

/* ------------------------------------------------------------ theme */

function applyTheme() {
  const t = localStorage.getItem('rv_theme') || 'auto';
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
  updateThemeBtn();
}
function updateThemeBtn() {
  const b = $('#themeBtn'); if (!b) return;
  const cur = document.documentElement.getAttribute('data-theme') ||
    (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  b.textContent = cur === 'dark' ? '☀' : '☾';
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') ||
    (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const next = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('rv_theme', next); applyTheme();
}

/* ------------------------------------------------------- connectivity */

let online = navigator.onLine !== false;
let configured = false;
function setOnline(value, conf) {
  online = !!value;
  if (typeof conf === 'boolean') configured = conf;
  updateNet();
}
function updateNet() {
  const el = $('#netbar'); if (!el) return;
  if (!online) el.innerHTML = '<span class="dot off"></span><span>Offline — cards, quizzes and saved explanations still work.</span>';
  else if (!configured) el.innerHTML = '<span class="dot warn"></span><span>Connected · Add your Gemini key to the server .env file to enable AI chat.</span>';
  else el.innerHTML = '<span class="dot ok"></span><span>Connected · Gemini tutor ready.</span>';
}
async function checkHealth() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch('/api/health', { signal: ctrl.signal });
    if (!res.ok) throw new Error('health failed');
    const data = await res.json();
    setOnline(true, !!data.configured);
  } catch (e) { setOnline(false); }
  finally { clearTimeout(timer); }
}

/* ---------------------------------------------------------- AI calls */

async function callBackend(payload, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 75000);
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    let data;
    try { data = await res.json(); } catch (e) { throw { code: 'BAD_RESPONSE', message: 'The server returned an unexpected response.' }; }
    if (!res.ok) {
      if (res.status === 401) {
        location.replace('/login');
        throw { code: 'UNAUTHORIZED', message: 'Please sign in again.' };
      }
      throw data.error || { code: 'AI_ERROR', message: 'The tutor could not answer. Please try again.' };
    }
    return data;
  } catch (e) {
    if (e && e.name === 'AbortError') throw { code: 'TIMEOUT', message: 'Gemini took too long to answer. Please try again.' };
    if (e instanceof TypeError) {
      setOnline(false);
      throw { code: 'NETWORK', message: 'Cannot reach the reviewer server. In Termux, run: cd ~/reviewer && npm start — then check your connection.' };
    }
    throw e;
  } finally { clearTimeout(timer); }
}

const QUICK = [
  ['simple', 'Explain simply'], ['eli5', 'Like I’m 5'], ['example', 'Give an example'],
  ['steps', 'Step by step'], ['tagalog', 'Tagalog'], ['quiz', 'Quiz me'],
];
const QUICK_LABELS = {
  simple: 'Simple English', eli5: 'Like I’m 5', example: 'With an example',
  steps: 'Step by step', tagalog: 'Tagalog / Taglish', quiz: 'Quiz mode',
};
const QUICK_PLACEHOLDERS = {
  simple: 'What should I explain simply?',
  eli5: 'What should I explain like I’m five?',
  example: 'Which idea needs an example?',
  steps: 'What should I break down step by step?',
  tagalog: 'What should I translate into Tagalog?',
  quiz: 'Which topic should I quiz you on? (leave blank for your last topic)',
};

let pendingQuick = '';
let busy = false;
let lastRequest = null;
let lastInline = null;

function setQuick(action) {
  pendingQuick = action || '';
  document.querySelectorAll('.quick .chip').forEach((c) => c.classList.toggle('on', c.dataset.v === pendingQuick));
  const label = $('#styleLabel');
  if (label) label.textContent = pendingQuick ? QUICK_LABELS[pendingQuick] : '';
  const input = $('#chatIn');
  if (input) {
    input.placeholder = pendingQuick ? QUICK_PLACEHOLDERS[pendingQuick] : 'Ask about any topic in your reviewer…';
    if (pendingQuick) input.focus();
  }
}

function typingHTML() { return '<div class="msg ai"><div class="bubble typing"><span></span><span></span><span></span></div></div>'; }
function errorHTML(e) {
  const msg = (e && e.message) || 'The tutor could not answer. Please try again.';
  return `<div class="card err"><strong>Could not reach the tutor</strong><p class="out">${escHTML(msg)}</p><div class="row"><button data-a="retry">Retry</button><button data-a="clearChat">Clear chat</button></div></div>`;
}
function scrollChat() {
  requestAnimationFrame(() => { const el = $('#chat'); if (el) el.scrollTop = el.scrollHeight; });
}
function chatHTML() {
  if (!chat.length) return '<div class="card"><p class="mut">Ask anything about your reviewer topics, or tap a quick action above. Your saved notes and PDFs are added automatically.</p></div>';
  return chat.map((m, i) => {
    const me = m.role === 'user';
    return `<div class="msg ${me ? 'me' : 'ai'}"><div class="bubble">${escHTML(cleanAI(m.text))}</div>${me ? '' :
      `<div class="msg-actions"><button data-a="copyMsg" data-v="${i}">Copy</button><button data-a="saveMsg" data-v="${i}">Save explanation</button></div>`}</div>`;
  }).join('');
}
function renderChat() {
  const el = $('#chat'); if (!el) return;
  el.innerHTML = chatHTML(); scrollChat();
}
function setComposerBusy(value) {
  const btn = document.querySelector('[data-a="send"]');
  const input = $('#chatIn');
  if (btn) { btn.disabled = value; btn.textContent = value ? 'Thinking…' : 'Send'; }
  if (input) input.disabled = value;
}

function previousQuestion(i) {
  for (let k = i - 1; k >= 0; k--) if (chat[k].role === 'user') return chat[k].text;
  return 'AI tutor explanation';
}

async function sendChat(text, quickAction) {
  if (busy) return;
  const clean = String(text || '').trim();
  if (!clean && !(quickAction === 'quiz' && chat.length)) { toast('Type a question first.'); return; }
  if (!online) { toast('You are offline. Saved content still works.'); return; }
  if (!configured) { toast('Add your Gemini API key in the server .env file first.'); return; }

  const message = clean || 'Quiz me on the topics in my reviewer.';
  busy = true;
  chat.push({ role: 'user', text: message, date: Date.now() });
  persistChat(); renderChat(); setComposerBusy(true);
  const holder = document.createElement('div');
  holder.id = 'typingHolder'; holder.innerHTML = typingHTML();
  const chatEl = $('#chat');
  if (chatEl) { chatEl.appendChild(holder); scrollChat(); }

  lastRequest = { message, quickAction: quickAction || '', materials: materialsPayload(), previousInteractionId: chatId };
  try {
    const data = await callBackend(lastRequest);
    chatId = data.interactionId || chatId;
    persistChat();
    chat.push({ role: 'ai', text: cleanAI(data.reply), date: Date.now() });
    persistChat();
  } catch (e) {
    chat.push({ role: 'ai', text: '⚠️ ' + ((e && e.message) || 'Could not answer.'), date: Date.now(), error: true });
    persistChat();
    toast('The tutor could not answer. See the message in the chat.');
  } finally {
    busy = false; setComposerBusy(false); renderChat();
  }
}

async function explainInline(params, el) {
  if (!el) return;
  if (!online) { el.innerHTML = errorHTML({ message: 'You are offline. Saved explanations are still available in the Saved tab.' }); return; }
  if (!configured) { el.innerHTML = errorHTML({ message: 'Add your Gemini API key to the server .env file, then restart the server.' }); return; }
  lastInline = params;
  el.innerHTML = '<div class="card"><span class="lbl">AI Tutor</span><div class="mut">Gemini is reading your reviewer context…</div>' + typingHTML() + '</div>';
  try {
    const data = await callBackend({
      message: params.message,
      context: params.context,
      materials: materialsPayload(),
    });
    lastInline.reply = cleanAI(data.reply);
    el.innerHTML = `<div class="ai-card"><span class="lbl">AI explanation</span><div class="out">${escHTML(lastInline.reply)}</div><div class="row"><button data-a="copyInline">Copy</button><button class="pri" data-a="saveInline">Save</button><button data-a="discuss">Open in Tutor</button></div></div>`;
  } catch (e) { el.innerHTML = errorHTML(e); }
}

function discussInline() {
  if (!lastInline || !lastInline.reply) { toast('Ask for an explanation first.'); return; }
  const c = lastInline.context || {};
  const text = `My reviewer says:\nQuestion: ${c.question || ''}\n${c.answer ? 'Correct answer: ' + c.answer + '\n' : ''}${c.explanation ? 'Reviewer explanation: ' + c.explanation : ''}\n\nPlease explain this and answer any follow-up I ask.`;
  st.mode = 'tutor'; r();
  const input = $('#chatIn'); if (input) { input.value = ''; input.placeholder = 'Ask a follow-up about this explanation…'; input.focus(); }
  sendChat(text, '');
}

async function uploadPdf() {
  const input = $('#pdfFile');
  const status = $('#uploadStatus');
  const file = input && input.files && input.files[0];
  if (!file) { if (status) status.textContent = 'Choose a PDF first.'; return; }
  if (!online) { if (status) status.textContent = 'You are offline. Reconnect to upload a PDF.'; return; }
  if (!configured) { if (status) status.textContent = 'Add your Gemini API key in .env first.'; return; }
  if (status) status.textContent = 'Uploading and reading the PDF with Gemini… this can take a minute.';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 150000);
  try {
    const fd = new FormData();
    fd.append('pdf', file);
    const res = await fetch('/api/materials/pdf', { method: 'POST', body: fd, signal: ctrl.signal });
    let data;
    try { data = await res.json(); } catch (e) { throw { message: 'The server returned an unexpected response.' }; }
    if (!res.ok) throw data.error || { message: 'The PDF could not be uploaded.' };
    const m = loadMaterials();
    m.pdfs.push({ id: uid(), name: String(file.name || 'PDF').slice(0, 120), uri: data.uri, mimeType: 'application/pdf', sizeBytes: data.sizeBytes, date: Date.now() });
    saveMaterials(m);
    r(); toast('PDF ready. Gemini will use it as study context.');
  } catch (e) {
    if (e && e.name === 'AbortError') { setOnline(false); if (status) status.textContent = 'Upload timed out. Check your connection and try a smaller PDF.'; }
    else { if (status) status.textContent = (e && e.message) || 'Upload failed. Please try again.'; }
  } finally { clearTimeout(timer); }
}

/* --------------------------------------------------------------- views */

function cards() {
  const x = st.deck[st.n];
  const tog = `<label class="checkbox"><input type="checkbox" ${st.only ? 'checked' : ''} data-a="only"> Only missed cards</label>`;
  if (!x) return `<div class="card"><p>${st.only ? 'No missed cards here. Nice work.' : 'No cards.'}</p></div>` + tog;
  return `<div class="card big" role="button" tabindex="0" data-a="flip"><small>${escHTML(S[x.s])}: ${st.n + 1} of ${st.deck.length}</small><p>${escHTML(x.q)}</p>${st.fl ? `<hr><p class="ans">${escHTML(x.a)}</p>` : '<small>Tap to reveal the answer</small>'}</div>`
    + (st.fl ? `<div class="row"><button data-a="mark" data-v="0">Missed</button><button class="pri" data-a="mark" data-v="1">Got it</button></div><div class="row"><button data-a="exp">Explain with AI</button><button data-a="discuss">Discuss in Tutor</button></div><div id="out" class="out"></div>` : '')
    + tog;
}

function quiz() {
  const z = st.qz;
  if (!z) return `<div class="card"><p>Ten mixed questions from ${st.sub == 'all' ? 'all subjects' : escHTML(S[st.sub])}. Wrong answers are added to your missed list.</p><button class="pri" data-a="start">Start quiz</button></div>`;
  if (!z.q.length) return `<div class="card"><p>No quiz questions for this subject yet. Use Cards instead.</p></div>`;
  if (z.n >= z.q.length) return `<div class="card"><h2>${z.s} of ${z.q.length}</h2><p>${z.s == z.q.length ? 'Perfect round.' : 'Missed questions are saved. Turn on “Only missed cards” in Cards.'}</p><button class="pri" data-a="start">New round</button></div>`;
  const c = z.q[z.n], m = c.m, d = z.a !== null;
  return `<div class="card"><small>${escHTML(S[c.x.s])}: question ${z.n + 1} of ${z.q.length}</small><p>${escHTML(c.x.q)}</p>${m.o.map((o, i) => `<button class="opt ${d ? (i == m.i ? 'ok' : i == z.a ? 'bad' : '') : ''}" data-a="pick" data-v="${i}">${escHTML(o)}</button>`).join('')}</div>`
    + (d ? `<p class="out">${escHTML(m.e || '')}</p><div class="row"><button data-a="expq">Explain with AI</button><button class="pri" data-a="next">${z.n + 1 < z.q.length ? 'Next' : 'Finish'}</button></div><div id="out" class="out"></div>` : '');
}

function tutor() {
  return `<div class="card">
    <div class="tutor-head"><strong>Gemini Tutor</strong><button data-a="clearChat">Clear conversation</button></div>
    <p class="mut">Ask about cell biology, basic chemistry, chemistry proficiency, verbal or abstract reasoning. Your saved notes and PDFs are added automatically.</p>
    <div class="quick">${QUICK.map(([k, l]) => `<button class="chip ${pendingQuick === k ? 'on' : ''}" data-a="quick" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="chat" id="chat">${chatHTML()}</div>
    <div class="composer"><textarea id="chatIn" rows="2" placeholder="${pendingQuick ? escHTML(QUICK_PLACEHOLDERS[pendingQuick]) : 'Ask about any topic in your reviewer…'}"></textarea>
      <div class="row"><span class="mut style-note" id="styleLabel">${pendingQuick ? escHTML(QUICK_LABELS[pendingQuick]) : ''}</span><button class="pri" data-a="send">Send</button></div>
    </div>
  </div>`;
}

function savedAI() {
  const items = loadSaved();
  const list = items.length ? items.slice().reverse().map((x, i) => {
    const idx = items.length - 1 - i;
    return `<div class="card"><strong>${escHTML(x.question || 'AI explanation')}</strong><p class="out">${escHTML(cleanAI(x.answer || ''))}</p><small>${escHTML(x.source || 'AI Tutor')} · ${new Date(x.date || Date.now()).toLocaleString()}</small><div class="row"><button data-a="copySaved" data-v="${idx}">Copy</button><button data-a="delSaved" data-v="${idx}">Delete</button></div></div>`;
  }).join('') : `<div class="card"><p>No saved explanations yet.</p><p class="mut">Save an answer from the tutor, a flashcard or a quiz question, then read it here without internet.</p></div>`;
  return `<div class="card"><strong>Save an explanation yourself</strong><p class="mut">Pasted explanations from the old reviewer still work here — useful offline.</p>
    <label for="manualQ">Question or topic</label><textarea id="manualQ" rows="2"></textarea>
    <label for="manualA">Explanation</label><textarea id="manualA" rows="4"></textarea>
    <button class="pri" data-a="saveManual">Save pasted explanation</button></div>` + list;
}

function materials() {
  const m = loadMaterials();
  const notes = m.texts.length ? m.texts.map((t) => `<div class="item"><div class="grow"><strong>${escHTML(t.name || 'Study notes')}</strong><div class="mini">${escHTML(String(t.text || '').slice(0, 140))}…</div></div><button data-a="delNote" data-v="${escHTML(t.id)}">Remove</button></div>`).join('') : '<p class="mut">No notes saved yet.</p>';
  const pdfs = m.pdfs.length ? m.pdfs.map((p) => `<div class="item"><div class="grow"><strong>${escHTML(p.name || 'PDF')}</strong><div class="mini">${Math.round((p.sizeBytes || 0) / 1024)} KB · Gemini stores it for 48 hours</div></div><button data-a="delPdf" data-v="${escHTML(p.id)}">Remove</button></div>`).join('') : '<p class="mut">No PDFs uploaded yet.</p>';
  return `<div class="card"><strong>Study materials for Gemini</strong>
    <p class="mut">Text notes stay on this device for offline reading and are sent with every AI question. PDFs are read by Gemini in full (up to 20 MB) — nothing is silently cut off.</p>
    <label for="notesName">Label (optional)</label><input type="text" id="notesName" placeholder="e.g. Cell biology lesson 2">
    <label for="notesText">Paste notes or a long lesson</label><textarea id="notesText" rows="5" placeholder="Paste your lesson notes here…"></textarea>
    <button class="pri" data-a="saveNotes">Save notes</button><hr>
    <label for="pdfFile">Upload a PDF (max 20 MB)</label><input type="file" id="pdfFile" accept="application/pdf">
    <button class="pri" data-a="uploadPdf">Upload PDF</button><p class="mini" id="uploadStatus"></p><hr>
    <strong>Saved notes</strong>${notes}<hr><strong>Uploaded PDFs</strong>${pdfs}</div>`;
}

function r() {
  $('#stat').textContent = `${Object.keys(P.k).length} known, ${Object.keys(P.m).length} to review, ${all.length} items`;
  $('#subj').innerHTML = ['all', ...Object.keys(S)].map((k) => `<button class="chip ${st.sub == k ? 'on' : ''}" data-a="sub" data-v="${k}">${k == 'all' ? 'All subjects' : escHTML(S[k])}</button>`).join('');
  $('#tabs').innerHTML = [['cards', 'Cards'], ['quiz', 'Quiz'], ['tutor', 'AI Tutor'], ['materials', 'Materials'], ['saved', 'Saved AI']]
    .map(([k, l]) => `<button class="chip ${st.mode == k ? 'on' : ''}" data-a="mode" data-v="${k}">${l}</button>`).join('');
  $('#view').innerHTML = { cards, quiz, tutor, saved: savedAI, materials }[st.mode]();
  if (st.mode === 'tutor') scrollChat();
}

/* ------------------------------------------------------------ actions */

const act = {
  theme: () => toggleTheme(),
  sub: (v) => { st.sub = v; st.qz = null; deck(); r(); },
  mode: (v) => { st.mode = v; st.qz = null; r(); },
  flip: () => { st.fl = 1; r(); },
  only: () => { st.only = !st.only; deck(); r(); },
  mark: (v) => {
    const x = st.deck[st.n];
    if (x) {
      if (+v) { P.k[x.id] = 1; delete P.m[x.id]; }
      else { P.m[x.id] = 1; delete P.k[x.id]; }
      saveProgress();
    }
    st.n = (st.n + 1) % Math.max(st.deck.length, 1); st.fl = 0; r();
  },
  exp: () => {
    const x = st.deck[st.n];
    if (!x) return;
    explainInline({ message: 'Explain this flashcard answer.', context: { subject: S[x.s], question: x.q, answer: x.a, explanation: '' }, source: 'Flashcard' }, $('#out'));
  },
  expq: () => {
    const c = st.qz && st.qz.q[st.qz.n];
    if (!c) return;
    const m = c.m;
    explainInline({ message: 'Explain why the correct answer is right and briefly why the other choices are wrong.', context: { subject: S[c.x.s], question: c.x.q, answer: m.o[m.i], explanation: m.e, options: m.o }, source: 'Quiz question' }, $('#out'));
  },
  discuss: () => discussInline(),
  retry: () => { if (lastInline && $('#out')) explainInline(lastInline, $('#out')); else if (lastRequest) sendChat(lastRequest.message, lastRequest.quickAction); },
  copyInline: async () => { const ok = await copyText(lastInline?.reply || ''); toast(ok ? 'Explanation copied.' : 'Could not copy. Select the text manually.'); },
  saveInline: () => { const c = lastInline?.context || {}; saveExplanation(c.question || 'AI explanation', lastInline?.reply, lastInline?.source); },
  start: () => { const q = sh(pl()).map((x) => ({ x, m: mcq(x) })).filter((z) => z.m).slice(0, 10); st.qz = { q, n: 0, s: 0, a: null }; r(); },
  pick: (v) => {
    const z = st.qz, c = z && z.q[z.n]; if (!c || z.a !== null) return;
    z.a = +v;
    if (z.a == c.m.i) { z.s++; P.k[c.x.id] = 1; delete P.m[c.x.id]; }
    else { P.m[c.x.id] = 1; delete P.k[c.x.id]; }
    saveProgress(); r();
  },
  next: () => { st.qz.n++; st.qz.a = null; r(); },
  quick: (v) => { setQuick(pendingQuick === v ? '' : v); },
  send: () => {
    const input = $('#chatIn');
    const text = input ? input.value : '';
    if (input) input.value = '';
    const q = pendingQuick;
    setQuick('');
    sendChat(text, q);
  },
  clearChat: () => { chat = []; chatId = ''; persistChat(); lastRequest = null; renderChat(); toast('Conversation cleared.'); },
  copyMsg: async (v) => { const m = chat[+v]; if (m) { const ok = await copyText(m.text); toast(ok ? 'Message copied.' : 'Could not copy.'); } },
  saveMsg: (v) => { const i = +v, m = chat[i]; if (m) saveExplanation(previousQuestion(i), m.text, 'AI Tutor'); },
  copySaved: async (v) => { const x = loadSaved()[+v]; if (x) { const ok = await copyText(x.answer); toast(ok ? 'Copied.' : 'Could not copy.'); } },
  delSaved: (v) => { const items = loadSaved(); items.splice(+v, 1); localStorage.setItem('rv_ai_saved', JSON.stringify(items)); r(); toast('Deleted.'); },
  saveManual: () => {
    const q = $('#manualQ'), a = $('#manualA');
    saveExplanation(q ? q.value : '', a ? a.value : '', 'Pasted manually');
    r();
  },
  saveNotes: () => {
    const name = $('#notesName'), text = $('#notesText');
    const t = text ? text.value.trim() : '';
    if (!t) { toast('Paste some notes first.'); return; }
    const m = loadMaterials();
    m.texts.push({ id: uid(), name: (name && name.value.trim() || 'Study notes').slice(0, 120), text: t.slice(0, 30000), date: Date.now() });
    saveMaterials(m); r(); toast('Notes saved on this device.');
  },
  delNote: (v) => { const m = loadMaterials(); m.texts = m.texts.filter((t) => t.id !== v); saveMaterials(m); r(); },
  delPdf: (v) => { const m = loadMaterials(); m.pdfs = m.pdfs.filter((p) => p.id !== v); saveMaterials(m); r(); },
  uploadPdf: () => { uploadPdf(); },
  logout: async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (e) { /* offline: clear locally anyway */ }
    location.replace('/login');
  },
};

async function initAuth() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch('/api/auth/me', { signal: ctrl.signal });
    if (!res.ok) return true;
    const data = await res.json();
    if (data.authenticated === false) { location.replace('/login'); return false; }
    const who = $('#who');
    if (who) who.textContent = data.username || '';
    return true;
  } catch (e) { return true; } // offline: local cards/quiz still usable
  finally { clearTimeout(timer); }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (b && act[b.dataset.a]) act[b.dataset.a](b.dataset.v);
});
document.addEventListener('keydown', (e) => {
  if (e.target && e.target.id === 'chatIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); act.send(); return; }
  if ((e.key == 'Enter' || e.key == ' ') && e.target.dataset && e.target.dataset.a == 'flip') { e.preventDefault(); act.flip(); }
});
window.addEventListener('online', () => checkHealth());
window.addEventListener('offline', () => setOnline(false));

/* --------------------------------------------------------------- start */

applyTheme();
deck();
updateNet();
r();
initAuth();
checkHealth();
setInterval(() => { if (!online || st.mode === 'tutor') checkHealth(); }, 60000);
