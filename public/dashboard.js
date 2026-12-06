/* Study Space — dashboard SPA. Everything talks to authenticated backend endpoints. */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

const ICONS = {
  dashboard: 'M3 3h8v8H3zm10 0h8v5h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  subjects: 'M4 4h7v16H4zm9 0h7v7h-7zm0 9h7v7h-7z',
  reviewer: 'M6 2h9l5 5v15H6zm9 2v5h5M9 13h8M9 17h8',
  cards: 'M4 5h16v5H4zm0 7h16v7H4z',
  quiz: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  history: 'M13 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-7-7V3zm-1 5v5l4 2 .5-1.5-3.5-2V8z',
  bookmark: 'M17 3H7a2 2 0 0 0-2 2v16l7-3 7 3V5a2 2 0 0 0-2-2z',
  chat: 'M4 4h16v12H8l-4 4z',
  mistakes: 'M12 2 1 21h22L12 2zm1 15h-2v-2h2v2zm0-4h-2V9h2v4z',
  progress: 'M5 9h3v11H5zm6-5h3v16h-3zm6 8h3v8h-3z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm9-3a9 9 0 0 0-.2-2l2-1.5-2-3.5-2.4 1a9 9 0 0 0-1.7-1L16.5 3h-4l-.4 2.5a9 9 0 0 0-1.7 1l-2.4-1-2 3.5L8 10a9 9 0 0 0 0 4l-2 1.5 2 3.5 2.4-1a9 9 0 0 0 1.7 1l.4 2.5h4l.4-2.5a9 9 0 0 0 1.7-1l2.4 1 2-3.5-2-1.5a9 9 0 0 0 .2-2z',
  profile: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4 0-8 2-8 5v3h16v-3c0-3-4-5-8-5z',
  logout: 'M10 17l5-5-5-5v3H2v4h8v3zm10-13H12v2h6v12h-6v2h8V4z',
  plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  upload: 'M12 16V4l5 5 1.4-1.4L12 2 5.6 7.6 7 9l5-5v12zM4 18v2h16v-2z',
  spark: 'M12 2l1.6 5.4L19 9l-5.4 1.6L12 16l-1.6-5.4L5 9l5.4-1.6z',
  search: 'M15.5 14h-.8l-.3-.3a6 6 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5zM10.5 14a4 4 0 1 1 0-8 4 4 0 0 1 0 8z',
  edit: 'M3 17.2V21h3.8L17.8 10 14 6.2zm17.7-10a1 1 0 0 0 0-1.4l-2.5-2.5a1 1 0 0 0-1.4 0l-1.8 1.8L18.9 9z',
  trash: 'M6 7h12v14H6zm3-4h6l1 2h4v2H4V5h4z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  book: 'M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm0 18H6V4h12z',
  file: 'M6 2h9l5 5v15H6zm9 2v5h5',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
};
function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name] || ICONS.book}"/></svg>`;
}

const NAV = [
  { group: 'MAIN', items: [['dashboard', 'Dashboard', 'dashboard'], ['subjects', 'My Subjects', 'subjects'], ['reviewer', 'AI Reviewer', 'reviewer'], ['mock', 'Mock Exams', 'file'], ['history', 'Study History', 'history']] },
  { group: 'COMMUNITY', items: [['messages', 'Messages', 'chat']] },
  { group: 'ACCOUNT', items: [['profile', 'Profile', 'profile'], ['settings', 'Settings', 'settings'], ['logout', 'Log Out', 'logout']] },
];

let me = '', displayName = '', state = null, subjects = [], ui = { subject: '', subjectTab: 'overview', search: '', genMode: 'complete', count: 10, difficulty: 'mixed', types: ['multiple_choice'], pdfSelection: [], customText: '' };
let quizSession = null, chatId = '', chatMsgs = [], currentRoute = '';
let mockSession = null, mockTimer = null, messageTimer = null, messageSearch = '', uiMsg = { conv: '', users: [] };

/* ------------------------------------------------------------ helpers */
async function api(path, opts = {}) {
  const res = await fetch(path, { credentials: 'same-origin', ...opts, headers: { ...(opts.body && !(opts.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
  if (res.status === 401) { location.replace('/login'); throw new Error('Session expired'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || 'Request failed');
  return data;
}
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });
const put = (path, body) => api(path, { method: 'PUT', body: JSON.stringify(body) });

let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
}
async function copyText(text) {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}
function setContent(html) { $('#content').innerHTML = html; window.scrollTo({ top: 0, behavior: 'instant' }); }
function loading(cards = 4) { setContent(`<div class="grid g4 skeleton-grid">${Array.from({ length: cards }, () => '<div class="skel"></div>').join('')}</div>`); }
function empty(ic, title, text, action = '') {
  return `<div class="empty"><div class="big-ic">${icon(ic, 28)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action ? `<div style="margin-top:16px">${action}</div>` : ''}</div>`;
}
function subjectSelect(id, includeAll = false) {
  const opts = subjects.map((s) => `<option value="${esc(s.id)}" ${ui.subject === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  return `<label class="field"><span>Subject</span><select class="input" id="${id}" data-act="subject-change"><option value="">${includeAll ? 'All subjects' : 'Choose a subject'}</option>${opts}</select></label>`;
}
function statCard(ic, label, value) {
  return `<div class="card stat"><div class="ic">${icon(ic, 22)}</div><div><div class="val">${value}</div><div class="lab">${esc(label)}</div></div></div>`;
}
/* Reusable, timezone-safe date formatting. Handles ms, seconds, numeric strings and ISO. */
function toMs(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
  if (typeof value === 'number') return value > 1e12 ? value : (value > 0 ? value * 1000 : null);
  if (typeof value === 'string') {
    if (/^\d{10,13}$/.test(value)) { const n = Number(value); return n > 1e12 ? n : n * 1000; }
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
function fmtDate(value) {
  const ms = toMs(value);
  if (!ms) return '—';
  const d = new Date(ms);
  const diff = Date.now() - ms;
  if (diff >= 0 && diff < 60_000) return 'Just now';
  if (diff >= 0 && diff < 3_600_000) return Math.floor(diff / 60_000) + ' min ago';
  if (diff >= 0 && diff < 86_400_000) return Math.floor(diff / 3_600_000) + ' hr ago';
  if (diff >= 0 && diff < 604_800_000) return Math.floor(diff / 86_400_000) + ' days ago';
  return d.toLocaleDateString('en-PH', { timeZone: 'Asia/Manila', year: 'numeric', month: 'long', day: 'numeric' });
}
function fmtClock(ms) {
  const v = toMs(ms); if (!v) return '—';
  return new Date(v).toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/* ------------------------------------------------------------ shell */
function renderNav() {
  $('#nav').innerHTML = NAV.map((g) => `<div class="nav-group">${g.group}</div>` + g.items.map(([route, label, ic]) =>
    `<button class="nav-link ${currentRoute === route ? 'active' : ''}" data-act="go" data-route="${route}">${icon(ic, 18)}<span>${esc(label)}</span></button>`).join('')).join('');
  $('#pageTitle').textContent = (NAV.flatMap((g) => g.items).find((i) => i[0] === currentRoute) || [, 'Dashboard'])[1];
  $('#pageSub').textContent = displayName ? `Welcome back, ${displayName}` : '';
  $('#dropName').textContent = displayName || me;
  $('#dropUser').textContent = me;
  $('#profileBtn').textContent = (displayName || me || '?').slice(0, 1);
}
function openDrawer(on) { $('#sidebar').classList.toggle('open', on); $('#scrim').classList.toggle('show', on); }

function applyTheme() {
  const t = localStorage.getItem('study_theme') || 'auto';
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  else document.documentElement.removeAttribute('data-theme');
  $('#themeBtn').textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀' : '☾';
}
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const next = cur === 'dark' ? 'light' : 'dark';
  localStorage.setItem('study_theme', next); applyTheme();
}

function openModal(title, body, footer = '', wide = false) {
  $('#modalRoot').hidden = false;
  $('#modalRoot').innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="card-head"><h2>${esc(title)}</h2><button class="btn sm icon-only" data-act="close-modal" aria-label="Close">${icon('close', 16)}</button></div>${body}${footer}</div>`;
}
function closeModal() { $('#modalRoot').hidden = true; $('#modalRoot').innerHTML = ''; }
async function showAIPanel(title, message, subjectId) {
  openModal(title, '<div id="aiBody"><div class="skel" style="height:110px"></div><p class="muted" style="margin-top:10px">Gemini is preparing an explanation…</p></div>',
    '<div class="row end" style="margin-top:14px"><button class="btn" data-act="close-modal">Close</button><button class="btn pri" data-act="copy-ai">Copy</button></div>');
  try {
    const r = await post('/api/assistant/chat', { message, subjectId: subjectId || ui.subject, pdfIds: ui.pdfSelection });
    window.__aiReply = r.reply;
    const body = $('#aiBody');
    if (body) body.innerHTML = `<div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(r.reply)}</div>`;
  } catch (err) {
    const body = $('#aiBody');
    if (body) body.innerHTML = `<p style="color:var(--bad)">${esc(err.message)}</p>`;
  }
}
function confirmModal(title, text, onYes) {
  window.__confirm = onYes;
  openModal(title, `<p class="muted">${esc(text)}</p>`, `<div class="row end" style="margin-top:18px"><button class="btn" data-act="close-modal">Cancel</button><button class="btn danger" data-act="confirm-yes">Confirm</button></div>`);
}

/* ------------------------------------------------------------ routing */
function go(route) { if (route === 'logout') return doLogout(); location.hash = '#/' + route; }
async function render() {
  currentRoute = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'dashboard';
  if (currentRoute !== 'mockTake' && mockTimer) { clearInterval(mockTimer); mockTimer = null; }
  if (currentRoute !== 'messages' && messageTimer) { clearInterval(messageTimer); messageTimer = null; }
  renderNav(); loading();
  if (!state) await loadState();
  try {
    const views = {
      dashboard: viewDashboard, subjects: viewSubjects, subject: viewSubject, reviewer: viewReviewer, flashcards: viewFlashcards,
      quiz: viewQuizzes, history: viewHistory, bookmarks: viewBookmarks, mistakes: viewMistakes, mock: viewMockExams,
      messages: viewMessages, mockTake: viewMockTake, mockResult: viewMockResult,
      progress: viewProgress, settings: viewSettings, profile: viewProfile, assistant: viewAssistant,
      reviewerDetail: viewReviewerDetail, takeQuiz: viewTakeQuiz, quizResult: viewQuizResult, studyCards: viewStudyCards,
    };
    await (views[currentRoute] || viewDashboard)();
  } catch (e) { setContent(empty('mistakes', 'Something went wrong', e.message, '<button class="btn pri" data-act="go" data-route="dashboard">Back to dashboard</button>')); }
}

/* ------------------------------------------------------------ dashboard */
async function loadState() {
  state = await api('/api/state');
  subjects = state.subjects || [];
  displayName = state.displayName || localStorage.getItem('study_name') || me;
  if (!ui.subject && subjects.length) ui.subject = subjects[0].id;
  $('#notifyDot').hidden = !(state.stats?.recentActivity || []).length;
}
async function viewDashboard() {
  if (!state) await loadState();
  const s = state.stats, quick = (ic, label, route) => `<button class="btn" data-act="go" data-route="${route}">${icon(ic, 17)} ${esc(label)}</button>`;
  const activeExams = (await api('/api/mock/attempts').catch(() => ({ attempts: [] }))).attempts.filter((a) => a.status === 'active');
  setContent(`
    <div class="section-head"><div><h2>Welcome back${displayName ? ', ' + esc(displayName) : ''}</h2><p>Here is what is happening in your study space.</p></div></div>
    <div class="grid g4" style="margin-bottom:18px">
      ${statCard('subjects', 'Subjects', s.subjects)}${statCard('file', 'Reviewers', s.reviewers)}${statCard('cards', 'Flashcards', s.cards)}${statCard('quiz', 'Quizzes taken', s.attempts)}
    </div>
    <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>Quick actions</h3></div><div class="row">
      ${quick('plus', 'Add Subject', 'subjects')}${quick('upload', 'Upload PDF', 'reviewer')}${quick('spark', 'Generate Reviewer', 'reviewer')}${quick('file', 'Start Mock Exam', 'mock')}
    </div></div>
    ${activeExams.length ? `<div class="card" style="margin-bottom:18px"><div class="card-head"><h3>Active mock exam</h3></div><div class="list">${activeExams.map((a) => `<div class="item"><div class="grow"><strong>Exam in progress</strong><div class="meta">Started ${fmtDate(a.created)}</div></div><button class="btn sm pri" data-act="resume-exam" data-id="${esc(a.id)}">Continue</button></div>`).join('')}</div></div>` : ''}
    <div class="grid g2">
      <div class="card"><div class="card-head"><h3>Continue studying</h3><button class="btn sm" data-act="go" data-route="progress">See progress</button></div>
        ${s.perSubject.length ? `<div class="list">${s.perSubject.slice(0, 5).map((p) => `<div class="item"><span class="swatch" style="background:${esc(p.color)}"></span><div class="grow"><strong>${esc(p.name)}</strong><div class="meta">${p.known}/${p.cards} cards known · ${p.reviewers} reviewers · ${p.attempts} quizzes</div><div class="bar" style="margin-top:8px"><i style="width:${p.cards ? Math.round(p.known / p.cards * 100) : 0}%"></i></div></div><button class="btn sm" data-act="go-subject" data-id="${esc(p.id)}">Open</button></div>`).join('')}</div>` : empty('subjects', 'No subjects yet', 'Add a subject to get started.')}
      </div>
      <div class="card"><div class="card-head"><h3>Recent activity</h3></div>
        ${s.recentActivity.length ? `<div class="list">${s.recentActivity.slice(0, 6).map((a) => `<div class="item"><div class="grow"><strong>${esc(a.text)}</strong><div class="meta">${esc(a.kind)} · ${fmtDate(a.created)}</div></div></div>`).join('')}</div>` : empty('history', 'Nothing yet', 'Your study actions will appear here.')}
      </div>
    </div>
    <div class="grid g2" style="margin-top:18px">
      <div class="card"><div class="card-head"><h3>Recently uploaded PDFs</h3></div>${state.pdfs.length ? `<div class="list">${state.pdfs.slice(0, 5).map((p) => `<div class="item"><div class="grow"><strong>${esc(p.name)}</strong><div class="meta">${Math.round((p.size_bytes || 0) / 1024)} KB · ${fmtDate(p.created)}</div></div></div>`).join('')}</div>` : empty('upload', 'No PDFs yet', 'Upload one from the AI Reviewer page.')}</div>
      <div class="card"><div class="card-head"><h3>Recent quiz results</h3></div>${state.attempts.length ? `<div class="list">${state.attempts.slice(0, 5).map((a) => `<div class="item"><div class="grow"><strong>${a.correct}/${a.total} correct</strong><div class="meta">${fmtDate(a.created)} · ${Math.round(a.seconds / 60)} min</div></div><button class="btn sm" data-act="view-attempt" data-id="${esc(a.id)}">Review</button></div>`).join('')}</div>` : empty('quiz', 'No quizzes yet', 'Generate a quiz to see results here.')}</div>
    </div>`);
}

/* ------------------------------------------------------------ subjects */
async function viewSubjects() {
  const data = await api('/api/subjects');
  subjects = data.subjects;
  const q = ui.search.toLowerCase();
  const rows = subjects.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q));
  const statsMap = Object.fromEntries((state?.stats?.perSubject || []).map((p) => [p.id, p]));
  setContent(`<div class="section-head"><div><h2>My Subjects</h2><p>Organize your reviewers, flashcards and quizzes.</p></div><button class="btn pri" data-act="new-subject">${icon('plus', 17)} Add subject</button></div>
    <div class="card pad-sm" style="margin-bottom:18px"><div class="row center"><div style="flex:1;min-width:200px"><input class="input" id="subjectSearch" placeholder="Search subjects…" value="${esc(ui.search)}" data-act="subject-search"></div><span class="muted">${rows.length} of ${subjects.length}</span></div></div>
    ${rows.length ? `<div class="grid g3">${rows.map((s) => { const p = statsMap[s.id] || {}; return `<div class="card"><div class="card-head"><div class="row center"><span class="swatch" style="background:${esc(s.color)}"></span><h3>${esc(s.name)}</h3></div><div class="row"><button class="btn sm icon-only" data-act="edit-subject" data-id="${esc(s.id)}" aria-label="Edit">${icon('edit', 15)}</button><button class="btn sm icon-only danger" data-act="delete-subject" data-id="${esc(s.id)}" aria-label="Delete">${icon('trash', 15)}</button></div></div>
      <p class="muted" style="min-height:42px">${esc(s.description || 'No description yet.')}</p>
      <div class="row" style="margin-top:14px"><span class="chip">${p.cards || 0} cards</span><span class="chip">${p.reviewers || 0} reviewers</span><span class="chip">${p.quizzes || 0} quizzes</span></div>
      <div class="bar" style="margin-top:14px"><i style="width:${p.cards ? Math.round(p.known / p.cards * 100) : 0}%"></i></div>
      <div class="row" style="margin-top:14px"><button class="btn sm" data-act="go-subject" data-id="${esc(s.id)}">Study</button><button class="btn sm" data-act="generate-for" data-id="${esc(s.id)}">Generate with AI</button></div></div>`; }).join('')}</div>` : empty('subjects', 'No subjects found', ui.search ? 'Try a different search.' : 'Add your first subject to begin.')}`);
}
async function viewSubject() {
  const id = location.hash.split('/')[2] || ui.subject;
  if (!subjects.length) await loadState();
  const subject = subjects.find((s) => s.id === id);
  if (!subject) { setContent(empty('subjects', 'Subject not found', 'It may have been deleted.')); return; }
  ui.subject = subject.id;
  const tab = ui.subjectTab || 'overview';
  const ps = (state?.stats?.perSubject || []).find((p) => p.id === subject.id) || {};
  const [cardsRes, quizzesRes, reviewersRes, pdfsRes] = await Promise.all([
    api('/api/cards?subjectId=' + encodeURIComponent(subject.id)),
    api('/api/quizzes?subjectId=' + encodeURIComponent(subject.id)),
    api('/api/reviewers?subjectId=' + encodeURIComponent(subject.id)),
    api('/api/pdfs'),
  ]);
  const cards = cardsRes.cards, quizzes = quizzesRes.quizzes, reviewers = reviewersRes.reviewers;
  const pdfs = pdfsRes.pdfs.filter((p) => p.subject_id === subject.id);
  const pct = ps.cards ? Math.round((ps.known || 0) / ps.cards * 100) : 0;
  const tabs = [['overview', 'Overview'], ['reviewers', 'Reviewers'], ['flashcards', 'Flashcards'], ['quizzes', 'Quizzes'], ['materials', 'Materials']];

  let body = '';
  if (tab === 'overview') {
    body = `<div class="grid g4">${statCard('reviewer', 'Reviewers', reviewers.length)}${statCard('cards', 'Flashcards', cards.length)}${statCard('quiz', 'Quizzes', quizzes.length)}${statCard('progress', 'Mastery', pct + '%')}</div>
      <div class="grid g2" style="margin-top:18px"><div class="card"><h3>Progress</h3><div class="bar" style="margin:14px 0"><i style="width:${pct}%"></i></div><p class="muted">${ps.known || 0} of ${ps.cards || 0} flashcards marked known · ${ps.attempts || 0} quiz attempts.</p></div>
      <div class="card"><h3>Recent activity</h3>${(state?.stats?.recentActivity || []).length ? `<div class="list" style="margin-top:10px">${state.stats.recentActivity.slice(0, 5).map((a) => `<div class="item"><div class="grow"><strong>${esc(a.text)}</strong><div class="meta">${fmtDate(a.created)}</div></div></div>`).join('')}</div>` : empty('history', 'Nothing yet', 'Study actions will appear here.')}</div></div>`;
  } else if (tab === 'reviewers') {
    body = `<div class="card"><div class="card-head"><h3>Generated reviewers</h3><button class="btn pri sm" data-act="generate-for" data-id="${esc(subject.id)}">${icon('spark', 15)} New reviewer</button></div>
      ${reviewers.length ? `<div class="list">${reviewers.map((r) => `<div class="item"><div class="grow"><strong>${esc(r.title)}</strong><div class="meta">${esc(r.mode)} · ${fmtDate(r.created)}</div></div><button class="btn sm" data-act="open-reviewer" data-id="${esc(r.id)}">Open</button></div>`).join('')}</div>` : empty('reviewer', 'No reviewers yet', 'Generate one from a PDF or your notes.')}</div>
      <div class="card" style="margin-top:14px"><h3>Upload a PDF for this subject</h3><input class="input" type="file" id="genFile" accept="application/pdf"><div class="hint" id="fileInfo">Up to 20 MB. Gemini reads the whole file.</div><button class="btn pri" data-act="upload-pdf" style="margin-top:10px">${icon('upload', 15)} Upload PDF</button></div>`;
  } else if (tab === 'flashcards') {
    body = `<div class="card"><div class="card-head"><h3>Flashcards</h3><div class="row"><button class="btn sm" data-act="generate-cards">${icon('spark', 15)} Generate with AI</button><button class="btn sm pri" data-act="new-card">${icon('plus', 15)} Add card</button><button class="btn sm" data-act="study-cards">Study deck</button></div></div>
      ${cards.length ? `<div class="grid g3">${cards.map((c) => `<div class="card pad-sm"><div class="card-head"><span class="chip ${c.known ? 'on' : ''}">${c.known ? 'Known' : 'Review'}</span><div class="row"><button class="btn sm icon-only" data-act="explain-card" data-id="${esc(c.id)}">${icon('spark', 14)}</button><button class="btn sm icon-only" data-act="edit-card" data-id="${esc(c.id)}">${icon('edit', 14)}</button><button class="btn sm icon-only danger" data-act="delete-card" data-id="${esc(c.id)}">${icon('trash', 14)}</button></div></div><strong>${esc(c.front)}</strong><p class="muted" style="margin-top:6px">${esc(c.back)}</p><div class="row" style="margin-top:10px"><button class="btn sm" data-act="toggle-known" data-id="${esc(c.id)}" data-known="${c.known ? 0 : 1}">${c.known ? 'Mark review' : 'Mark known'}</button></div></div>`).join('')}</div>` : empty('cards', 'No flashcards yet', 'Generate a set with Gemini or add one manually.')}</div>`;
  } else if (tab === 'quizzes') {
    const results = (state?.attempts || []).filter((a) => a.subject_id === subject.id);
    body = `<div class="card"><div class="card-head"><h3>Quizzes</h3><button class="btn pri sm" data-act="generate-quiz">${icon('spark', 15)} Generate quiz</button></div>
      ${quizzes.length ? `<div class="list">${quizzes.map((q) => `<div class="item"><div class="grow"><strong>${esc(q.title)}</strong><div class="meta">${q.question_count} questions · ${fmtDate(q.created)}</div></div><div class="row"><button class="btn sm pri" data-act="start-quiz" data-id="${esc(q.id)}">Start</button><button class="btn sm" data-act="review-quiz" data-id="${esc(q.id)}">Review</button><button class="btn sm icon-only danger" data-act="delete-quiz" data-id="${esc(q.id)}">${icon('trash', 14)}</button></div></div>`).join('')}</div>` : empty('quiz', 'No quizzes yet', 'Generate one from your reviewer or PDF.')}</div>
      <div class="card" style="margin-top:14px"><h3>Previous results</h3>${results.length ? `<div class="list" style="margin-top:10px">${results.map((a) => `<div class="item"><div class="grow"><strong>${a.correct}/${a.total} correct</strong><div class="meta">${fmtDate(a.created)}</div></div><button class="btn sm" data-act="view-attempt" data-id="${esc(a.id)}">Review</button></div>`).join('')}</div>` : '<p class="muted">No quiz attempts yet.</p>'}</div>`;
  } else if (tab === 'materials') {
    body = `<div class="card"><h3>Materials</h3><input class="input" type="file" id="genFile" accept="application/pdf"><div class="hint" id="fileInfo">PDFs up to 20 MB.</div><button class="btn pri" data-act="upload-pdf" style="margin-top:10px">${icon('upload', 15)} Upload PDF</button>
      <div class="list" style="margin-top:14px">${pdfs.length ? pdfs.map((p) => `<div class="item"><div class="grow"><strong>${esc(p.name)}</strong><div class="meta">${Math.round((p.size_bytes || 0) / 1024)} KB · ${fmtDate(p.created)}</div></div><button class="btn sm" data-act="delete-pdf" data-id="${esc(p.id)}">Remove</button></div>`).join('') : '<p class="muted">No materials uploaded for this subject.</p>'}</div></div>`;
  }

  setContent(`<div class="section-head"><div><h2>${esc(subject.name)}</h2><p>${esc(subject.description || 'No description yet.')}</p></div><div class="row"><button class="btn" data-act="edit-subject" data-id="${esc(subject.id)}">${icon('edit', 15)} Edit</button><button class="btn danger" data-act="delete-subject" data-id="${esc(subject.id)}">${icon('trash', 15)} Delete</button></div></div>
    <div class="card pad-sm" style="margin-bottom:16px"><div class="row center"><span class="swatch" style="background:${esc(subject.color)};height:40px"></span><div class="grow"><strong>${reviewers.length} reviewers</strong><div class="meta">${cards.length} flashcards · ${quizzes.length} quizzes · ${pdfs.length} PDFs</div></div><div class="bar" style="width:140px"><i style="width:${pct}%"></i></div><span class="muted">${pct}%</span></div></div>
    <div class="tabs-row">${tabs.map(([k, l]) => `<button class="chip ${tab === k ? 'on' : ''}" data-act="subject-tab" data-tab="${k}">${l}</button>`).join('')}</div>
    <div style="margin-top:16px">${body}</div>`);
}

function subjectForm(s = {}) {
  const colors = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#65a30d'];
  return `<form data-form="subject" data-id="${esc(s.id || '')}"><label class="field"><span>Name</span><input class="input" name="name" required maxlength="80" value="${esc(s.name || '')}"></label>
    <label class="field"><span>Description</span><textarea class="textarea" name="description" maxlength="400">${esc(s.description || '')}</textarea></label>
    <div class="field"><span>Color</span><div class="row">${colors.map((c) => `<button type="button" class="btn sm icon-only ${s.color === c || (!s.color && c === colors[0]) ? 'pri' : ''}" data-act="pick-color" data-color="${c}" style="background:${c};border-color:${c};color:#fff;width:34px;height:34px;min-height:34px">${s.color === c ? '✓' : ''}</button>`).join('')}</div><input type="hidden" name="color" value="${esc(s.color || colors[0])}"></div>
    <label class="field"><span>Icon</span><select class="select" name="icon">${['book', 'subjects', 'cards', 'quiz', 'reviewer', 'spark'].map((i) => `<option value="${i}" ${s.icon === i ? 'selected' : ''}>${i}</option>`).join('')}</select></label>
    <div class="row end" style="margin-top:18px"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn pri" type="submit">Save subject</button></div></form>`;
}

/* ------------------------------------------------------------ AI Reviewer */
async function viewReviewer() {
  if (!subjects.length) { state = await api('/api/state'); subjects = state.subjects; }
  const pdfs = state?.pdfs || [];
  const available = pdfs.filter((p) => !ui.subject || p.subject_id === ui.subject);
  setContent(`<div class="section-head"><div><h2>AI Reviewer</h2><p>Turn your PDFs into organized study material with Gemini.</p></div></div>
  <div class="grid g2">
    <div class="card"><div class="card-head"><h3>1. Choose source</h3></div>
      ${subjectSelect('genSubject')}
      <div class="field"><span>Upload a PDF</span><input class="input" type="file" id="genFile" accept="application/pdf"><div class="hint" id="fileInfo">PDFs up to 20 MB. Gemini reads the whole file.</div></div>
      <button class="btn" data-act="upload-pdf" id="uploadBtn">${icon('upload', 17)} Upload PDF</button>
      <div style="margin-top:16px"><strong>Available PDFs</strong><div class="list" style="margin-top:8px">${available.length ? available.map((p) => `<label class="item"><input type="checkbox" data-act="pdf-pick" value="${esc(p.id)}" ${ui.pdfSelection.includes(p.id) ? 'checked' : ''}><div class="grow"><strong>${esc(p.name)}</strong><div class="meta">${Math.round((p.size_bytes || 0) / 1024)} KB</div></div></label>`).join('') : '<p class="muted">No PDFs uploaded for this subject yet.</p>'}</div></div>
      <label class="field"><span>Or paste notes</span><textarea class="textarea" id="genNotes" placeholder="Paste lesson notes…">${esc(ui.customText)}</textarea></label>
    </div>
    <div class="card"><div class="card-head"><h3>2. Generate</h3></div>
      <div class="field"><span>Reviewer type</span><div class="chips">${[['complete', 'Complete'], ['quick', 'Quick'], ['detailed', 'Detailed'], ['practice', 'Practice questions']].map(([k, l]) => `<button class="chip ${ui.genMode === k ? 'on' : ''}" data-act="gen-mode" data-mode="${k}">${l}</button>`).join('')}</div></div>
      ${ui.genMode === 'practice' ? `<label class="field"><span>Question count</span><input class="input" type="number" id="genCount" min="3" max="40" value="${ui.count}"></label>
        <div class="field"><span>Difficulty</span><select class="select" id="genDiff">${['easy', 'medium', 'hard', 'mixed'].map((d) => `<option ${ui.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div class="field"><span>Question types</span><div class="chips">${[['multiple_choice', 'Multiple choice'], ['true_false', 'True / false'], ['identification', 'Identification'], ['enumeration', 'Enumeration']].map(([k, l]) => `<button class="chip ${ui.types.includes(k) ? 'on' : ''}" data-act="toggle-type" data-type="${k}">${l}</button>`).join('')}</div></div>` : ''}
      <button class="btn pri" data-act="generate" style="margin-top:8px;width:100%">${icon('spark', 17)} Generate ${ui.genMode === 'practice' ? 'questions' : 'reviewer'}</button>
      <p class="hint">Gemini uses only your selected materials. Nothing is invented to fill gaps.</p>
      <div id="genProgress" class="progress-note" hidden></div>
    </div>
  </div>
  <div class="card" style="margin-top:18px"><div class="card-head"><h3>Generated reviewers</h3></div>${state?.reviewers?.length ? `<div class="list">${state.reviewers.map((r) => `<div class="item"><div class="grow"><strong>${esc(r.title)}</strong><div class="meta">${esc(r.mode)} · ${esc(r.source_name || '')} · ${fmtDate(r.created)}</div></div><button class="btn sm" data-act="open-reviewer" data-id="${esc(r.id)}">Open</button></div>`).join('')}</div>` : empty('reviewer', 'No reviewers yet', 'Upload a PDF and generate your first one.')}</div>`);
}
async function viewReviewerDetail() {
  const id = currentRoute === 'reviewerDetail' ? (location.hash.split('/')[2] || '') : '';
  const data = await api('/api/reviewers/' + encodeURIComponent(id));
  setContent(`<div class="section-head"><div><h2>${esc(data.reviewer.title)}</h2><p>${esc(data.reviewer.mode)} reviewer · ${esc(data.reviewer.source_name || '')}</p></div><div class="row"><button class="btn" data-act="go" data-route="reviewer">Back</button><button class="btn" data-act="bookmark" data-type="reviewer" data-id="${esc(id)}">Bookmark</button></div></div>
    ${data.reviewer.summary ? `<div class="card"><h3>Overview</h3><p class="muted" style="white-space:pre-wrap;margin-top:8px">${esc(data.reviewer.summary)}</p></div>` : ''}
    ${data.topics.length ? data.topics.map((t) => `<div class="card" style="margin-top:14px"><h3>${esc(t.heading)}</h3><p style="white-space:pre-wrap;margin-top:8px">${esc(t.content)}</p>
      ${(t.terms || []).length ? `<h4 style="margin-top:14px">Key terms</h4><div class="list" style="margin-top:8px">${t.terms.map((x) => `<div class="item"><div class="grow"><strong>${esc(x.term)}</strong><div class="meta">${esc(x.definition)}</div></div></div>`).join('')}</div>` : ''}
      ${(t.keyPoints || []).length ? `<h4 style="margin-top:14px">Key points</h4><ul>${t.keyPoints.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${(t.formulas || []).length ? `<h4 style="margin-top:14px">Formulas</h4><ul>${t.formulas.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${(t.examples || []).length ? `<h4 style="margin-top:14px">Examples</h4><ul>${t.examples.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    </div>`).join('') : empty('reviewer', 'No topics saved', 'Try generating again.')}`);
}

/* generation polling */
function waitJob(jobId, label) {
  return new Promise((resolve, reject) => {
    const box = $('#genProgress') || $('#mockProgress'); if (box) { box.hidden = false; box.innerHTML = `${esc(label)} · <span class="dot ok" style="display:inline-block"></span> <span id="jobPct">10%</span><div class="bar" style="margin-top:8px"><i id="jobBar" style="width:10%"></i></div>`; }
    const tick = async () => {
      try {
        const { job } = await api('/api/jobs/' + jobId);
        const pct = job.progress || 0;
        const p = $('#jobPct'), b = $('#jobBar');
        if (p) p.textContent = pct + '%'; if (b) b.style.width = pct + '%';
        if (job.status === 'done') return resolve(job.result || {});
        if (job.status === 'error') return reject(new Error(job.error || 'Generation failed'));
        setTimeout(tick, 1200);
      } catch (e) { reject(e); }
    };
    tick();
  });
}

/* ------------------------------------------------------------ flashcards */
async function viewFlashcards() {
  if (!subjects.length) await loadState();
  const { cards } = await api('/api/cards' + (ui.subject ? '?subjectId=' + encodeURIComponent(ui.subject) : ''));
  setContent(`<div class="section-head"><div><h2>Flashcards</h2><p>Flip, review and track what you know.</p></div><div class="row"><button class="btn" data-act="generate-cards">${icon('spark', 17)} Generate with AI</button><button class="btn pri" data-act="new-card">${icon('plus', 17)} Add card</button></div></div>
  ${subjectSelect('cardSubject', true)}
  ${cards.length ? `<div class="grid g3">${cards.map((c) => `<div class="card"><div class="card-head"><span class="chip ${c.known ? 'on' : ''}">${c.known ? 'Known' : 'Needs review'}</span><div class="row"><button class="btn sm icon-only" data-act="edit-card" data-id="${esc(c.id)}">${icon('edit', 15)}</button><button class="btn sm icon-only danger" data-act="delete-card" data-id="${esc(c.id)}">${icon('trash', 15)}</button></div></div><strong>${esc(c.front)}</strong><p class="muted" style="margin-top:8px">${esc(c.back)}</p>${c.explanation ? `<p class="muted" style="margin-top:6px">${esc(c.explanation)}</p>` : ''}<div class="row" style="margin-top:12px"><button class="btn sm" data-act="explain-card" data-id="${esc(c.id)}">${icon('spark', 15)} Explain with AI</button><button class="btn sm" data-act="toggle-known" data-id="${esc(c.id)}" data-known="${c.known ? 0 : 1}">${c.known ? 'Mark review' : 'Mark known'}</button></div></div>`).join('')}</div>` : empty('cards', 'No flashcards here', 'Generate some from a PDF or add one manually.')}
  ${cards.length ? `<div class="row" style="margin-top:18px"><button class="btn pri" data-act="study-cards">Study this deck</button></div>` : ''}`);
}
let cardSession = null;
async function viewStudyCards() {
  const { cards } = await api('/api/cards' + (ui.subject ? '?subjectId=' + encodeURIComponent(ui.subject) : ''));
  if (!cards.length) return empty('cards', 'No cards', 'Add cards first.');
  cardSession = { cards: shuffle(cards), i: 0, flipped: false };
  drawCard();
}
function drawCard() {
  const s = cardSession, c = s.cards[s.i];
  setContent(`<div class="section-head"><div><h2>Study flashcards</h2><p>Card ${s.i + 1} of ${s.cards.length}</p></div><button class="btn" data-act="go" data-route="flashcards">Back</button></div>
  <div class="card deck-card ${s.flipped ? 'flipped' : ''}" data-act="flip-card"><div class="flip-inner"><div class="face"><span class="label">Question</span><div class="big">${esc(c.front)}</div><small>Tap to reveal</small></div><div class="face back"><span class="label">Answer</span><div class="big">${esc(c.back)}</div>${c.explanation ? `<p>${esc(c.explanation)}</p>` : ''}</div></div></div>
  <div class="row" style="margin-top:18px"><button class="btn" data-act="prev-card">Previous</button><button class="btn" data-act="shuffle-cards">Shuffle</button><button class="btn" data-act="explain-card" data-id="${esc(c.id)}">${icon('spark', 16)} Explain with AI</button><div class="spacer"></div><button class="btn" data-act="card-known" data-known="0">Needs review</button><button class="btn pri" data-act="card-known" data-known="1">Known</button><button class="btn" data-act="next-card">Next</button></div>`);
}
function cardForm(c = {}) {
  return `<form data-form="card" data-id="${esc(c.id || '')}">${subjectSelect('cardFormSubject')}
    <label class="field"><span>Front</span><textarea class="textarea" name="front" required>${esc(c.front || '')}</textarea></label>
    <label class="field"><span>Back</span><textarea class="textarea" name="back" required>${esc(c.back || '')}</textarea></label>
    <label class="field"><span>Explanation (optional)</span><textarea class="textarea" name="explanation">${esc(c.explanation || '')}</textarea></label>
    <div class="row end" style="margin-top:16px"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn pri" type="submit">Save card</button></div></form>`;
}

/* ------------------------------------------------------------ quizzes */
async function viewQuizzes() {
  if (!subjects.length) await loadState();
  const { quizzes } = await api('/api/quizzes' + (ui.subject ? '?subjectId=' + encodeURIComponent(ui.subject) : ''));
  setContent(`<div class="section-head"><div><h2>Quizzes</h2><p>Generate and take quizzes from your materials.</p></div><button class="btn pri" data-act="generate-quiz">${icon('spark', 17)} Generate quiz</button></div>
  ${subjectSelect('quizSubject', true)}
  ${quizzes.length ? `<div class="grid g3">${quizzes.map((q) => `<div class="card"><div class="card-head"><h3>${esc(q.title)}</h3><span class="chip">${q.question_count} questions</span></div><p class="muted">${esc(q.source_name || '')} · ${fmtDate(q.created)}</p><div class="row" style="margin-top:14px"><button class="btn sm pri" data-act="start-quiz" data-id="${esc(q.id)}">Start</button><button class="btn sm" data-act="review-quiz" data-id="${esc(q.id)}">Review</button><button class="btn sm icon-only danger" data-act="delete-quiz" data-id="${esc(q.id)}">${icon('trash', 15)}</button></div></div>`).join('')}</div>` : empty('quiz', 'No quizzes yet', 'Generate one from a PDF or reviewer.')}`);
}
async function viewTakeQuiz() {
  const id = location.hash.split('/')[2];
  const data = await api('/api/quizzes/' + id);
  const questions = shuffle(data.questions);
  quizSession = { id, questions, i: 0, answers: {}, checked: {}, locked: {}, start: Date.now() };
  drawQuestion();
}
function drawQuestion() {
  const s = quizSession, q = s.questions[s.i], ch = s.checked[q.id] || null, locked = !!s.locked[q.id];
  const opts = q.options_json || [];
  const optionHTML = opts.length ? opts.map((o, i) => {
    let cls = 'quiz-option';
    if (locked && ch) {
      if (norm(o) === norm(ch.answer)) cls += ' correct';
      else if (norm(o) === norm(s.answers[q.id])) cls += ' wrong';
    } else if (s.answers[q.id] === o) cls += ' sel';
    return `<button class="${cls}" data-act="pick" data-value="${esc(o)}" ${locked ? 'disabled' : ''}>${String.fromCharCode(65 + i)}. ${esc(o)}</button>`;
  }).join('') : `<label class="field"><span>Your answer</span><input class="input" id="textAnswer" value="${esc(s.answers[q.id] || '')}" ${locked ? 'disabled' : ''}></label>`;
  const feedback = locked
    ? `<div id="feedback"><p style="margin-top:12px;color:${ch?.correct ? 'var(--ok)' : 'var(--bad)'}">${ch?.correct ? 'Correct!' : 'Not quite.' + (ch?.answer ? ' Correct answer: ' + esc(ch.answer) : '')}</p>
        ${ch?.explanation ? `<p class="muted" style="margin-top:6px">${esc(ch.explanation)}</p>` : ''}
        <div class="row" style="margin-top:10px"><button class="btn" data-act="explain-quiz" data-id="${esc(q.id)}">${icon('spark', 15)} Explain with AI</button><button class="btn pri" data-act="next-question">${s.i + 1 < s.questions.length ? 'Next question' : 'Finish quiz'}</button></div></div>`
    : `<div class="row" style="margin-top:16px"><button class="btn pri" data-act="submit-answer">Submit answer</button></div><div id="feedback"></div>`;
  setContent(`<div class="section-head"><div><h2>Question ${s.i + 1} of ${s.questions.length}</h2><p>${esc(q.type.replace('_', ' '))}</p></div><button class="btn" data-act="go" data-route="quiz">Exit</button></div>
  <div class="qprogress"><div class="bar"><i style="width:${Math.round((s.i + 1) / s.questions.length * 100)}%"></i></div><span class="muted">${s.i + 1}/${s.questions.length}</span></div>
  <div class="card"><h3 style="font-size:1.15rem">${esc(q.question)}</h3>${optionHTML}${feedback}</div>`);
}
async function viewQuizResult() {
  const id = location.hash.split('/')[2];
  const d = await api('/api/attempts/' + id);
  const pct = d.attempt.total ? Math.round(d.attempt.score / d.attempt.total * 100) : 0;
  setContent(`<div class="section-head"><div><h2>Quiz results</h2><p>${esc(d.quiz?.title || 'Quiz')}</p></div><div class="row"><button class="btn" data-act="go" data-route="quiz">All quizzes</button><button class="btn pri" data-act="start-quiz" data-id="${esc(d.attempt.quiz_id)}">Retake</button></div></div>
  <div class="grid g4">${statCard('check', 'Score', `${d.attempt.score}/${d.attempt.total}`)}${statCard('progress', 'Percentage', pct + '%')}${statCard('mistakes', 'Incorrect', d.attempt.total - d.attempt.correct)}${statCard('history', 'Time spent', Math.max(1, Math.round(d.attempt.seconds / 60)) + ' min')}</div>
  <div class="card" style="margin-top:18px"><h3>Answer review</h3><div class="list" style="margin-top:12px">${d.items.map((x) => `<div class="item"><div class="grow"><strong>${esc(x.question?.question || 'Question')}</strong><div class="meta">Your answer: ${esc(x.given || '—')} · Correct: ${esc(x.question?.answer || '—')} ${x.correct ? '✓' : '✕'}</div>${x.question?.explanation ? `<div class="meta">${esc(x.question.explanation)}</div>` : ''}</div></div>`).join('')}</div></div>`);
}

/* ------------------------------------------------------------ other sections */
async function viewHistory() {
  const d = await api('/api/history');
  setContent(`<div class="section-head"><div><h2>Study History</h2><p>Your recent quiz attempts and study actions.</p></div></div>
  <div class="grid g2"><div class="card"><h3>Quiz attempts</h3>${d.attempts.length ? `<div class="list" style="margin-top:12px">${d.attempts.map((a) => `<div class="item"><div class="grow"><strong>${a.correct}/${a.total} correct</strong><div class="meta">${fmtDate(a.created)}</div></div><button class="btn sm" data-act="view-attempt" data-id="${esc(a.id)}">Review</button></div>`).join('')}</div>` : empty('history', 'No attempts yet', 'Take a quiz to build history.')}</div>
  <div class="card"><h3>Activity</h3>${d.activity.length ? `<div class="list" style="margin-top:12px">${d.activity.map((a) => `<div class="item"><div class="grow"><strong>${esc(a.text)}</strong><div class="meta">${esc(a.kind)} · ${fmtDate(a.created)}</div></div></div>`).join('')}</div>` : empty('history', 'No activity yet', 'Your actions will show here.')}</div></div>`);
}
async function viewMistakes() {
  const d = await api('/api/mistakes');
  setContent(`<div class="section-head"><div><h2>Mistakes to Review</h2><p>Questions you answered incorrectly, with the correct answers.</p></div></div>
  ${d.mistakes.length ? `<div class="list">${d.mistakes.map((m) => `<div class="card"><strong>${esc(m.question.question)}</strong><p class="muted" style="margin-top:8px">Your answer: ${esc(m.given || '—')}</p><p style="margin-top:6px;color:var(--ok)">Correct: ${esc(m.question.answer)}</p>${m.question.explanation ? `<p class="muted" style="margin-top:6px">${esc(m.question.explanation)}</p>` : ''}</div>`).join('')}</div>` : empty('check', 'No mistakes yet', 'Great job — or take a quiz to find areas to improve.')}`);
}
async function viewBookmarks() {
  const [b, rv, cd, qz] = await Promise.all([api('/api/bookmarks'), api('/api/reviewers'), api('/api/cards'), api('/api/quizzes')]);
  const items = b.bookmarks.map((x) => {
    const src = x.item_type === 'reviewer' ? rv.reviewers : x.item_type === 'card' ? cd.cards : qz.quizzes;
    const found = src.find((y) => y.id === x.item_id);
    return found ? { ...x, title: found.title || found.front || 'Item' } : null;
  }).filter(Boolean);
  setContent(`<div class="section-head"><div><h2>Bookmarks</h2><p>Saved reviewers, cards and quizzes.</p></div></div>
  ${items.length ? `<div class="list">${items.map((x) => `<div class="item"><div class="grow"><strong>${esc(x.title)}</strong><div class="meta">${esc(x.item_type)}</div></div><button class="btn sm" data-act="bookmark" data-type="${esc(x.item_type)}" data-id="${esc(x.item_id)}">Remove</button></div>`).join('')}</div>` : empty('bookmark', 'No bookmarks', 'Use the bookmark button on reviewers and quizzes.')}`);
}
async function viewProgress() {
  await loadState();
  const s = state.stats;
  setContent(`<div class="section-head"><div><h2>Progress & Statistics</h2><p>Calculated from your saved study data.</p></div></div>
  <div class="grid g4">${statCard('history', 'Study sessions', s.attempts)}${statCard('check', 'Average score', s.averageScore + '%')}${statCard('cards', 'Cards known', s.known)}${statCard('bolt', 'Study minutes', s.studyMinutes)}</div>
  <div class="card" style="margin-top:18px"><h3>Subject progress</h3><div class="list" style="margin-top:12px">${s.perSubject.map((p) => `<div class="item"><span class="swatch" style="background:${esc(p.color)}"></span><div class="grow"><strong>${esc(p.name)}</strong><div class="meta">${p.known}/${p.cards} cards known · ${p.attempts} quizzes</div><div class="bar" style="margin-top:8px"><i style="width:${p.cards ? Math.round(p.known / p.cards * 100) : 0}%"></i></div></div></div>`).join('')}</div></div>
  <div class="grid g3" style="margin-top:18px">${statCard('reviewer', 'Reviewers', s.reviewers)}${statCard('file', 'PDFs uploaded', s.pdfs)}${statCard('bookmark', 'Bookmarks', s.bookmarks)}</div>`);
}
async function viewSettings() {
  setContent(`<div class="section-head"><div><h2>Settings</h2><p>Manage your appearance and account.</p></div></div>
  <div class="grid g2"><div class="card"><h3>Profile information</h3><form data-form="name"><label class="field"><span>Display name</span><input class="input" name="name" value="${esc(displayName)}" maxlength="60"></label><button class="btn pri" type="submit">Save name</button></form></div>
  <div class="card"><h3>Appearance</h3><label class="field"><span>Theme</span><select class="select" data-act="theme-select"><option value="auto">Match system</option><option value="light">Light</option><option value="dark">Dark</option></select></label><p class="muted">Choose how Study Space looks on this device.</p></div>
  <div class="card"><h3>Change password</h3><form data-form="password"><label class="field"><span>Current password</span><input class="input" type="password" name="current" required></label><label class="field"><span>New password</span><input class="input" type="password" name="next" minlength="8" required></label><button class="btn pri" type="submit">Update password</button></form></div>
  <div class="card"><h3>Session</h3><p class="muted">Signed in as ${esc(me)}. Your work is saved on your account.</p><button class="btn danger" data-act="logout" style="margin-top:14px">Log out</button><div style="margin-top:14px"><a class="btn" href="/classic">Open classic reviewer</a></div></div></div>`);
}
async function viewProfile() {
  await loadState(); const s = state.stats;
  setContent(`<div class="section-head"><div><h2>Profile</h2><p>Your account at a glance.</p></div></div>
  <div class="card"><div class="row center"><div class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc((displayName || me)[0])}</div><div><h2>${esc(displayName || me)}</h2><p class="muted">@${esc(me)}</p></div></div></div>
  <div class="grid g4" style="margin-top:18px">${statCard('subjects', 'Subjects', s.subjects)}${statCard('cards', 'Cards', s.cards)}${statCard('quiz', 'Quizzes', s.attempts)}${statCard('progress', 'Average', s.averageScore + '%')}</div>
  <div class="row" style="margin-top:18px"><button class="btn" data-act="go" data-route="settings">Account settings</button></div>`);
}
async function viewAssistant() {
  setContent(`<div class="section-head"><div><h2>AI Study Assistant</h2><p>Ask about your subjects, reviewers and uploaded PDFs.</p></div><button class="btn" data-act="clear-chat">Clear chat</button></div>
  <div class="card">${subjectSelect('chatSubject')}<div class="chat" id="chat"></div>
  <div class="chips" style="margin-top:12px">${[['simple', 'Explain simply'], ['tagalog', 'Tagalog'], ['example', 'Give example'], ['quiz', 'Quiz me']].map(([k, l]) => `<button class="chip" data-act="quick" data-q="${k}">${l}</button>`).join('')}</div>
  <div class="row" style="margin-top:10px"><input class="input" id="chatInput" style="flex:1" placeholder="Ask your tutor…"><button class="btn pri" data-act="send-chat">Send</button></div></div>`);
  drawChat();
}
function drawChat() { const el = $('#chat'); if (el) { el.innerHTML = chatMsgs.map((m) => `<div class="msg ${m.role === 'user' ? 'me' : ''}"><div class="bubble">${esc(m.text)}</div></div>`).join(''); el.scrollTop = el.scrollHeight; } }

/* --------------------------------------------------------- mock exams */
async function viewMockExams() {
  const { exams } = await api('/api/mock/exams');
  const subjectOpts = subjects.map((s) => `<label class="item"><input type="checkbox" class="mock-subject" value="${esc(s.id)}" ${ui.subject === s.id ? 'checked' : ''}> <div class="grow"><strong>${esc(s.name)}</strong></div></label>`).join('');
  setContent(`<div class="section-head"><div><h2>Mock Exams</h2><p>Simulate a real exam across one or more subjects.</p></div></div>
  <div class="grid g2"><div class="card"><h3>Exam setup</h3>
    <div class="field"><span>Subjects</span><div class="list">${subjectOpts || '<p class="muted">Add a subject first.</p>'}</div></div>
    <div class="field"><span>Number of questions</span><select class="select" id="mockCount">${[10, 20, 30, 50, 100].map((n) => `<option ${n === 20 ? 'selected' : ''}>${n}</option>`).join('')}<option value="custom">Custom</option></select><input class="input" id="mockCountCustom" type="number" min="5" max="100" placeholder="Custom count" hidden></div>
    <div class="field"><span>Question types</span><div class="chips">${[['multiple_choice', 'Multiple choice'], ['identification', 'Identification'], ['true_false', 'True / false']].map(([k, l]) => `<button class="chip ${k === 'multiple_choice' ? 'on' : ''}" data-act="mock-type" data-type="${k}">${l}</button>`).join('')}</div></div>
    <div class="field"><span>Difficulty</span><select class="select" id="mockDiff">${['easy', 'medium', 'hard', 'mixed'].map((d) => `<option ${d === 'mixed' ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
    <div class="field"><span>Time limit</span><select class="select" id="mockDuration"><option value="0">Untimed</option><option value="15">15 minutes</option><option value="30" selected>30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option><option value="90">1 hour 30 minutes</option><option value="120">2 hours</option><option value="custom">Custom</option></select><input class="input" id="mockDurationCustom" type="number" min="1" max="180" placeholder="Minutes" hidden></div>
    <button class="btn pri" data-act="mock-create" style="width:100%">${icon('spark', 16)} Generate mock exam</button>
    <div id="mockProgress" class="progress-note" hidden></div>
  </div>
  <div class="card"><h3>Your mock exams</h3>${exams.length ? `<div class="list" style="margin-top:12px">${exams.map((e) => `<div class="item"><div class="grow"><strong>${esc(e.title)}</strong><div class="meta">${e.question_count} questions · ${e.duration_minutes ? e.duration_minutes + ' min' : 'Untimed'} · ${fmtDate(e.created)}</div></div><button class="btn sm pri" data-act="mock-start" data-id="${esc(e.id)}">Start</button></div>`).join('')}</div>` : empty('file', 'No mock exams yet', 'Configure one and let Gemini build it.')}</div></div>`);
}
async function viewMockTake() {
  const id = location.hash.split('/')[2];
  const d = await api('/api/mock/attempts/' + id);
  if (d.attempt.status !== 'active') return location.hash = '#/mockResult/' + id;
  mockSession = {
    attemptId: id, attempt: d.attempt, questions: d.questions,
    answers: Object.fromEntries(d.answers.map((a) => [a.question_id, a.given])),
    flags: new Set(d.flags), i: 0,
  };
  drawMockQuestion(); startMockTimer();
}
function mockRemaining() {
  if (!mockSession?.deadline) return null;
  return Math.max(0, mockSession.deadline - Date.now());
}
function startMockTimer() {
  if (mockTimer) clearInterval(mockTimer);
  mockTimer = setInterval(async () => {
    if (!mockSession || mockSession.attempt.status !== 'active') { clearInterval(mockTimer); mockTimer = null; return; }
    const left = mockRemaining();
    const el = $('#mockClock');
    if (left === null) { if (el) el.textContent = 'Untimed'; return; }
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    if (el) { el.textContent = `${m}:${String(s).padStart(2, '0')}`; el.style.color = left < 300000 ? 'var(--bad)' : ''; }
    if (left <= 0) { clearInterval(mockTimer); mockTimer = null; await submitMock(true); }
  }, 1000);
}
function drawMockQuestion() {
  const s = mockSession, q = s.questions[s.i], left = mockRemaining();
  const nav = s.questions.map((qq, i) => {
    const answered = !!s.answers[qq.id];
    return `<button class="chip ${i === s.i ? 'on' : ''} ${s.flags.has(qq.id) ? 'warn' : ''}" data-act="mock-jump" data-i="${i}" style="min-width:38px;justify-content:center">${i + 1}${answered ? '✓' : ''}${s.flags.has(qq.id) ? '⚑' : ''}</button>`;
  }).join('');
  const opts = q.options_json || [];
  setContent(`<div class="section-head"><div><h2>Question ${s.i + 1} of ${s.questions.length}</h2><p>Answers are not revealed during the exam.</p></div><div class="row"><span class="chip" id="mockClock">${left === null ? 'Untimed' : Math.floor(left / 60000) + ':' + String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}</span><button class="btn" data-act="mock-review">Review answers</button><button class="btn pri" data-act="mock-submit">Submit exam</button></div></div>
  <div class="card"><h3 style="font-size:1.15rem">${esc(q.question)}</h3>
    ${opts.length ? opts.map((o, i) => `<button class="quiz-option ${s.answers[q.id] === o ? 'sel' : ''}" data-act="mock-pick" data-value="${esc(o)}">${String.fromCharCode(65 + i)}. ${esc(o)}</button>`).join('') : `<label class="field"><span>Your answer</span><input class="input" id="mockAnswer" value="${esc(s.answers[q.id] || '')}"></label>`}
    <div class="row" style="margin-top:14px"><button class="btn" data-act="mock-prev" ${s.i === 0 ? 'disabled' : ''}>Previous</button><button class="btn" data-act="mock-flag">${s.flags.has(q.id) ? 'Unflag' : 'Flag for review'}</button><div class="spacer"></div><button class="btn" data-act="mock-next" ${s.i + 1 >= s.questions.length ? 'disabled' : ''}>Next</button></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Question navigation</h3><div class="chips" style="margin-top:10px;flex-wrap:wrap">${nav}</div><p class="hint" style="margin-top:10px">✓ answered · ⚑ flagged</p></div>`);
}
async function saveMockAnswer(value, flag) {
  const s = mockSession, q = s.questions[s.i];
  if (value !== undefined) s.answers[q.id] = value;
  if (flag === true) s.flags.add(q.id); else if (flag === false) s.flags.delete(q.id);
  try { await post('/api/mock/attempts/' + s.attemptId + '/answer', { questionId: q.id, value: s.answers[q.id] || '', flag: s.flags.has(q.id) }); }
  catch (e) { toast(e.message); }
}
async function submitMock(auto) {
  try { const r = await post('/api/mock/attempts/' + mockSession.attemptId + '/submit', { auto: !!auto }); location.hash = '#/mockResult/' + r.attempt.id; }
  catch (e) { toast(e.message); }
}
async function viewMockResult() {
  const id = location.hash.split('/')[2];
  const d = await api('/api/mock/attempts/' + id + '/result');
  const pct = d.attempt.total ? Math.round(d.attempt.score / d.attempt.total * 100) : 0;
  const breakdown = (map) => Object.entries(map).map(([k, v]) => `<div class="item"><div class="grow"><strong>${esc(k)}</strong><div class="meta">${v.correct}/${v.total} correct</div><div class="bar" style="margin-top:6px"><i style="width:${v.total ? Math.round(v.correct / v.total * 100) : 0}%"></i></div></div></div>`).join('');
  setContent(`<div class="section-head"><div><h2>Mock exam results</h2><p>${d.attempt.auto ? 'Automatically submitted when time expired.' : 'Exam submitted.'}</p></div><div class="row"><button class="btn" data-act="go" data-route="mock">All exams</button><button class="btn pri" data-act="mock-retake" data-id="${esc(d.attempt.exam_id)}">Retake</button></div></div>
  <div class="grid g4">${statCard('check', 'Score', `${d.attempt.score}/${d.attempt.total}`)}${statCard('progress', 'Percentage', pct + '%')}${statCard('mistakes', 'Incorrect', d.attempt.incorrect)}${statCard('history', 'Unanswered', d.attempt.unanswered)}</div>
  <div class="grid g2" style="margin-top:18px"><div class="card"><h3>By subject</h3><div class="list" style="margin-top:10px">${breakdown(d.bySubject)}</div></div><div class="card"><h3>By question type</h3><div class="list" style="margin-top:10px">${breakdown(d.byType)}</div></div></div>
  <div class="card" style="margin-top:18px"><h3>Answer review</h3><div class="list" style="margin-top:12px">${d.items.map((x) => `<div class="item"><div class="grow"><strong>${esc(x.question)}</strong><div class="meta">${esc(x.subject)} · ${esc(x.type.replace('_', ' '))}</div><div class="meta">Your answer: ${esc(x.given || '—')} · Correct: ${esc(x.answer)} ${x.correct ? '✓' : '✕'}</div>${x.explanation ? `<div class="meta">${esc(x.explanation)}</div>` : ''}</div></div>`).join('')}</div></div>`);
}

/* ------------------------------------------------------------ messages */
async function viewMessages() {
  if (uiMsg.conv) return drawConversation();
  const [convs, contacts, reqs] = await Promise.all([api('/api/messages/conversations'), api('/api/messages/contacts'), api('/api/messages/requests')]);
  setContent(`<div class="section-head"><div><h2>Messages</h2><p>Private conversations with other registered users.</p></div></div>
  <div class="grid g2"><div class="card"><h3>Find people</h3><div class="row"><input class="input" id="userSearch" style="flex:1" placeholder="Search username or name…"><button class="btn" data-act="user-search">Search</button></div><div id="userResults" class="list" style="margin-top:12px"></div>
    <h3 style="margin-top:18px">Requests</h3>${reqs.requests.length ? `<div class="list" style="margin-top:10px">${reqs.requests.map((r) => `<div class="item"><div class="grow"><strong>${esc(r.from_key)}</strong><div class="meta">wants to connect</div></div><button class="btn sm pri" data-act="accept-request" data-id="${esc(r.id)}">Accept</button></div>`).join('')}</div>` : '<p class="muted">No pending requests.</p>'}</div>
  <div class="card"><h3>Conversations</h3>${convs.conversations.length ? `<div class="list" style="margin-top:10px">${convs.conversations.map((c) => `<button class="item" data-act="open-conv" data-id="${esc(c.id)}"><div class="grow"><strong>${esc(c.peer_name || c.peer_key)}</strong><div class="meta">${esc(c.last_message || 'No messages yet')} · ${fmtDate(c.last_at)}</div></div>${c.unread ? `<span class="chip on">${c.unread}</span>` : ''}</button>`).join('')}</div>` : empty('chat', 'No conversations', 'Search for a user to start chatting.')}
    <h3 style="margin-top:18px">Contacts</h3>${contacts.contacts.length ? `<div class="list" style="margin-top:10px">${contacts.contacts.map((c) => `<div class="item"><div class="grow"><strong>${esc(c.contact_name || c.contact_key)}</strong><div class="meta">@${esc(c.contact_key)}</div></div><button class="btn sm" data-act="start-chat" data-peer="${esc(c.contact_key)}">Message</button></div>`).join('')}</div>` : '<p class="muted">No contacts yet.</p>'}</div></div>`);
}
async function drawConversation() {
  const id = uiMsg.conv;
  const [convRes, msgRes] = await Promise.all([api('/api/messages/conversations'), api('/api/messages/conversations/' + id + '/messages')]);
  const conv = convRes.conversations.find((c) => c.id === id);
  setContent(`<div class="section-head"><div><h2>${esc(conv?.peer_name || 'Conversation')}</h2><p>@${esc(conv?.peer_key || '')}</p></div><button class="btn" data-act="message-back">Back to messages</button></div>
  <div class="card"><div class="chat" id="msgList">${msgRes.messages.map((m) => `<div class="msg ${m.sender_key === me ? 'me' : ''}"><div class="bubble">${esc(m.text)}</div><small>${fmtClock(m.created)}</small></div>`).join('')}</div>
  <div class="row" style="margin-top:12px"><input class="input" id="msgInput" style="flex:1" placeholder="Write a message…"><button class="btn pri" data-act="send-message">Send</button></div></div>`);
  const list = $('#msgList'); if (list) list.scrollTop = list.scrollHeight;
  if (messageTimer) clearInterval(messageTimer);
  messageTimer = setInterval(async () => {
    try {
      const r = await api('/api/messages/conversations/' + uiMsg.conv + '/messages');
      const el = $('#msgList');
      if (el) { el.innerHTML = r.messages.map((m) => `<div class="msg ${m.sender_key === me ? 'me' : ''}"><div class="bubble">${esc(m.text)}</div><small>${fmtClock(m.created)}</small></div>`).join(''); el.scrollTop = el.scrollHeight; }
    } catch (e) {}
  }, 5000);
}

/* ------------------------------------------------------------ events */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  try {
    switch (a) {
      case 'go': closeModal(); go(el.dataset.route); break;
      case 'go-subject': ui.subject = id; ui.subjectTab = 'overview'; state = await api('/api/state'); location.hash = '#/subject/' + id; break;
      case 'subject-tab': ui.subjectTab = el.dataset.tab; render(); break;
      case 'delete-pdf': await api('/api/pdfs/' + id, { method: 'DELETE' }); toast('PDF removed'); state = null; render(); break;
      case 'logout': await doLogout(); break;
      case 'close-modal': closeModal(); break;
      case 'confirm-yes': closeModal(); if (window.__confirm) await window.__confirm(); break;
      case 'pick-color': { const f = el.closest('form'); f.querySelector('[name=color]').value = el.dataset.color; $$('[data-act=pick-color]', f).forEach((b) => b.classList.remove('pri')); el.classList.add('pri'); break; }
      case 'new-subject': openModal('New subject', subjectForm()); break;
      case 'edit-subject': { const s = subjects.find((x) => x.id === id); openModal('Edit subject', subjectForm(s)); break; }
      case 'delete-subject': {
        const s = subjects.find((x) => x.id === id);
        confirmModal('Delete subject?', `This will also delete all flashcards, reviewers, quizzes and PDFs inside “${s?.name}”. Other subjects are not affected.`, async () => { await api('/api/subjects/' + id, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) }); toast('Subject deleted'); state = null; render(); });
        break;
      }
      case 'generate-for': ui.subject = id; go('reviewer'); break;
      case 'subject-change': break;
      case 'gen-mode': ui.genMode = el.dataset.mode; render(); break;
      case 'toggle-type': { const t = el.dataset.type; ui.types = ui.types.includes(t) ? ui.types.filter((x) => x !== t) : [...ui.types, t]; render(); break; }
      case 'pdf-pick': ui.pdfSelection = $$('[data-act=pdf-pick]:checked').map((x) => x.value); break;
      case 'upload-pdf': await uploadPdf(); break;
      case 'generate': await generate(); break;
      case 'open-reviewer': location.hash = '#/reviewerDetail/' + id; break;
      case 'bookmark': { const on = !(await api('/api/bookmarks')).bookmarks.some((b) => b.item_id === id && b.item_type === el.dataset.type); await post('/api/bookmarks', { type: el.dataset.type, id, on }); toast(on ? 'Bookmarked' : 'Removed bookmark'); break; }
      case 'view-attempt': location.hash = '#/quizResult/' + id; break;
      case 'new-card': openModal('New flashcard', cardForm()); break;
      case 'edit-card': { const { cards } = await api('/api/cards'); openModal('Edit flashcard', cardForm(cards.find((c) => c.id === id))); break; }
      case 'delete-card': await api('/api/cards/' + id, { method: 'DELETE' }); toast('Card deleted'); render(); break;
      case 'toggle-known': await put('/api/cards/' + id, { known: el.dataset.known === '1' }); render(); break;
      case 'study-cards': location.hash = '#/studyCards'; break;
      case 'flip-card': cardSession.flipped = !cardSession.flipped; drawCard(); break;
      case 'prev-card': cardSession.i = Math.max(0, cardSession.i - 1); cardSession.flipped = false; drawCard(); break;
      case 'next-card': cardSession.i = Math.min(cardSession.cards.length - 1, cardSession.i + 1); cardSession.flipped = false; drawCard(); break;
      case 'shuffle-cards': cardSession.cards = shuffle(cardSession.cards); cardSession.i = 0; cardSession.flipped = false; drawCard(); break;
      case 'card-known': await put('/api/cards/' + cardSession.cards[cardSession.i].id, { known: el.dataset.known === '1' }); cardSession.i = Math.min(cardSession.cards.length - 1, cardSession.i + 1); cardSession.flipped = false; drawCard(); break;
      case 'generate-cards': openModal('Generate flashcards', generationForm('cards')); break;
      case 'generate-quiz': openModal('Generate quiz', generationForm('quiz')); break;
      case 'start-quiz': location.hash = '#/takeQuiz/' + id; break;
      case 'review-quiz': { const d = await api('/api/quizzes/' + id + '?review=1'); openModal('Quiz review', `<div class="list">${d.questions.map((q) => `<div class="item"><div class="grow"><strong>${esc(q.question)}</strong><div class="meta">Answer: ${esc(q.answer)}</div><div class="meta">${esc(q.explanation || '')}</div></div></div>`).join('')}</div>`, '', true); break; }
      case 'delete-quiz': await api('/api/quizzes/' + id, { method: 'DELETE' }); toast('Quiz deleted'); render(); break;
      case 'pick': {
        const q = quizSession.questions[quizSession.i];
        if (quizSession.locked[q.id]) { toast('This answer is locked. Continue to the next question.'); break; }
        quizSession.answers[q.id] = el.dataset.value;
        drawQuestion();
        break;
      }
      case 'submit-answer': {
        const q = quizSession.questions[quizSession.i];
        if (quizSession.locked[q.id]) break;
        const typed = $('#textAnswer')?.value;
        if (typed) quizSession.answers[q.id] = typed;
        const given = quizSession.answers[q.id] || '';
        if (!given) { toast('Choose an answer first.'); break; }
        quizSession.locked[q.id] = true;
        drawQuestion();
        try {
          quizSession.checked[q.id] = await post('/api/quizzes/' + quizSession.id + '/check', { questionId: q.id, value: given });
        } catch (err) {
          quizSession.checked[q.id] = { correct: false, answer: '', explanation: err.message };
        }
        drawQuestion();
        break;
      }
      case 'explain-quiz': {
        const q = quizSession.questions.find((x) => x.id === id);
        const checked = quizSession.checked[id] || {};
        const msg = `Explain this quiz question using my study materials.\nQuestion: ${q?.question || ''}\nCorrect answer: ${checked.answer || ''}\nMy answer: ${quizSession.answers[id] || ''}\nReviewer explanation: ${checked.explanation || ''}\nWhy is the correct answer right and why are the other choices wrong?`;
        await showAIPanel('Explain with AI', msg);
        break;
      }
      case 'explain-card': {
        const { cards } = await api('/api/cards');
        const c = cards.find((x) => x.id === id);
        if (!c) break;
        const msg = `Explain this flashcard using my study materials.\nQuestion: ${c.front}\nCorrect answer: ${c.back}\nReviewer explanation: ${c.explanation || ''}\nUse simple English, step by step, with one example.`;
        await showAIPanel('Explain with AI', msg, c.subject_id);
        break;
      }
      case 'copy-ai': { const ok = await copyText(window.__aiReply || ''); toast(ok ? 'Explanation copied.' : 'Could not copy.'); break; }
      case 'next-question': {
        if (quizSession.i + 1 < quizSession.questions.length) { quizSession.i++; drawQuestion(); }
        else { const r = await post('/api/quizzes/' + quizSession.id + '/attempts', { answers: Object.entries(quizSession.answers).map(([questionId, value]) => ({ questionId, value })), seconds: Math.round((Date.now() - quizSession.start) / 1000) }); location.hash = '#/quizResult/' + r.attempt.id; }
        break;
      }
      case 'quick': $$('[data-act=quick]').forEach((b) => b.classList.remove('on')); el.classList.add('on'); $('#chatInput').focus(); break;
      case 'send-chat': await sendChat(); break;
      case 'clear-chat': chatMsgs = []; chatId = ''; drawChat(); break;
      case 'mock-type': { $$('[data-act=mock-type]').forEach((b) => b.classList.remove('on')); el.classList.add('on'); break; }
      case 'mock-create': {
        const subjectIds = $$('.mock-subject:checked').map((x) => x.value);
        const cv = $('#mockCount')?.value, dv = $('#mockDuration')?.value;
        const count = cv === 'custom' ? Number($('#mockCountCustom').value) : Number(cv);
        const duration = dv === 'custom' ? Number($('#mockDurationCustom').value) : Number(dv);
        const types = $$('[data-act=mock-type].on').map((x) => x.dataset.type);
        if (!subjectIds.length) { toast('Select at least one subject.'); break; }
        try {
          const { jobId } = await post('/api/mock/create', { subjectIds, count, types, difficulty: $('#mockDiff').value, durationMinutes: duration });
          const result = await waitJob(jobId, 'Gemini is building your exam');
          toast(`Exam ready with ${result.count} questions`);
          state = null; location.hash = '#/mock';
        } catch (err) { toast(err.message); }
        break;
      }
      case 'mock-start': { const r = await post('/api/mock/exams/' + id + '/start', {}); location.hash = '#/mockTake/' + r.attempt.id; break; }
      case 'resume-exam': location.hash = '#/mockTake/' + id; break;
      case 'mock-retake': { const r = await post('/api/mock/exams/' + id + '/start', {}); location.hash = '#/mockTake/' + r.attempt.id; break; }
      case 'mock-pick': await saveMockAnswer(el.dataset.value); drawMockQuestion(); break;
      case 'mock-flag': { const q = mockSession.questions[mockSession.i]; await saveMockAnswer(undefined, !mockSession.flags.has(q.id)); drawMockQuestion(); break; }
      case 'mock-prev': mockSession.i = Math.max(0, mockSession.i - 1); drawMockQuestion(); break;
      case 'mock-next': mockSession.i = Math.min(mockSession.questions.length - 1, mockSession.i + 1); drawMockQuestion(); break;
      case 'mock-jump': closeModal(); mockSession.i = Number(el.dataset.i); drawMockQuestion(); break;
      case 'mock-review': {
        const s = mockSession;
        openModal('Review before submitting', s.questions.map((q, i) => `<div class="item"><div class="grow"><strong>${i + 1}. ${esc(q.question.slice(0, 90))}</strong><div class="meta">${s.answers[q.id] ? 'Answered' : 'Unanswered'}${s.flags.has(q.id) ? ' · Flagged' : ''}</div></div><button class="btn sm" data-act="mock-jump" data-i="${i}">Go</button></div>`).join(''), '', true);
        break;
      }
      case 'mock-submit': await submitMock(false); break;
      case 'user-search': {
        const q = $('#userSearch')?.value || '';
        const r = await api('/api/users/search?q=' + encodeURIComponent(q));
        uiMsg.users = r.users;
        const box = $('#userResults');
        if (box) box.innerHTML = r.users.length ? r.users.map((u) => `<div class="item"><div class="grow"><strong>${esc(u.displayName)}</strong><div class="meta">@${esc(u.username)}</div></div><div class="row"><button class="btn sm pri" data-act="start-chat" data-peer="${esc(u.username)}">Message</button><button class="btn sm" data-act="request-contact" data-peer="${esc(u.username)}">Request</button></div></div>`).join('') : '<p class="muted">No users found.</p>';
        break;
      }
      case 'start-chat': { const r = await post('/api/messages/conversations', { peer: el.dataset.peer }); uiMsg.conv = r.conversation.id; render(); break; }
      case 'request-contact': await post('/api/messages/requests', { username: el.dataset.peer }); toast('Request sent'); break;
      case 'accept-request': await post('/api/messages/requests/' + id + '/accept', {}); toast('Contact added'); render(); break;
      case 'open-conv': uiMsg.conv = id; render(); break;
      case 'message-back': uiMsg.conv = ''; render(); break;
      case 'send-message': {
        const input = $('#msgInput'), text = input?.value.trim();
        if (!text) break;
        input.value = '';
        await post('/api/messages/conversations/' + uiMsg.conv + '/messages', { text });
        await drawConversation();
        break;
      }
      case 'view-attempt': location.hash = '#/quizResult/' + id; break;
    }
  } catch (err) { toast(err.message || 'Something went wrong'); }
});
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

document.addEventListener('change', async (e) => {
  const el = e.target, a = el.dataset.act;
  try {
    if (a === 'subject-change') { ui.subject = el.value; ui.pdfSelection = []; if (currentRoute === 'studyCards') cardSession = null; await render(); }
    if (a === 'theme-select') { localStorage.setItem('study_theme', el.value); applyTheme(); }
    if (el.id === 'genFile') { const f = el.files[0]; $('#fileInfo').textContent = f ? `${f.name} · ${(f.size / 1024).toFixed(0)} KB` : 'PDFs up to 20 MB.'; }
    if (el.id === 'mockCount') { const c = $('#mockCountCustom'); if (c) c.hidden = el.value !== 'custom'; }
    if (el.id === 'mockDuration') { const c = $('#mockDurationCustom'); if (c) c.hidden = el.value !== 'custom'; }
    if (el.id === 'mockAnswer') await saveMockAnswer(el.value);
    if (el.id === 'userSearch') { const r = await api('/api/users/search?q=' + encodeURIComponent(el.value)); uiMsg.users = r.users; const box = $('#userResults'); if (box) box.innerHTML = r.users.map((u) => `<div class="item"><div class="grow"><strong>${esc(u.displayName)}</strong><div class="meta">@${esc(u.username)}</div></div><button class="btn sm pri" data-act="start-chat" data-peer="${esc(u.username)}">Message</button></div>`).join(''); }
  } catch (err) { toast(err.message); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'subjectSearch') { ui.search = e.target.value; const pos = e.target.selectionStart; viewSubjects().then(() => { const n = $('#subjectSearch'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); } });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'chatInput') { e.preventDefault(); sendChat(); }
  if (e.target.id === 'msgInput') { e.preventDefault(); document.querySelector('[data-act=send-message]')?.click(); }
  if (e.target.id === 'userSearch') { e.preventDefault(); document.querySelector('[data-act=user-search]')?.click(); }
});

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const form = new FormData(f), body = Object.fromEntries(form.entries());
  try {
    if (f.dataset.form === 'subject') {
      const id = f.dataset.id;
      if (id) await put('/api/subjects/' + id, body); else await post('/api/subjects', body);
      closeModal(); toast('Subject saved'); state = null; render();
    }
    if (f.dataset.form === 'card') {
      const id = f.dataset.id, payload = { front: body.front, back: body.back, explanation: body.explanation, subjectId: $('#cardFormSubject')?.value || ui.subject };
      if (id) await put('/api/cards/' + id, payload); else await post('/api/cards', payload);
      closeModal(); toast('Flashcard saved'); render();
    }
    if (f.dataset.form === 'name') { await post('/api/profile/display-name', { name: body.name }); displayName = body.name; renderNav(); toast('Display name updated'); }
    if (f.dataset.form === 'password') { await post('/api/auth/password', { current: body.current, next: body.next }); f.reset(); toast('Password updated'); }
  } catch (err) { toast(err.message); }
});

/* generation forms and actions */
function generationForm(kind) {
  return `<form data-form="generate" data-kind="${kind}">${subjectSelect('genFormSubject')}
    <label class="field"><span>Number of ${kind === 'cards' ? 'flashcards' : 'questions'}</span><input class="input" type="number" name="count" min="3" max="40" value="10"></label>
    ${kind === 'quiz' ? `<label class="field"><span>Difficulty</span><select class="select" name="difficulty">${['easy', 'medium', 'hard', 'mixed'].map((x) => `<option>${x}</option>`).join('')}</select></label>` : ''}
    <label class="field"><span>Extra topic or notes (optional)</span><textarea class="textarea" name="customText"></textarea></label>
    <p class="hint">Your selected subject's uploaded PDFs and reviewers will be used as sources.</p>
    <div class="row end" style="margin-top:16px"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn pri" type="submit">Generate</button></div></form>`;
}
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form=generate]'); if (!f) return;
  e.preventDefault();
  const b = Object.fromEntries(new FormData(f).entries());
  const kind = f.dataset.kind;
  const subjectId = b.subjectId || $('#genFormSubject')?.value || ui.subject;
  const pdfs = (state?.pdfs || []).filter((p) => p.subject_id === subjectId).map((p) => p.id);
  closeModal();
  const endpoint = kind === 'cards' ? '/api/generate/flashcards' : '/api/generate/quiz';
  try {
    const { jobId } = await post(endpoint, { subjectId, pdfIds: pdfs, count: Number(b.count) || 10, difficulty: b.difficulty || 'mixed', types: ['multiple_choice'], customText: b.customText || '' });
    toast('Generation started');
    const result = await waitJob(jobId, kind === 'cards' ? 'Creating flashcards' : 'Writing questions');
    toast(kind === 'cards' ? `Added ${result.count} flashcards` : `Created a quiz with ${result.count} questions`);
    state = null; render();
  } catch (err) { toast(err.message); }
});

async function uploadPdf() {
  const file = $('#genFile')?.files[0];
  if (!file) return toast('Choose a PDF first');
  if (!ui.subject) return toast('Choose a subject first');
  const fd = new FormData(); fd.append('pdf', file); fd.append('subjectId', ui.subject);
  const btn = $('#uploadBtn'); if (btn) btn.disabled = true;
  try {
    const r = await api('/api/materials/pdf', { method: 'POST', body: fd });
    toast('PDF uploaded and ready'); state = null; await loadState(); render();
    if (r.pdfId && !ui.pdfSelection.includes(r.pdfId)) ui.pdfSelection.push(r.pdfId);
  } catch (err) { toast(err.message); }
  finally { if (btn) btn.disabled = false; }
}
async function generate() {
  const subjectId = $('#genSubject')?.value || ui.subject;
  const customText = $('#genNotes')?.value || '';
  const count = Number($('#genCount')?.value) || ui.count;
  const difficulty = $('#genDiff')?.value || ui.difficulty;
  const pdfIds = $$('[data-act=pdf-pick]:checked').map((x) => x.value);
  if (!subjectId) return toast('Choose a subject first');
  const endpoint = ui.genMode === 'practice' ? '/api/generate/practice' : '/api/generate/reviewer';
  const payload = ui.genMode === 'practice'
    ? { subjectId, pdfIds, customText, count, difficulty, types: ui.types }
    : { subjectId, pdfIds, customText, mode: ui.genMode };
  try {
    const { jobId } = await post(endpoint, payload);
    const result = await waitJob(jobId, 'Gemini is studying your material');
    state = null; render();
    if (result.quizId) { toast('Quiz ready'); location.hash = '#/takeQuiz/' + result.quizId; }
    else if (result.reviewerId) { toast('Reviewer ready'); location.hash = '#/reviewerDetail/' + result.reviewerId; }
    else toast('Generation complete');
  } catch (err) { toast(err.message); const b = $('#genProgress'); if (b) { b.hidden = false; b.textContent = err.message; } }
}
async function sendChat() {
  const input = $('#chatInput'); const text = input?.value.trim(); if (!text) return;
  input.value = '';
  chatMsgs.push({ role: 'user', text }); drawChat();
  const quick = $('[data-act=quick].on')?.dataset.q || '';
  const styled = quick ? `[${quick}] ${text}` : text;
  chatMsgs.push({ role: 'ai', text: 'Thinking…' }); drawChat();
  try {
    const r = await post('/api/assistant/chat', { message: styled, subjectId: $('#chatSubject')?.value || ui.subject, pdfIds: ui.pdfSelection, previousInteractionId: chatId });
    chatId = r.interactionId || chatId; chatMsgs[chatMsgs.length - 1] = { role: 'ai', text: r.reply };
  } catch (err) { chatMsgs[chatMsgs.length - 1] = { role: 'ai', text: '⚠️ ' + err.message }; }
  drawChat();
}
async function doLogout() { await post('/api/auth/logout', {}); location.replace('/login'); }

/* ------------------------------------------------------------ init */
async function init() {
  applyTheme();
  $('#menuBtn').addEventListener('click', () => openDrawer(true));
  $('#scrim').addEventListener('click', () => openDrawer(false));
  $('#themeBtn').addEventListener('click', toggleTheme);
  $('#notifyBtn').addEventListener('click', () => go('history'));
  $('#profileBtn').addEventListener('click', () => { const d = $('#profileDrop'); d.hidden = !d.hidden; });
  document.addEventListener('click', (e) => { if (!e.target.closest('.profile-wrap')) $('#profileDrop').hidden = true; });
  window.addEventListener('hashchange', render);
  try {
    const auth = await api('/api/auth/me');
    if (!auth.authenticated) return location.replace('/login');
    me = auth.username || ''; displayName = localStorage.getItem('study_name') || me;
    await loadState();
    const st = $('#netStatus'); st.className = 'net'; st.innerHTML = `<span class="dot ${state?.stats ? 'ok' : 'warn'}"></span><span>${state?.stats ? 'Connected' : 'Limited'}</span>`;
    if (!location.hash) location.hash = '#/dashboard';
    await render();
  } catch (e) { toast(e.message || 'Could not start the app'); }
}
init();
