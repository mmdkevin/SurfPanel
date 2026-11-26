'use strict';
const form = document.getElementById('loginForm');
const username = document.getElementById('username');
const password = document.getElementById('password');
const toggle = document.getElementById('togglePassword');
const submit = document.getElementById('signIn');
const message = document.getElementById('formMessage');
const capsLock = document.getElementById('capsLock');
let cooldown = null;

function clearError() {
  message.hidden = true;
  username.removeAttribute('aria-invalid');
  password.removeAttribute('aria-invalid');
}

toggle.addEventListener('click', () => {
  const reveal = password.type === 'password';
  password.type = reveal ? 'text' : 'password';
  toggle.setAttribute('aria-pressed', String(reveal));
  toggle.setAttribute('aria-label', reveal ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور');
  password.focus();
});

for (const event of ['keydown', 'keyup']) {
  password.addEventListener(event, e => { capsLock.hidden = !e.getModifierState('CapsLock'); });
}
password.addEventListener('blur', () => { capsLock.hidden = true; });
username.addEventListener('input', clearError);
password.addEventListener('input', clearError);

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  clearError();
  submit.disabled = true;
  submit.classList.add('busy');
  submit.querySelector('.button-label').textContent = 'در حال ورود…';
  form.setAttribute('aria-busy', 'true');
  let signedIn = false;
  let retryAfter = 0;
  try {
    const response = await fetch('/auth/login', {
      method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'},
      body: JSON.stringify({username: username.value.trim(), password: password.value}),
      signal: AbortSignal.timeout(15000),
    });
    if (response.ok) {
      signedIn = true;
      password.value = '';
      window.location.replace('/');
      return;
    }
    if (response.status === 401) {
      username.setAttribute('aria-invalid', 'true');
      password.setAttribute('aria-invalid', 'true');
      password.focus();
      password.select();
      throw Error('نام کاربری یا رمز عبور درست نیست. دوباره بررسی کن.');
    }
    if (response.status === 429) {
      retryAfter = Math.min(60, Math.max(1, Number(response.headers.get('Retry-After')) || 60));
      throw Error('تعداد تلاش‌ها زیاد شده است. کمی صبر کن و دوباره وارد شو.');
    }
    throw Error('ورود انجام نشد. چند لحظه دیگر دوباره تلاش کن.');
  } catch (error) {
    message.textContent = error instanceof TypeError || error.name === 'TimeoutError'
      ? 'ارتباط با پنل برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.'
      : error.message;
    message.hidden = false;
  } finally {
    if (!signedIn) {
      submit.classList.remove('busy');
      form.removeAttribute('aria-busy');
      submit.querySelector('.button-label').textContent = 'ورود به پنل';
      submit.disabled = retryAfter > 0;
      if (retryAfter) {
        clearTimeout(cooldown);
        cooldown = setTimeout(() => { submit.disabled = false; }, retryAfter * 1000);
      }
    }
  }
});

window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
