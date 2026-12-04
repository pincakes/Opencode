/* Sign in / create account for the shared reviewer. */
const $ = (s) => document.querySelector(s);
let mode = 'login';
let requiresCode = false;

function setMode(next) {
  mode = next;
  $('#tabLogin').classList.toggle('on', mode === 'login');
  $('#tabSignup').classList.toggle('on', mode === 'signup');
  $('#tabLogin').setAttribute('aria-pressed', String(mode === 'login'));
  $('#tabSignup').setAttribute('aria-pressed', String(mode === 'signup'));
  $('#submitBtn').textContent = mode === 'login' ? 'Sign in' : 'Create account';
  $('#pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  const showCode = mode === 'signup' && requiresCode;
  $('#codeWrap').hidden = !showCode;
  $('#code').hidden = !showCode;
  $('#code').required = showCode;
  $('#msg').textContent = '';
  $('#msg').classList.remove('bad');
}

async function init() {
  const savedTheme = localStorage.getItem('rv_theme');
  if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme);
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.authenticated) { location.replace('/'); return; }
    requiresCode = !!data.signupRequiresCode;
    $('#hint').textContent = requiresCode
      ? 'Ask the app owner for the invite code to create an account.'
      : 'Create an account to start reviewing.';
    setMode('login');
  } catch (e) {
    $('#msg').textContent = 'Cannot reach the server. Make sure the reviewer is running in Termux.';
    $('#msg').classList.add('bad');
  }
}

$('#tabLogin').addEventListener('click', () => setMode('login'));
$('#tabSignup').addEventListener('click', () => setMode('signup'));

$('#authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#submitBtn');
  const msg = $('#msg');
  msg.textContent = '';
  msg.classList.remove('bad');

  const body = { username: $('#user').value.trim(), password: $('#pass').value };
  if (mode === 'signup' && requiresCode) body.code = $('#code').value.trim();

  btn.disabled = true; btn.textContent = 'Please wait…';
  try {
    const res = await fetch('/api/auth/' + mode, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data;
    try { data = await res.json(); } catch (err) { throw { message: 'Unexpected response from the server.' }; }
    if (!res.ok) throw data.error || { message: 'Could not sign in. Please try again.' };
    location.replace('/');
  } catch (err) {
    msg.textContent = (err && err.message) || 'Could not sign in. Please try again.';
    msg.classList.add('bad');
  } finally {
    btn.disabled = false;
    btn.textContent = mode === 'login' ? 'Sign in' : 'Create account';
  }
});

init();
