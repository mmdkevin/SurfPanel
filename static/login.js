'use strict';
const UI = window.SurfUI;
try {
  sessionStorage.removeItem(UI.rememberedKeysStorageKey);
} catch {
  // Sign-in must still work when the browser blocks storage.
}
const form = document.getElementById('loginForm');
const username = document.getElementById('username');
const password = document.getElementById('password');
const toggle = document.getElementById('togglePassword');
const submit = document.getElementById('signIn');
const message = document.getElementById('formMessage');
const capsLock = document.getElementById('capsLock');
let cooldown = null, retryUntil = 0, busy = false, errorKey = '';
function paint() {
  toggle.setAttribute('aria-label', UI.t(password.type === 'password' ? 'login.showPassword' : 'login.hidePassword'));
  message.textContent = errorKey ? UI.t(errorKey) : ''; message.hidden = !errorKey;
  const remaining = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000));
  submit.disabled = busy || remaining > 0;
  submit.querySelector('.button-label').textContent = busy ? UI.t('login.loading') : remaining ? UI.t('login.retry', {seconds: UI.number(remaining)}) : UI.t('login.submit');
}
function clearError() {
  errorKey = ''; username.removeAttribute('aria-invalid'); password.removeAttribute('aria-invalid');
  username.setCustomValidity(''); password.setCustomValidity(''); paint();
}
toggle.addEventListener('click', () => {
  const reveal = password.type === 'password'; password.type = reveal ? 'text' : 'password';
  toggle.setAttribute('aria-pressed', String(reveal)); paint(); password.focus();
});
for (const event of ['keydown', 'keyup']) password.addEventListener(event, e => { capsLock.hidden = !e.getModifierState('CapsLock'); });
password.addEventListener('blur', () => { capsLock.hidden = true; });
username.addEventListener('input', clearError); password.addEventListener('input', clearError);
username.addEventListener('invalid', () => username.setCustomValidity(UI.t('login.requiredUser')));
password.addEventListener('invalid', () => password.setCustomValidity(UI.t('login.requiredPassword')));
form.addEventListener('submit', async event => {
  event.preventDefault(); if (submit.disabled) return;
  clearError(); busy = true; submit.classList.add('busy'); form.setAttribute('aria-busy', 'true'); paint();
  let signedIn = false;
  try {
    const response = await fetch('/auth/login', {
      method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'},
      body: JSON.stringify({username: username.value.trim(), password: password.value}), signal: AbortSignal.timeout(15000),
    });
    if (response.ok) { signedIn = true; password.value = ''; window.location.replace('/'); return; }
    if (response.status === 401) {
      username.setAttribute('aria-invalid', 'true'); password.setAttribute('aria-invalid', 'true');
      password.focus(); password.select(); errorKey = 'login.invalid';
    } else if (response.status === 429) {
      const seconds = Math.min(60, Math.max(1, Number(response.headers.get('Retry-After')) || 60));
      retryUntil = Date.now() + seconds * 1000; errorKey = 'login.limited';
      clearInterval(cooldown); cooldown = setInterval(() => {
        paint(); if (Date.now() >= retryUntil) { clearInterval(cooldown); cooldown = null; }
      }, 1000);
    } else { errorKey = 'login.failed'; }
  } catch { errorKey = 'login.network'; }
  finally { if (!signedIn) { busy = false; submit.classList.remove('busy'); form.removeAttribute('aria-busy'); paint(); } }
});
document.addEventListener('surfpanel:preferences', () => {
  username.setCustomValidity(''); password.setCustomValidity(''); paint();
});
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
paint();
