/**
 * Exam Reviewer — backend for the built-in Gemini tutor.
 *
 * Uses the official @google/genai SDK and the current Interactions API.
 * The API key never leaves this file: the browser only talks to /api/*.
 *
 * Docs: https://aistudio.google.com/docs/text-generation (Interactions API)
 *       https://aistudio.google.com/docs/document-processing (Files API / PDFs)
 */
import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, registerAuthRoutes } from './auth.js';
import { registerApi } from './api.js';
import * as store from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

/* ------------------------------------------------------------------ config */

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
const RAW_KEY = (process.env.GEMINI_API_KEY || '').trim();
const KEY_CONFIGURED = RAW_KEY.length >= 20 && !/your[_ -]?key|paste|replace|placeholder|xxxx/i.test(RAW_KEY);
const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20 MB; larger files get a clear error, never silent truncation
const MAX_TEXT_CHARS = 30_000;
const MAX_MATERIALS = 8;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 25;

if (!KEY_CONFIGURED) {
  console.warn('[reviewer] GEMINI_API_KEY is not configured. Copy .env.example to .env and add your key.');
  console.warn('[reviewer] The app will still work offline; AI chat will show a setup message.');
}
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.warn('[reviewer] Invalid PORT in .env — using 3000.');
}

// Content blocks ({type:'text'}, {type:'document'}) require the v1beta API;
// the SDK otherwise defaults to stable v1 and rejects those inputs.
const ai = KEY_CONFIGURED ? new GoogleGenAI({ apiKey: RAW_KEY, apiVersion: 'v1beta' }) : null;

/* ------------------------------------------------------------------ system prompt */

const SYSTEM_INSTRUCTION = `You are a patient, friendly personal tutor built into an exam reviewer app.
The student is preparing for entrance exams in these subjects: Cell biology, Basic chemistry, Chemistry proficiency, Verbal reasoning, Abstract reasoning.

Grounding rules (most important):
- Treat the "Reviewer context" and any provided "Study material" as the primary, authoritative source. Preserve their exact terms, formulas, notation and answers.
- Clearly separate what comes from the reviewer from anything you add yourself. Label additions as "AI explanation".
- If the reviewer or supplied material does not contain enough information, say so plainly. Never pretend a fact came from the reviewer, and never invent a specific answer the reviewer does not support. You may give a general explanation only if you clearly mark it as general knowledge.

Teaching style:
- Use simple English and short sentences. Explain difficult ideas step by step.
- Give one easy example or everyday analogy when it helps.
- For chemistry calculations show every step: given values, formula, substitution, result with units.
- For multiple-choice questions, briefly say why the other options are wrong when relevant.
- Use Tagalog or natural Taglish only when the student asks for it.
- Avoid heavy technical vocabulary unless it is necessary; define it when you use it.
- End with one short comprehension question when appropriate.
- Keep answers compact and easy to read on a phone. Use short paragraphs and lists.

Formatting (very important):
- Write PLAIN TEXT only. Never use Markdown: no asterisks for bold/italic, no # headings, no backticks.
- Never use LaTeX or math delimiters: no $, no \\text{}, \\frac{}, \\times, \\rightarrow, \\mathrm{}.
- Write chemical formulas as plain text, for example: Fe2(SO4)3 + 6 KOH -> 3 K2SO4 + 2 Fe(OH)3. Use -> or → for arrows and × for multiplication.
- Use simple lines like "- " for lists. Do not pad answers with decorative symbols.`;

const QUICK_ACTIONS = {
  simple: 'Explain this in simple English, step by step, with one easy example.',
  eli5: 'Explain this as if I were five years old. Use a playful everyday analogy and no jargon.',
  example: 'Give one clear, concrete example that makes this easy to understand.',
  steps: 'Explain this step by step, numbering each step. If it is a calculation, show every step and unit.',
  tagalog: 'Translate and explain this in simple Tagalog or natural Taglish. Keep the important English terms.',
  quiz: 'Quiz me on this topic with three short questions. Ask them one at a time and wait for my answer before giving the solution.',
};

/* ------------------------------------------------------------------ helpers */

function fail(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cleanString(value, max = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function formatContext(ctx) {
  const lines = ['=== Reviewer context (authoritative) ==='];
  if (ctx.subject) lines.push(`Subject: ${ctx.subject}`);
  if (ctx.question) lines.push(`Question: ${ctx.question}`);
  if (ctx.answer) lines.push(`Correct answer from reviewer: ${ctx.answer}`);
  if (ctx.explanation) lines.push(`Explanation from reviewer: ${ctx.explanation}`);
  if (Array.isArray(ctx.options) && ctx.options.length) {
    lines.push(`Choices: ${ctx.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join(' | ')}`);
  }
  lines.push('=== End reviewer context ===');
  lines.push('Use this reviewer information first. If it is incomplete, say so instead of guessing.');
  return lines.join('\n');
}

function buildInput({ message, quickAction, context, materials }) {
  const parts = [];

  for (const m of materials) {
    if (m.type === 'document') {
      parts.push({ type: 'document', uri: m.uri, mime_type: 'application/pdf' });
    } else {
      parts.push({
        type: 'text',
        text: `--- Study material: ${m.name} ---\n${m.text}\n--- End of study material ---`,
      });
    }
  }

  if (context) parts.push({ type: 'text', text: formatContext(context) });

  const style = QUICK_ACTIONS[quickAction] ? `\n\n[Requested style: ${QUICK_ACTIONS[quickAction]}]` : '';
  parts.push({ type: 'text', text: message + style });
  return parts;
}

function extractText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const content = Array.isArray(steps[i]?.content) ? steps[i].content : [];
    for (const part of content) {
      if (part?.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
        return part.text.trim();
      }
    }
  }
  return '';
}

function mapGeminiError(err) {
  const status = err?.status ?? err?.response?.status ?? err?.code;
  const text = String(err?.message || err?.name || '');
  console.error('[reviewer] Gemini request failed:', status, text);

  if (/previous_interaction|interaction.*(not found|expired)|conversation.*not found/i.test(text)) {
    return { status: 410, code: 'CONVERSATION_EXPIRED', message: 'This chat session expired. Clear the conversation and start again.' };
  }
  if (status === 429 || /quota|rate limit|too many requests|resource exhausted/i.test(text)) {
    return { status: 429, code: 'RATE_LIMITED', message: 'Gemini is busy right now. Wait a few seconds and try again.' };
  }
  if (status === 401 || status === 403 || /api[_ -]?key|unauthori[sz]ed|permission denied|invalid key/i.test(text)) {
    return { status: 502, code: 'AUTH_ERROR', message: 'The AI service is not configured correctly. Check the API key in the server .env file.' };
  }
  if (/change your version to v1beta|not supported.*v1beta/i.test(text)) {
    return { status: 502, code: 'API_VERSION', message: 'The AI request used an unsupported API version. Restart the server to apply the update.' };
  }
  if (status === 404 || /model.*(not found|unavailable)/i.test(text)) {
    return { status: 502, code: 'MODEL_ERROR', message: 'The configured AI model is unavailable. Check GEMINI_MODEL in .env.' };
  }
  // The SDK reports a generic 400 with an empty body for a rejected key or model name.
  if (status === 400 && /api error occurred/i.test(text)) {
    return { status: 502, code: 'CONFIG_ERROR', message: 'Gemini rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL in the server .env file, then restart the server.' };
  }
  if (status === 400 || /invalid argument|invalid request|malformed/i.test(text)) {
    return { status: 400, code: 'INVALID_REQUEST', message: 'That request could not be understood. Try a shorter message.' };
  }
  if (/fetch failed|network|enotfound|econnreset|etimedout|timeout|unable to connect/i.test(text)) {
    return { status: 503, code: 'NETWORK', message: 'Cannot reach Gemini. Check your internet connection and try again.' };
  }
  return { status: 502, code: 'AI_ERROR', message: 'The tutor could not answer right now. Please try again.' };
}

/* ------------------------------------------------------------------ validation */

function validateChat(body) {
  if (!isPlainObject(body)) return { error: 'Invalid request body.' };

  const message = cleanString(body.message, 8000);
  if (!message) return { error: 'Please type a question first.' };

  const quickAction = typeof body.quickAction === 'string' && QUICK_ACTIONS[body.quickAction]
    ? body.quickAction
    : '';

  let context = null;
  if (body.context !== undefined && body.context !== null) {
    if (!isPlainObject(body.context)) return { error: 'Invalid reviewer context.' };
    context = {
      subject: cleanString(body.context.subject, 120),
      question: cleanString(body.context.question, 2000),
      answer: cleanString(body.context.answer, 4000),
      explanation: cleanString(body.context.explanation, 4000),
    };
    if (Array.isArray(body.context.options)) {
      if (body.context.options.length > 6) return { error: 'Too many answer choices.' };
      context.options = body.context.options.map((o) => cleanString(o, 300)).filter(Boolean);
    }
  }

  let materials = [];
  if (body.materials !== undefined && body.materials !== null) {
    if (!Array.isArray(body.materials) || body.materials.length > MAX_MATERIALS) {
      return { error: `You can attach up to ${MAX_MATERIALS} study materials.` };
    }
    for (const m of body.materials) {
      if (!isPlainObject(m)) return { error: 'Invalid study material.' };
      if (m.type === 'document') {
        const uri = cleanString(m.uri, 500);
        if (!/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/files\/[A-Za-z0-9_\-]+$/.test(uri)) {
          return { error: 'Invalid PDF reference. Please upload the PDF again.' };
        }
        materials.push({ type: 'document', uri, name: cleanString(m.name, 120) || 'PDF' });
      } else if (m.type === 'text') {
        const text = cleanString(m.text, MAX_TEXT_CHARS);
        if (!text) return { error: 'Study notes cannot be empty.' };
        materials.push({ type: 'text', text, name: cleanString(m.name, 120) || 'Study notes' });
      } else {
        return { error: 'Unsupported study material type.' };
      }
    }
  }

  let previousInteractionId = '';
  if (body.previousInteractionId !== undefined && body.previousInteractionId !== null && body.previousInteractionId !== '') {
    if (typeof body.previousInteractionId !== 'string' || !/^[A-Za-z0-9_\-]{1,200}$/.test(body.previousInteractionId)) {
      return { error: 'Invalid conversation reference.' };
    }
    previousInteractionId = body.previousInteractionId;
  }

  return { message, quickAction, context, materials, previousInteractionId };
}

/* ------------------------------------------------------------------ rate limit */

const hits = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let record = hits.get(ip);
  if (!record || now > record.reset) {
    record = { count: 0, reset: now + RATE_WINDOW_MS };
    hits.set(ip, record);
  }
  record.count += 1;
  if (record.count > RATE_MAX) {
    return fail(res, 429, 'RATE_LIMITED', 'Too many requests from this device. Wait a minute and try again.');
  }
  return next();
}
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of hits) if (now > value.reset) hits.delete(key);
}, RATE_WINDOW_MS).unref();

/* ------------------------------------------------------------------ routes */

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // respect X-Forwarded-Proto from tunnels (HTTPS cookies)
app.use(express.json({ limit: '512kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, configured: KEY_CONFIGURED, model: MODEL });
});

// Sign in / create account. Public; everything below requires a session.
registerAuthRoutes(app, rateLimit);

// New dashboard API (subjects, AI generation, cards, quizzes, progress).
registerApi(app, { ai, MODEL, fail, cleanString, mapGeminiError, rateLimit, requireAuth });

app.post('/api/chat', rateLimit, requireAuth, async (req, res) => {
  const parsed = validateChat(req.body);
  if (parsed.error) return fail(res, 400, 'INVALID_REQUEST', parsed.error);
  if (!KEY_CONFIGURED || !ai) return fail(res, 503, 'NOT_CONFIGURED', 'Add your Gemini API key to the server .env file to use the AI tutor.');

  const params = {
    model: MODEL,
    input: buildInput(parsed),
    system_instruction: SYSTEM_INSTRUCTION,
    generation_config: { max_output_tokens: 1400 },
  };
  if (parsed.previousInteractionId) params.previous_interaction_id = parsed.previousInteractionId;

  try {
    const interaction = await ai.interactions.create(params);
    const reply = extractText(interaction);
    if (!reply) return fail(res, 502, 'EMPTY_REPLY', 'Gemini returned an empty answer. Please try again.');
    return res.json({ reply, interactionId: interaction?.id || null, model: MODEL });
  } catch (err) {
    const mapped = mapGeminiError(err);
    return fail(res, mapped.status, mapped.code, mapped.message);
  }
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1, fields: 2, parts: 3 },
  fileFilter(req, file, cb) {
    if (file.mimetype === 'application/pdf') return cb(null, true);
    const error = new Error('INVALID_PDF');
    error.code = 'INVALID_PDF';
    cb(error);
  },
});

app.post('/api/materials/pdf', rateLimit, requireAuth, (req, res) => {
  pdfUpload.single('pdf')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return fail(res, 413, 'PDF_TOO_LARGE', 'That PDF is over 20 MB. Split or compress it, then upload again.');
      }
      if (err.code === 'INVALID_PDF') {
        return fail(res, 400, 'INVALID_PDF', 'Please choose a PDF file.');
      }
      console.error('[reviewer] Upload error:', err.message);
      return fail(res, 400, 'UPLOAD_ERROR', 'The file could not be uploaded. Please try again.');
    }
    nextPdf(req, res);
  });
});

async function nextPdf(req, res) {
  if (!req.file) return fail(res, 400, 'NO_FILE', 'Please choose a PDF file first.');
  if (!KEY_CONFIGURED || !ai) return fail(res, 503, 'NOT_CONFIGURED', 'Add your Gemini API key to the server .env file first.');

  const displayName = cleanString(req.file.originalname, 120) || 'study-material.pdf';
  try {
    const blob = new Blob([req.file.buffer], { type: 'application/pdf' });
    const uploaded = await ai.files.upload({
      file: blob,
      config: { mimeType: 'application/pdf', displayName },
    });

    let file = uploaded;
    const deadline = Date.now() + 90_000;
    let attempts = 0;
    while (file.state === 'PROCESSING' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      file = await ai.files.get({ name: uploaded.name });
      attempts += 1;
      if (attempts > 45) break;
    }
    if (file.state !== 'ACTIVE') {
      console.error('[reviewer] PDF processing ended in state:', file.state);
      return fail(res, 502, 'PDF_PROCESSING_FAILED', 'Gemini could not finish reading that PDF. Try a different file.');
    }
    // Save the upload under the signed-in user so the new AI Reviewer can reuse it.
    let savedPdf = null;
    const subjectId = cleanString(req.body?.subjectId, 80);
    if (subjectId && (await store.get('rv_subjects', subjectId, String(req.user).toLowerCase()))) {
      savedPdf = await store.insert('rv_pdfs', {
        id: uid(), owner_key: String(req.user).toLowerCase(), subject_id: subjectId,
        name: displayName, uri: file.uri, file_name: displayName, size_bytes: req.file.size, created: Date.now(),
      });
      await store.activity(String(req.user).toLowerCase(), 'pdf', `Uploaded ${displayName}`);
    }
    return res.json({
      name: file.name,
      uri: file.uri,
      mimeType: 'application/pdf',
      displayName,
      sizeBytes: req.file.size,
      pdfId: savedPdf?.id || null,
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    return fail(res, mapped.status, mapped.code, mapped.message);
  }
}

app.get('/manifest.webmanifest', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  res.sendFile(path.join(PUBLIC_DIR, 'manifest.webmanifest'));
});
app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Service-Worker-Allowed', '/');
  res.sendFile(path.join(PUBLIC_DIR, 'sw.js'));
});
app.get('/login', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));
app.get(['/', '/dashboard', '/dashboard.html'], (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html')));
app.get(['/classic', '/classic.html'], (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'reviewer.html')));

app.use(express.static(PUBLIC_DIR, { index: false, etag: false, lastModified: false, maxAge: 0 }));

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return fail(res, 404, 'NOT_FOUND', 'Unknown API endpoint.');
  res.status(404).send('Not found');
});

app.use((err, req, res, next) => {
  console.error('[reviewer] Unexpected server error:', err?.message);
  if (res.headersSent) return next(err);
  return fail(res, 500, 'SERVER_ERROR', 'Something went wrong on the server. Please try again.');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[reviewer] Reviewer running at http://localhost:${PORT}`);
  console.log(`[reviewer] Model: ${MODEL} | API key: ${KEY_CONFIGURED ? 'configured' : 'not configured'}`);
  console.log(`[reviewer] Signup code: ${(process.env.SIGNUP_CODE || '').trim() ? 'required' : 'not set (open signup)'}`);
});
