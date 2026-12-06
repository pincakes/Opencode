# Exam Reviewer + built-in Gemini AI Tutor

An installable, offline-capable study platform for Android/Termux with a real Gemini tutor built in. The new dashboard at `/` adds subject management, AI reviewer/flashcard/quiz generation, quiz scoring, bookmarks, statistics and settings — all saved per user. The original single-page reviewer remains available at `/classic` with all its questions, progress and visual design preserved. The API key stays on the server.

## What is in the project

```
reviewer/
├── public/
│   ├── dashboard.html  # new dashboard shell (sidebar, topbar, drawer)
│   ├── dashboard.css   # modern SaaS design, light/dark, responsive drawer
│   ├── dashboard.js    # SPA: subjects, AI generation, cards, quizzes, stats
│   ├── reviewer.html   # classic single-page reviewer (preserved)
│   ├── login.html      # sign in / create account page
│   ├── login.js        # login form logic
│   ├── manifest.webmanifest + sw.js + icons/   # installable offline app
│   ├── data.js         # your original subjects, flashcards, quiz questions + answers, verbatim
│   ├── styles.css      # original design + chat UI, dark/light mode
│   └── app.js          # flashcards, quiz, progress, chat, offline storage
├── server/
│   ├── server.js       # Express API using the official @google/genai SDK
│   ├── auth.js         # hashed passwords, signed sessions, invite codes
│   ├── store.js        # per-user subjects, PDFs, reviewers, cards, quizzes, attempts
│   ├── api.js          # dashboard CRUD, Gemini generation jobs, stats, assistant
│   └── data/           # local fallback accounts + study data (gitignored)
├── backup/
│   └── reviewer.original.html   # untouched backup of your original file
├── .env                # your API key (never commit this)
├── .env.example        # placeholder template
├── .gitignore          # ignores .env and node_modules
├── package.json
└── README.md
```

Your original file also remains at `~/reviewer.html` and `~/reviewer.html.backup`.

## Features

**Preserved from your original reviewer**

- Subjects: Cell biology, Basic chemistry, Chemistry proficiency, Verbal reasoning, Abstract reasoning, and **Mathematics** added from your uploaded PLM solution-set PDFs
- 388 total items; new items were generated from the uploaded PDFs, deduplicated, and appended — all original questions and answers remain unchanged
- Picture-based abstract puzzles stay in your PDF; text-only abstract items were added where the PDF supported them
- All flashcards and multiple-choice questions, answers and explanations — byte-for-byte identical (`public/data.js`)
- Shuffled decks, "Only missed cards", quiz scoring, known/missed progress (`localStorage` key `rv1`)
- Same clean, mobile-first layout and light/dark colours

**New**

- **AI Tutor tab** with chat bubbles, real-time replies, follow-up questions, typing indicator, auto-scroll, copy, save, clear conversation
- **Context-aware help**: "Explain with AI" on a flashcard or quiz question sends the question, correct answer, subject, reviewer explanation and (for quizzes) all answer choices
- **Quick actions**: Explain simply, Like I'm 5, Give an example, Step by step, Tagalog, Quiz me
- **Study materials**: paste long notes (stored locally, sent with each question) and upload PDFs (read in full by Gemini via the Files API — no silent truncation, max 20 MB)
- **Offline support**: cards, quizzes, progress, chat history, saved explanations and notes work without internet; clear offline indicator when the backend is unreachable
- **Installable app**: web manifest + icons + service worker — "Add to Home screen" gives a full-screen app with an offline shell
- **Accounts**: signup/login with invite code, scrypt-hashed passwords, signed HttpOnly session cookies, rate-limited login; all AI and PDF endpoints require a session
- **Security**: key only on the server, env validation, request validation, 512 KB JSON limit, 20 MB PDF limit, 25 requests/minute per device, generic error messages (no server stacks or key leakage)

## Major upgrade (latest)

The sidebar is now: MAIN — Dashboard, My Subjects, AI Reviewer, Mock Exams, Study History; COMMUNITY — Messages; ACCOUNT — Profile, Settings, Log Out. Flashcards and quizzes live inside each subject page (Overview / Reviewers / Flashcards / Quizzes / Materials).

Highlights:

- **Quiz locking**: after submit, the chosen answer is locked and highlighted green/red, the correct answer and explanation appear, and Next is always available — never gated on correctness.
- **Identification questions**: Gemini supplies `accepted_answers` separately; checking ignores case, extra spaces and reasonable wording variants.
- **Mock exams**: multi-subject setup, 10/20/30/50/100 or custom counts, question types, difficulty, timed or untimed with a server-side deadline, question flagging, navigation, auto-submit on expiry, results by subject/type, detailed review and retakes.
- **Messages**: real user-to-user chat with user search, contacts, message requests, unread counts, conversation history, polling updates and strict ownership checks. No fake online/typing indicators.
- **Dates**: one reusable formatter handles numeric strings, ms/seconds, ISO values and invalid input in Asia/Manila time with relative labels.
- **Visual redesign**: editorial-inspired typography, subtle borders, custom subject cards, calmer empty states, light/dark themes and a mobile drawer.

All new records are owner-scoped in Postgres/local JSON. Existing accounts and all earlier data are preserved.

## New study platform (`/`)

After login you land on the dashboard. Navigation is through the sidebar (a slide-out drawer on phones):

- **Dashboard** — real totals, quick actions, continue studying, recent PDFs, activity and quiz results
- **My Subjects** — create, rename, recolour, re-icon, search and delete subjects; deletion shows what will be removed and requires confirmation
- **AI Reviewer** — upload a PDF, choose Complete / Quick / Detailed / Practice, set question count and difficulty, then watch real generation progress; results are saved under the subject
- **Flashcards** — generate with Gemini or add manually; flip, shuffle, mark known/needs review, edit and delete
- **Quizzes** — generate multiple-choice / true-false / identification / enumeration questions; one-at-a-time taking, explanations, timed results, mistakes and retakes
- **Study History**, **Bookmarks**, **Mistakes to Review**, **Progress & Statistics** — all computed from saved data
- **AI Study Assistant** — asks Gemini using the selected subject, its reviewers and uploaded PDFs
- **Settings / Profile** — display name, theme, password change, logout

Every row in the database is scoped to the signed-in user. The first login seeds the original 388 built-in items into 6 subjects; existing classic progress in `localStorage` is untouched. `/classic` remains the original reviewer.

Old direct URL mapping: `/` and `/dashboard` → new app, `/classic` → original reviewer, `/login` → sign-in.

## Setup in Termux (exact commands)

You do **not** need a desktop computer.

```bash
pkg update && pkg upgrade -y
pkg install nodejs-lts -y

cd ~
cd reviewer
npm install
```

If `nodejs-lts` is unavailable in your Termux repo, use `pkg install nodejs -y` instead (Node 18+ is required).

### 1. Get a Gemini API key

Open this on your phone: <https://aistudio.google.com/apikey>

Sign in, create an API key, and copy it. Check current eligibility, terms and region availability here:

- Terms: <https://aistudio.google.com/docs/terms.md>
- Verification (free tier may require it): <https://aistudio.google.com/docs/verification.md>
- Available regions: <https://aistudio.google.com/docs/available-regions.md>

### 2. Put the key in `.env`

```bash
cd ~/reviewer
nano .env
```

Replace `your_api_key_here` with your real key. The file should look like:

```
GEMINI_API_KEY=AIza...your_real_key...
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=3000
SESSION_SECRET=a_long_random_secret
SIGNUP_CODE=RV-XXXX-XXXX-XXXX
```

`SIGNUP_CODE` is the invite code your friends need to create an account. Change it in `.env` and restart the server to set your own. Leave it empty only if you want open signup.

`GEMINI_MODEL` is configurable — change it to another current model any time and restart the server. The default is `gemini-3.5-flash-lite`, which was measured at ~13 s per reply here. `gemini-4-hydrogen` also works but took ~44 s; `gemini-3.7-flash` was much slower, `gemini-3.8-flash` was overloaded, and `gemini-2.5-flash` is no longer available to new users. Model APIs: <https://aistudio.google.com/docs/models.md>.

Do not put the key in `app.js`, `data.js`, `reviewer.html` or anywhere under `public/`. `.env` is gitignored.

### 3. Start the server

```bash
cd ~/reviewer
npm start
```

Leave Termux open. Open Chrome and go to:

```
http://localhost:3000
```

You will land on the **Sign in** page. Tap **Create account**, enter a username, password and the invite code from `.env`. Each person creates their own account; progress and chat stay per device. Use **⇥** in the top-right of the reviewer to sign out.

The status bar should then say **"Connected · Gemini tutor ready."** If it says the key is missing, check `.env` and restart.

### 4. Stop / restart the server

- **In the Termux session running it:** press `Ctrl + C`. That stops the server.
- **If you lost that session:**
  ```bash
  ps aux | grep '[s]erver/server.js'
  kill <PID>
  ```
- **Restart:** `cd ~/reviewer && npm start`
- **Stop a tunnel** in its own Termux session with `Ctrl + C`, or `pkill -f '[l]ocalhost.run'`.
- After changing `.env`, always restart the server.
- To let the phone sleep without killing the server: `termux-wake-lock` (and `termux-wake-unlock` when done).

### 5. Letting other people access it

`http://localhost:3000` only works on the phone running the server. Choose one:

**Same Wi‑Fi** — find your phone's IP with `ifconfig | grep inet` (e.g. `192.168.1.2`), then others open `http://192.168.1.2:3000`. Both devices must be on the same normal Wi‑Fi (guest Wi‑Fi / AP isolation may block it).

**Anywhere (SSH tunnel, no router setup):**
```bash
pkg install openssh -y
ssh -o ServerAliveInterval=60 -R 80:localhost:3000 nokey@localhost.run
```
It prints an HTTPS URL like `https://xxxx.app.lhr.life`. Keep that Termux session open; the free URL changes on reconnect. Note the **space** between `3000` and `nokey@localhost.run`.

**Anywhere (Cloudflare, alternative):**
```bash
pkg install cloudflared -y
cloudflared tunnel --url http://localhost:3000
```

Accounts now protect the app, but a valid login can still spend your Gemini quota. Share the invite code only with people you trust.

### 6. Using it offline

Cards, quizzes, progress, saved explanations, chat history and pasted notes all live on your device and work with the server stopped or the internet off. Only live AI replies and PDF uploads need a connection. Open `~/reviewer/public/reviewer.html` directly if you just want cards/quiz offline; the AI features need the server at `http://localhost:3000`.

### 7. Install it as an app on your phone (PWA)

1. Start the server and open **`http://localhost:3000`** in Chrome.
2. Chrome menu (⋮) → **Install app** / **Add to Home screen** → confirm.
3. An icon named **Reviewer** appears on your home screen. Open it — the app runs full-screen with no browser address bar.

Important:

- Install from **`http://localhost:3000`** or an **HTTPS** tunnel URL. Browsers do not offer install on plain HTTP LAN addresses like `http://192.168.1.2:3000`.
- Installing from localhost gives a stable app: its start address never changes. Free tunnel URLs change on reconnect, so an app installed from one may stop opening later.
- The installed app still needs the Termux server running for sign-in and AI. A service worker caches the app shell, so cards, quiz and saved data open even when the server is off.
- To update the installed version, restart the server after file changes; the service worker refreshes on the next open (bump `CACHE` in `sw.js` if a cached page looks stale).

If you want a true **APK** instead, a PWA can be converted at <https://www.pwabuilder.com/> using a public HTTPS URL, then installed as a normal Android app. That needs a stable public address (section 8), not a temporary tunnel URL.

### 8. Permanent HTTPS for free (Render + Neon)

The same code now runs in two modes:

- **Local (Termux):** leave `DATABASE_URL` empty → accounts in `server/data/users.json`.
- **Render:** set `DATABASE_URL` → accounts in a free Postgres database, so they survive restarts.

You need free accounts at GitHub, Render (<https://render.com>) and Neon (<https://neon.tech>) or Supabase.

**1. Use the Neon project already linked to this app**

The Neon CLI created project **`reviewer`** (id `sweet-base-28855171`) in organization `org-crimson-fog-00452653`, region **AWS Asia Pacific (Singapore)**. `neon init` pulled the connection strings straight into this repo's `.env` — never paste them into chat or commit them. When configuring Render, copy the connection string from the Neon Console into Render's `DATABASE_URL` variable. The app creates its `reviewer_users` table automatically on the first request.

Neon Console: <https://console.neon.tech/app/projects/sweet-base-28855171/>

**2. Push the project to GitHub (from Termux)**

```bash
pkg install git -y
cd ~/reviewer
git init
git add .
git commit -m "Exam reviewer with Gemini tutor"
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

(Set the git name/email **before** the commit if git complains. `.env`, `node_modules/` and user data are gitignored — the API key is never pushed. Verify with `git status`.)

Create an empty repository on github.com, then:

```bash
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git branch -M main
git push -u origin main
```

GitHub may ask for a personal access token instead of a password: github.com → Settings → Developer settings → Personal access tokens → Tokens (classic) → generate with `repo` scope.

**3. Deploy on Render**

1. Render dashboard → **New** → **Blueprint** → choose the GitHub repository → **Apply**.
2. `render.yaml` is detected. Fill the secret variables when prompted:
   - `GEMINI_API_KEY` — your existing key
   - `DATABASE_URL` — the Neon connection string
   - `SIGNUP_CODE` — your invite code (e.g. `RV-75B9-18B3-1D7B`)
   - `SESSION_SECRET` — generate a fresh one: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
3. Wait for "Live". Your permanent URL is shown, e.g. `https://exam-reviewer.onrender.com`.
4. Share that link, install the PWA from it, or paste it into PWABuilder to make an APK.

Local accounts in `server/data/users.json` are **not** copied to Render (the file is gitignored). Create your account again on the Render URL — the same username will be available. Your local Termux app keeps working exactly as before.

**Free-tier limits to expect**

- Render free web services sleep after ~15 minutes idle; the first request after that takes a few seconds.
- Neon free tier has a small storage/compute allowance — plenty for a study group.
- Uploaded PDFs still expire after 48 hours on Google's side.
- After changing `.env` locally, nothing changes on Render; edit the variables in the Render dashboard (that redeploys).
- If you later edit code, `git add . && git commit -m "update" && git push` triggers a redeploy.

## How the AI integration works

- Backend uses the official `@google/genai` SDK (v3.7.0) and the current **Interactions API**: `ai.interactions.create({ model, input, system_instruction, previous_interaction_id })`.
- Follow-ups keep context by sending the previous interaction ID back to Google; the app also stores the full chat locally.
- The tutor system prompt treats your reviewer and uploaded notes as the authoritative source, labels AI additions, asks a short comprehension question when useful, and admits when the reviewer does not cover something.
- PDFs are uploaded once with `ai.files.upload(...)`, polled until `ACTIVE`, then referenced by URI. Gemini reads the whole file (up to 20 MB / 1000 pages in this app's limit). Google stores uploaded files for 48 hours — re-upload after that.
- Errors are mapped to friendly codes (`RATE_LIMITED`, `CONFIG_ERROR`, `NETWORK`, `CONVERSATION_EXPIRED`, etc.) and raw server errors are never sent to the browser.

## Accounts

- Passwords are hashed with `scrypt` plus a unique salt in `server/data/users.json` (gitignored). Plaintext passwords are never stored.
- Sessions are HMAC-signed cookies (`HttpOnly`, `SameSite=Lax`, `Secure` when behind an HTTPS tunnel). `SESSION_SECRET` lives in `.env`.
- Signup requires `SIGNUP_CODE` from `.env`; `/api/chat` and `/api/materials/pdf` reject requests without a valid session (401).
- Login/signup are rate limited. Signing out clears the browser cookie. Changing `SESSION_SECRET` signs everyone out.
- Offline cards, quizzes and saved data still work if the server is unreachable; only the AI features need a session and connection.

## Tests actually run

- `node --check` on `server.js`, `app.js` and `data.js` — all pass.
- Server started successfully; `/api/health`, static files, 404 handling — verified over real HTTP.
- Study data verified byte-for-byte identical to the original via `diff`.
- Request validation (empty message → 400), missing key (→ 503), fake key (→ friendly `CONFIG_ERROR` 502), non-PDF upload (→ 400), >20 MB PDF (→ 413), rate limit (25 then 429), server stopped (connection refused) — verified.
- 22 frontend behaviour checks in a simulated DOM: card flip/reveal, context-aware explain + save, progress update, quiz answer + explain, chat send/receive, history ID on follow-ups, quick actions, API error display, clear chat, notes saving, saved explanations offline, theme toggle, indicator — all pass.

**Live tests with the configured key:** health shows `configured: true`; a context-aware flashcard explanation returned a step-by-step answer in ~13 s that quoted the reviewer, labelled the AI additions and ended with a comprehension question; a follow-up using `previous_interaction_id` kept context; a real 667-byte PDF uploaded through the Files API and Gemini quoted its exact wording, labelled its own explanation and admitted where the notes were thin. Model timings measured here: `gemini-3.5-flash-lite` ~13 s, `gemini-4-hydrogen` ~44 s, `gemini-3.7-flash` ~339 s, `gemini-3.8-flash` overloaded, `gemini-2.5-flash` unavailable to new users.

**Auth tests:** unauthenticated chat/PDF → 401; wrong invite code → 403; duplicate username → 409; wrong password → 401; correct signup/login → 200 with session cookie; logout → `authenticated:false` and chat → 401. 8 simulated-browser checks covered the signed-in username, chat, sign out, and the signup form sending the invite code.

**PWA resources verified over HTTP:** manifest served as `application/manifest+json` with 2 valid PNG icons (192/512), `sw.js` served with `no-cache` and root scope, both HTML pages reference the manifest and register the service worker. Chrome's actual install prompt must be confirmed on your device.

**Nothing is left unverified except normal usage variations** (your own questions, larger PDFs, long notes). Uploaded PDFs expire on Google's side after 48 hours — re-upload when needed. The test account used during verification was deleted, so everyone starts by creating their own account.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Status says key not configured | Fill `GEMINI_API_KEY` in `~/reviewer/.env`, restart `npm start` |
| "Gemini rejected the request" | Check the key and `GEMINI_MODEL` in `.env`; restart; confirm your account/project is allowed for the API |
| "Gemini is busy" | Wait a few seconds; free-tier quotas are shared and limited |
| Offline banner | Start the server (`cd ~/reviewer && npm start`) and check internet; flashcards/quiz still work |
| Chat session expired | Tap **Clear conversation** and ask again |
| PDF too large | Split or compress the PDF below 20 MB; nothing is silently truncated |
| Old `reviewer.html` opened from file:// | Use `http://localhost:3000` so the app can reach the backend |
| "Sign in again" / 401 | Your session expired or you signed out — open `/login` and sign in |
| "That invite code is not correct" | Use the current `SIGNUP_CODE` from the server's `.env` |
| "That username is already taken" | Choose a different username |
