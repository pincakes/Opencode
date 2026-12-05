/** New study-platform API. All endpoints are authenticated and owner-scoped. */
import { GoogleGenAI } from '@google/genai';
import * as store from './store.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const TYPES = ['multiple_choice', 'true_false', 'identification', 'enumeration'];
const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'];
const MODES = ['complete', 'quick', 'detailed', 'practice'];

function cleanText(raw) {
  let s = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
  s = s.replace(/\\ce\{([^{}]*)\}/g, '$1').replace(/\\(?:text|mathrm|textrm|mathbf|operatorname|mbox)\{([^{}]*)\}/g, '$1');
  const symbols = [['\\times', '×'], ['\\rightarrow', '→'], ['\\to', '→'], ['\\cdot', '·'], ['\\left', ''], ['\\right', ''], ['\\,', ' '], ['\\;', ' ']];
  for (const [a, b] of symbols) s = s.split(a).join(b);
  s = s.replace(/\^\{([^{}]*)\}/g, '$1').replace(/_\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\[A-Za-z]+/g, '').replace(/\$\$/g, '').replace(/\$/g, '');
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '• ');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/\*([^*\n]+)\*/g, '$1').replace(/`([^`\n]+)`/g, '$1');
  return s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}
function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function isCorrect(q, given) {
  const n = norm(given);
  if (!n) return false;
  const a = norm(q.answer);
  if (n === a) return true;
  if (q.type === 'true_false') {
    if (a.startsWith('t') && n === 'true') return true;
    if (a.startsWith('f') && n === 'false') return true;
  }
  const options = Array.isArray(q.options_json) ? q.options_json : [];
  if (options.length) {
    const exact = options.find((o) => norm(o) === a);
    if (exact && norm(exact) === n) return true;
    const contains = options.find((o) => a && norm(o).includes(a));
    if (contains && norm(contains) === n) return true;
  }
  return false;
}
function str(v, max = 4000) { return cleanText(typeof v === 'string' ? v.slice(0, max) : ''); }
function arr(v, max = 30) { return Array.isArray(v) ? v.slice(0, max).map((x) => str(x, 600)).filter(Boolean) : []; }
function parseJSON(text) {
  let s = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.search(/[[{]/);
  if (start < 0) throw new Error('No JSON found');
  const openChar = s[start], closeChar = openChar === '[' ? ']' : '}';
  const end = s.lastIndexOf(closeChar);
  if (end <= start) throw new Error('Incomplete JSON');
  const value = JSON.parse(s.slice(start, end + 1));
  return value;
}

async function geminiJSON(ai, model, input, system, maxTokens, mapError) {
  try {
    const res = await ai.interactions.create({ model, input, system_instruction: system, generation_config: { max_output_tokens: maxTokens } });
    const text = res.output_text || '';
    if (!text.trim()) throw new Error('Empty response');
    return { value: parseJSON(text), interactionId: res.id || '' };
  } catch (e) {
    if (e instanceof SyntaxError || /JSON found|Incomplete JSON/.test(e.message)) {
      throw { code: 'BAD_FORMAT', message: 'Gemini returned an invalid format. Please retry.' };
    }
    const mapped = mapError(e);
    throw { code: mapped.code, message: mapped.message };
  }
}

async function sourceBlocks(owner, body) {
  const blocks = [];
  const names = [];
  for (const id of (Array.isArray(body.pdfIds) ? body.pdfIds : []).slice(0, 8)) {
    const pdf = await store.get('rv_pdfs', String(id), owner);
    if (pdf?.uri) { blocks.push({ type: 'document', uri: pdf.uri, mime_type: 'application/pdf' }); names.push(pdf.name); }
  }
  for (const id of (Array.isArray(body.reviewerIds) ? body.reviewerIds : []).slice(0, 8)) {
    const r = await store.get('rv_reviewers', String(id), owner);
    if (!r) continue;
    const topics = (await store.list('rv_topics', owner)).filter((t) => t.reviewer_id === r.id);
    const text = [r.title, r.summary, ...topics.flatMap((t) => [t.heading, t.content, ...(t.terms || []).map((x) => `${x.term}: ${x.definition}`), ...(t.keyPoints || []), ...(t.formulas || [])])].join('\n');
    if (text.trim()) { blocks.push({ type: 'text', text: `--- Reviewer: ${r.title} ---\n${text}\n--- End reviewer ---` }); names.push(r.title); }
  }
  if (body.subjectId) {
    const subject = await store.get('rv_subjects', String(body.subjectId), owner);
    if (subject) blocks.push({ type: 'text', text: `Subject: ${subject.name}. ${subject.description || ''}` });
  }
  const custom = typeof body.customText === 'string' ? body.customText.slice(0, 30000).trim() : '';
  if (custom) blocks.push({ type: 'text', text: `--- Study notes ---\n${custom}\n--- End study notes ---` });
  if (!blocks.length) throw { code: 'NO_SOURCE', message: 'Choose a PDF, reviewer, subject, or paste notes first.' };
  return { blocks, names };
}

export function registerApi(app, opts) {
  const { ai, MODEL, fail, mapGeminiError, rateLimit, requireAuth } = opts;
  if (!ai) return;

  const ownerOf = (req) => String(req.user || '').toLowerCase();

  app.get('/api/state', requireAuth, async (req, res) => {
    try {
      const owner = ownerOf(req);
      await store.ensureSeed(owner);
      const [stats, subjects, pdfs, reviewers, attempts] = await Promise.all([
        store.stats(owner), store.list('rv_subjects', owner), store.list('rv_pdfs', owner),
        store.list('rv_reviewers', owner), store.list('rv_attempts', owner),
      ]);
      const displayName = await store.metaGet(owner, 'displayName');
      res.json({ user: req.user, displayName: displayName || req.user, stats, subjects, pdfs, reviewers: reviewers.slice(0, 8), attempts: attempts.slice(0, 8) });
    } catch (e) { console.error('[api] state:', e.message); fail(res, 500, 'SERVER_ERROR', 'Could not load your dashboard.'); }
  });

  /* ---------------------------------------------------------- subjects */
  app.get('/api/subjects', requireAuth, async (req, res) => {
    try {
      const owner = ownerOf(req); await store.ensureSeed(owner);
      res.json({ subjects: (await store.list('rv_subjects', owner)).sort((a, b) => a.created - b.created) });
    } catch (e) { fail(res, 500, 'SERVER_ERROR', 'Could not load subjects.'); }
  });
  app.post('/api/subjects', requireAuth, async (req, res) => {
    const name = str(req.body?.name, 80);
    if (!name) return fail(res, 400, 'INVALID_REQUEST', 'Enter a subject name.');
    const owner = ownerOf(req), now = Date.now();
    const row = await store.insert('rv_subjects', {
      id: uid(), owner_key: owner, name, description: str(req.body?.description, 400),
      color: /^#[0-9a-f]{6}$/i.test(req.body?.color || '') ? req.body.color : '#0f766e',
      icon: str(req.body?.icon, 30) || 'book', created: now, updated: now,
    });
    await store.activity(owner, 'subject', `Created subject ${name}`);
    res.json({ subject: row });
  });
  app.put('/api/subjects/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), id = req.params.id;
    if (!(await store.get('rv_subjects', id, owner))) return fail(res, 404, 'NOT_FOUND', 'Subject not found.');
    const patch = { updated: Date.now() };
    if (req.body?.name !== undefined) { const n = str(req.body.name, 80); if (!n) return fail(res, 400, 'INVALID_REQUEST', 'Name cannot be empty.'); patch.name = n; }
    if (req.body?.description !== undefined) patch.description = str(req.body.description, 400);
    if (req.body?.color !== undefined && /^#[0-9a-f]{6}$/i.test(req.body.color)) patch.color = req.body.color;
    if (req.body?.icon !== undefined) patch.icon = str(req.body.icon, 30);
    res.json({ subject: await store.update('rv_subjects', id, owner, patch) });
  });
  app.delete('/api/subjects/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), id = req.params.id;
    const subject = await store.get('rv_subjects', id, owner);
    if (!subject) return fail(res, 404, 'NOT_FOUND', 'Subject not found.');
    if (req.body?.confirm !== true) return fail(res, 400, 'CONFIRM_REQUIRED', 'Confirm deletion before proceeding.');
    const counts = {
      flashcards: (await store.list('rv_cards', owner)).filter((x) => x.subject_id === id).length,
      reviewers: (await store.list('rv_reviewers', owner)).filter((x) => x.subject_id === id).length,
      quizzes: (await store.list('rv_quizzes', owner)).filter((x) => x.subject_id === id).length,
      pdfs: (await store.list('rv_pdfs', owner)).filter((x) => x.subject_id === id).length,
    };
    await store.remove('rv_subjects', id, owner);
    for (const table of ['rv_cards', 'rv_reviewers', 'rv_quizzes', 'rv_pdfs', 'rv_attempts']) await store.removeWhere(table, owner, 'subject_id', id);
    const reviewerIds = new Set((await store.list('rv_reviewers', owner)).map((r) => r.id));
    for (const t of await store.list('rv_topics', owner)) if (!reviewerIds.has(t.reviewer_id)) await store.remove('rv_topics', t.id, owner);
    await store.activity(owner, 'subject', `Deleted subject ${subject.name} and its materials`);
    res.json({ ok: true, deleted: counts });
  });

  /* ------------------------------------------------------------- PDFs */
  app.get('/api/pdfs', requireAuth, async (req, res) => res.json({ pdfs: await store.list('rv_pdfs', ownerOf(req)) }));
  app.delete('/api/pdfs/:id', requireAuth, async (req, res) => {
    const ok = await store.remove('rv_pdfs', req.params.id, ownerOf(req));
    res.json({ ok });
  });

  /* -------------------------------------------------------- reviewers */
  app.get('/api/reviewers', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    let rows = await store.list('rv_reviewers', owner);
    if (req.query.subjectId) rows = rows.filter((r) => r.subject_id === req.query.subjectId);
    res.json({ reviewers: rows });
  });
  app.get('/api/reviewers/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    const r = await store.get('rv_reviewers', req.params.id, owner);
    if (!r) return fail(res, 404, 'NOT_FOUND', 'Reviewer not found.');
    const topics = (await store.list('rv_topics', owner)).filter((t) => t.reviewer_id === r.id).sort((a, b) => a.position - b.position);
    res.json({ reviewer: r, topics });
  });
  app.delete('/api/reviewers/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), id = req.params.id;
    if (!(await store.get('rv_reviewers', id, owner))) return fail(res, 404, 'NOT_FOUND', 'Reviewer not found.');
    await store.remove('rv_reviewers', id, owner);
    await store.removeWhere('rv_topics', owner, 'reviewer_id', id);
    res.json({ ok: true });
  });

  /* ----------------------------------------------------------- cards */
  app.get('/api/cards', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    let rows = await store.list('rv_cards', owner);
    if (req.query.subjectId) rows = rows.filter((c) => c.subject_id === req.query.subjectId);
    res.json({ cards: rows });
  });
  app.post('/api/cards', requireAuth, async (req, res) => {
    const owner = ownerOf(req), front = str(req.body?.front, 1000), back = str(req.body?.back, 2000);
    const subject = await store.get('rv_subjects', String(req.body?.subjectId || ''), owner);
    if (!subject || !front || !back) return fail(res, 400, 'INVALID_REQUEST', 'Choose a subject and enter both sides of the card.');
    const now = Date.now();
    const card = await store.insert('rv_cards', { id: uid(), owner_key: owner, subject_id: subject.id, front, back, explanation: str(req.body?.explanation, 2000), known: 0, created: now, updated: now });
    res.json({ card });
  });
  app.put('/api/cards/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), id = req.params.id;
    if (!(await store.get('rv_cards', id, owner))) return fail(res, 404, 'NOT_FOUND', 'Card not found.');
    const patch = { updated: Date.now() };
    if (req.body?.front !== undefined) patch.front = str(req.body.front, 1000);
    if (req.body?.back !== undefined) patch.back = str(req.body.back, 2000);
    if (req.body?.explanation !== undefined) patch.explanation = str(req.body.explanation, 2000);
    if (typeof req.body?.known === 'boolean') patch.known = req.body.known ? 1 : 0;
    res.json({ card: await store.update('rv_cards', id, owner, patch) });
  });
  app.delete('/api/cards/:id', requireAuth, async (req, res) => {
    res.json({ ok: await store.remove('rv_cards', req.params.id, ownerOf(req)) });
  });

  /* ----------------------------------------------------------- quizzes */
  app.get('/api/quizzes', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    let rows = await store.list('rv_quizzes', owner);
    if (req.query.subjectId) rows = rows.filter((q) => q.subject_id === req.query.subjectId);
    res.json({ quizzes: rows });
  });
  app.get('/api/quizzes/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    const q = await store.get('rv_quizzes', req.params.id, owner);
    if (!q) return fail(res, 404, 'NOT_FOUND', 'Quiz not found.');
    const questions = (await store.list('rv_questions', owner)).filter((x) => x.quiz_id === q.id).sort((a, b) => a.position - b.position);
    const review = req.query.review === '1';
    res.json({ quiz: q, questions: questions.map((x) => review ? x : { id: x.id, type: x.type, question: x.question, options_json: x.options_json }) });
  });
  app.delete('/api/quizzes/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), id = req.params.id;
    if (!(await store.get('rv_quizzes', id, owner))) return fail(res, 404, 'NOT_FOUND', 'Quiz not found.');
    await store.remove('rv_quizzes', id, owner);
    await store.removeWhere('rv_questions', owner, 'quiz_id', id);
    res.json({ ok: true });
  });
  app.post('/api/quizzes/:id/check', requireAuth, async (req, res) => {
    const owner = ownerOf(req), quiz = await store.get('rv_quizzes', req.params.id, owner);
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found.');
    const q = (await store.list('rv_questions', owner)).find((x) => x.id === String(req.body?.questionId || '') && x.quiz_id === quiz.id);
    if (!q) return fail(res, 404, 'NOT_FOUND', 'Question not found.');
    const given = str(req.body?.value, 1000);
    res.json({ correct: isCorrect(q, given), answer: q.answer, explanation: q.explanation, options: q.options_json });
  });

  app.post('/api/quizzes/:id/attempts', requireAuth, async (req, res) => {
    const owner = ownerOf(req), quiz = await store.get('rv_quizzes', req.params.id, owner);
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found.');
    const questions = (await store.list('rv_questions', owner)).filter((x) => x.quiz_id === quiz.id).sort((a, b) => a.position - b.position);
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    let correct = 0;
    const now = Date.now();
    const attempt = await store.insert('rv_attempts', { id: uid(), owner_key: owner, quiz_id: quiz.id, subject_id: quiz.subject_id, score: 0, total: questions.length, correct: 0, seconds: Math.max(0, Math.min(86400, Number(req.body?.seconds) || 0)), created: now });
    for (const q of questions) {
      const given = str(answers.find((a) => a && a.questionId === q.id)?.value, 1000);
      const ok = isCorrect(q, given);
      if (ok) correct++;
      await store.insert('rv_answers', { id: uid(), owner_key: owner, attempt_id: attempt.id, question_id: q.id, given, correct: ok ? 1 : 0, created: now });
    }
    await store.update('rv_attempts', attempt.id, owner, { score: correct, correct });
    await store.activity(owner, 'quiz', `Scored ${correct}/${questions.length} on ${quiz.title}`);
    res.json({ attempt: { ...attempt, score: correct, correct } });
  });
  app.get('/api/attempts', requireAuth, async (req, res) => res.json({ attempts: await store.list('rv_attempts', ownerOf(req)) }));
  app.get('/api/attempts/:id', requireAuth, async (req, res) => {
    const owner = ownerOf(req), a = await store.get('rv_attempts', req.params.id, owner);
    if (!a) return fail(res, 404, 'NOT_FOUND', 'Attempt not found.');
    const answers = (await store.list('rv_answers', owner)).filter((x) => x.attempt_id === a.id);
    const questions = await store.list('rv_questions', owner);
    const quiz = await store.get('rv_quizzes', a.quiz_id, owner);
    res.json({ attempt: a, quiz, items: answers.map((ans) => ({ ...ans, question: questions.find((q) => q.id === ans.question_id) })) });
  });
  app.get('/api/history', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    const [attempts, activity] = await Promise.all([store.list('rv_attempts', owner), store.list('rv_activity', owner)]);
    res.json({ attempts, activity });
  });
  app.get('/api/mistakes', requireAuth, async (req, res) => {
    const owner = ownerOf(req);
    const answers = (await store.list('rv_answers', owner)).filter((x) => !x.correct);
    const questions = await store.list('rv_questions', owner);
    const attempts = await store.list('rv_attempts', owner);
    res.json({ mistakes: answers.map((a) => ({ ...a, question: questions.find((q) => q.id === a.question_id), attempt: attempts.find((t) => t.id === a.attempt_id) })).filter((x) => x.question) });
  });

  /* -------------------------------------------------------- bookmarks */
  app.get('/api/bookmarks', requireAuth, async (req, res) => res.json({ bookmarks: await store.list('rv_bookmarks', ownerOf(req)) }));
  app.post('/api/bookmarks', requireAuth, async (req, res) => {
    const type = String(req.body?.type || '');
    if (!['reviewer', 'card', 'quiz'].includes(type)) return fail(res, 400, 'INVALID_REQUEST', 'Invalid bookmark type.');
    await store.bookmark(ownerOf(req), type, String(req.body?.id || ''), req.body?.on !== false);
    res.json({ ok: true });
  });

  /* ---------------------------------------------------------- profile */
  app.post('/api/profile/display-name', requireAuth, async (req, res) => {
    const name = str(req.body?.name, 60);
    if (!name) return fail(res, 400, 'INVALID_REQUEST', 'Enter a display name.');
    await store.metaSet(ownerOf(req), 'displayName', name);
    res.json({ ok: true, name });
  });

  /* -------------------------------------------------------- generation */
  async function startJob(req, res, type, payload, runner) {
    const owner = ownerOf(req), id = uid(), now = Date.now();
    await store.insert('rv_jobs', { id, owner_key: owner, type, status: 'running', progress: 10, result_json: null, error: '', created: now, updated: now });
    res.json({ jobId: id });
    setImmediate(async () => {
      const progress = async (p, text) => {
        await store.update('rv_jobs', id, owner, { progress: p, status: text || 'running', updated: Date.now() });
      };
      try {
        await progress(25, 'reading');
        const result = await runner(progress);
        await progress(90, 'saving');
        await store.update('rv_jobs', id, owner, { status: 'done', progress: 100, result_json: JSON.stringify(result), updated: Date.now() });
        await store.activity(owner, 'generate', `Generated ${type.replace('_', ' ')}`);
      } catch (e) {
        console.error('[api] job failed:', e?.code || '', e?.message || e);
        await store.update('rv_jobs', id, owner, { status: 'error', error: e?.message || 'Generation failed.', updated: Date.now() });
      }
    });
  }
  app.get('/api/jobs/:id', requireAuth, async (req, res) => {
    const job = await store.get('rv_jobs', req.params.id, ownerOf(req));
    if (!job) return fail(res, 404, 'NOT_FOUND', 'Job not found.');
    if (job.result_json) {
      if (typeof job.result_json === 'string') { try { job.result = JSON.parse(job.result_json); } catch (e) {} }
      else job.result = job.result_json;
      delete job.result_json;
    }
    res.json({ job });
  });

  const SYSTEM_GENERATE = 'You produce ONLY valid JSON. No markdown, no code fences, no commentary. Preserve the source wording and never invent facts not supported by the supplied material. If the source is insufficient, say so inside the content.';

  app.post('/api/generate/reviewer', rateLimit, requireAuth, async (req, res) => {
    const mode = MODES.includes(req.body?.mode) ? req.body.mode : 'complete';
    const subject = await store.get('rv_subjects', String(req.body?.subjectId || ''), ownerOf(req));
    if (!subject) return fail(res, 400, 'INVALID_REQUEST', 'Choose a subject first.');
    let source;
    try { source = await sourceBlocks(ownerOf(req), req.body); }
    catch (e) { return fail(res, 400, e.code || 'INVALID_REQUEST', e.message); }
    await startJob(req, res, 'reviewer', {}, async (progress) => {
      const detail = mode === 'quick' ? 'short, concise last-minute notes with only the most important points.' : mode === 'detailed' ? 'comprehensive topic-by-topic breakdown with all important details and examples supported by the source.' : 'well-organised topic summaries with definitions, key concepts, facts, formulas and examples.';
      const instruction = `Create a ${mode} reviewer for the subject "${subject.name}" using ONLY the supplied material. ${detail}\nReturn JSON exactly as: {"title":"...","summary":"...","sections":[{"heading":"...","content":"...","terms":[{"term":"...","definition":"..."}],"keyPoints":["..."],"formulas":["..."],"examples":["..."]}]}. Use 4-14 sections. Plain text only, no Markdown or LaTeX.`;
      await progress(45, 'generating');
      const { value } = await geminiJSON(ai, MODEL, [...source.blocks, { type: 'text', text: instruction }], SYSTEM_GENERATE, 12000, mapGeminiError);
      if (!value || !Array.isArray(value.sections)) throw { code: 'BAD_FORMAT', message: 'Gemini returned no reviewer sections. Try again.' };
      const owner = ownerOf(req), now = Date.now();
      const reviewer = await store.insert('rv_reviewers', { id: uid(), owner_key: owner, subject_id: subject.id, title: str(value.title, 160) || `${subject.name} reviewer`, mode, source_name: (source.names[0] || 'Study material').slice(0, 120), summary: str(value.summary, 4000), created: now });
      let i = 0;
      for (const sec of value.sections.slice(0, 30)) {
        await store.insert('rv_topics', {
          id: uid(), owner_key: owner, reviewer_id: reviewer.id, heading: str(sec.heading, 200) || `Topic ${i + 1}`,
          content: str(sec.content, 8000), terms_json: (Array.isArray(sec.terms) ? sec.terms : []).slice(0, 20).map((t) => ({ term: str(t?.term, 200), definition: str(t?.definition, 800) })).filter((t) => t.term),
          points_json: arr(sec.keyPoints), formulas_json: arr(sec.formulas), examples_json: arr(sec.examples), position: i++,
        });
      }
      return { reviewerId: reviewer.id, sections: i };
    });
  });

  async function questionJob(req, res, kind) {
    const subject = await store.get('rv_subjects', String(req.body?.subjectId || ''), ownerOf(req));
    if (!subject) return fail(res, 400, 'INVALID_REQUEST', 'Choose a subject first.');
    let source;
    try { source = await sourceBlocks(ownerOf(req), req.body); }
    catch (e) { return fail(res, 400, e.code || 'INVALID_REQUEST', e.message); }
    const count = Math.max(3, Math.min(40, Number(req.body?.count) || 10));
    const difficulty = DIFFICULTIES.includes(req.body?.difficulty) ? req.body.difficulty : 'mixed';
    await startJob(req, res, kind, {}, async (progress) => {
      const isQuiz = kind === 'quiz';
      const types = isQuiz ? (Array.isArray(req.body?.types) ? req.body.types.filter((t) => TYPES.includes(t)) : ['multiple_choice']) : [];
      const format = isQuiz
        ? `{"questions":[{"type":"${types[0] || 'multiple_choice'}","question":"...","options":["A","B","C","D"],"answer":"...","explanation":"..."}]}`
        : `{"cards":[{"front":"...","back":"...","explanation":"..."}]}`;
      const instruction = isQuiz
        ? `Generate ${count} ${difficulty} questions for "${subject.name}" using ONLY the supplied material. Allowed types: ${types.join(', ') || 'multiple_choice'}. For multiple_choice give exactly 4 options and an answer that matches one option exactly. For true_false use options ["True","False"]. Include a short explanation. Return JSON exactly as ${format}. Plain text only.`
        : `Generate ${count} flashcards for "${subject.name}" using ONLY the supplied material. Front = a question, term or concept. Back = the correct answer. Explanation = a concise explanation. Return JSON exactly as ${format}. Plain text only.`;
      await progress(45, 'generating');
      const { value } = await geminiJSON(ai, MODEL, [...source.blocks, { type: 'text', text: instruction }], SYSTEM_GENERATE, 12000, mapGeminiError);
      const owner = ownerOf(req), now = Date.now();
      const seen = new Set((await store.list(isQuiz ? 'rv_questions' : 'rv_cards', owner)).map((x) => norm(x.question || x.front)));
      let saved = 0;
      if (isQuiz) {
        const quiz = await store.insert('rv_quizzes', { id: uid(), owner_key: owner, subject_id: subject.id, title: `${subject.name} quiz (${difficulty})`, source_name: (source.names[0] || 'Study material').slice(0, 120), question_count: 0, created: now });
        for (const q of (Array.isArray(value.questions) ? value.questions : []).slice(0, count)) {
          const question = str(q.question, 1200), answer = str(q.answer, 800);
          const key = norm(question);
          if (!question || !answer || seen.has(key)) continue;
          seen.add(key);
          const type = types.includes(q.type) ? q.type : (types[0] || 'multiple_choice');
          const options = arr(q.options, 6);
          // Store the exact option text as the answer so scoring matches what the student sees.
          const exact = options.find((o) => norm(o) === norm(answer));
          const finalAnswer = exact || answer;
          await store.insert('rv_questions', { id: uid(), owner_key: owner, quiz_id: quiz.id, type, question, options_json: options, answer: finalAnswer, explanation: str(q.explanation, 2000), position: saved });
          saved++;
        }
        await store.update('rv_quizzes', quiz.id, owner, { question_count: saved });
        if (!saved) throw { code: 'EMPTY_RESULT', message: 'No valid new questions were generated. Try again.' };
        return { quizId: quiz.id, count: saved };
      }
      for (const c of (Array.isArray(value.cards) ? value.cards : []).slice(0, count)) {
        const front = str(c.front, 1000), back = str(c.back, 2000), key = norm(front);
        if (!front || !back || seen.has(key)) continue;
        seen.add(key);
        await store.insert('rv_cards', { id: uid(), owner_key: owner, subject_id: subject.id, front, back, explanation: str(c.explanation, 2000), known: 0, created: now, updated: now });
        saved++;
      }
      if (!saved) throw { code: 'EMPTY_RESULT', message: 'No valid new flashcards were generated. Try again.' };
      return { count: saved };
    });
  }
  app.post('/api/generate/quiz', rateLimit, requireAuth, (req, res) => questionJob(req, res, 'quiz'));
  app.post('/api/generate/flashcards', rateLimit, requireAuth, (req, res) => questionJob(req, res, 'flashcards'));
  app.post('/api/generate/practice', rateLimit, requireAuth, (req, res) => questionJob(req, res, 'quiz'));

  /* --------------------------------------------------- study assistant */
  app.post('/api/assistant/chat', rateLimit, requireAuth, async (req, res) => {
    const message = str(req.body?.message, 8000);
    if (!message) return fail(res, 400, 'INVALID_REQUEST', 'Type a question first.');
    const owner = ownerOf(req);
    const blocks = [];
    if (req.body?.subjectId) {
      const subject = await store.get('rv_subjects', String(req.body.subjectId), owner);
      if (subject) blocks.push({ type: 'text', text: `Selected subject: ${subject.name}. ${subject.description || ''}` });
      const reviewers = (await store.list('rv_reviewers', owner)).filter((r) => r.subject_id === req.body.subjectId).slice(0, 3);
      for (const r of reviewers) {
        const topics = (await store.list('rv_topics', owner)).filter((t) => t.reviewer_id === r.id).slice(0, 8);
        blocks.push({ type: 'text', text: `Reviewer: ${r.title}\n${r.summary}\n${topics.map((t) => `${t.heading}: ${t.content}`).join('\n')}`.slice(0, 18000) });
      }
    }
    for (const id of (Array.isArray(req.body?.pdfIds) ? req.body.pdfIds : []).slice(0, 5)) {
      const pdf = await store.get('rv_pdfs', String(id), owner);
      if (pdf?.uri) blocks.push({ type: 'document', uri: pdf.uri, mime_type: 'application/pdf' });
    }
    const instruction = `Answer the student's question. Treat the selected subject, reviewers and PDFs as the authoritative source. If the source does not contain the answer, say so clearly. Use simple English, short paragraphs, no Markdown and no LaTeX.\n\nStudent: ${message}`;
    blocks.push({ type: 'text', text: instruction });
    const params = { model: MODEL, input: blocks, system_instruction: 'You are a patient exam tutor. Plain text only. Ground every answer in the supplied materials.', generation_config: { max_output_tokens: 1800 } };
    if (req.body?.previousInteractionId && /^[A-Za-z0-9_-]{1,200}$/.test(req.body.previousInteractionId)) params.previous_interaction_id = req.body.previousInteractionId;
    try {
      const result = await ai.interactions.create(params);
      const text = (result.output_text || '').trim();
      if (!text) return fail(res, 502, 'EMPTY_REPLY', 'Gemini returned an empty answer. Please retry.');
      await store.activity(owner, 'chat', 'Asked the AI study assistant');
      res.json({ reply: cleanText(text), interactionId: result.id || '' });
    } catch (e) {
      const mapped = mapGeminiError(e);
      fail(res, mapped.status, mapped.code, mapped.message);
    }
  });
}
