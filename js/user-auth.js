'use strict';

const API = 'api/';
const LANG = (document.documentElement.lang || 'de').slice(0, 2);
let currentUser = null;
let csrfToken = '';
const THEME_KEY = 'halal_user_theme';
let resetScope = 'user';

function $(id) { return document.getElementById(id); }

function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }

function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const el = $(id);
  if (el) el.classList.add('active');
}

function applyTheme(theme) {
  if (theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  const icon = document.getElementById('theme-icon');
  if (icon) {
    if (theme === 'light') {
      icon.innerHTML = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    } else {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

// Secure fetch: includes CSRF token for state-changing methods
async function secureFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    if (csrfToken) {
      if (options.body instanceof FormData) {
        var sep = url.indexOf('?') === -1 ? '?' : '&';
        url += sep + 'csrf_token=' + encodeURIComponent(csrfToken);
        options.headers = options.headers || {};
        options.headers['X-CSRF-Token'] = csrfToken;
      } else {
        options.headers = options.headers || {};
        options.headers['X-CSRF-Token'] = csrfToken;
      }
    }
  }
  // Guard: use native fetch if available
  var fetchFn = typeof window !== 'undefined' ? window.fetch : null;
  if (typeof fetchFn === 'function') {
    return fetchFn(url, options);
  }
  // Fallback to XMLHttpRequest
  return new Promise(function (resolve, reject) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url);
    if (options.headers) {
      var keys = Object.keys(options.headers);
      for (var i = 0; i < keys.length; i++) {
        xhr.setRequestHeader(keys[i], options.headers[keys[i]]);
      }
    }
    xhr.onload = function () {
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        statusText: xhr.statusText,
        json: function () { return Promise.resolve(JSON.parse(xhr.responseText)); },
        text: function () { return Promise.resolve(xhr.responseText); }
      });
    };
    xhr.onerror = function () { reject(new Error('Network request failed')); };
    xhr.send(options.body || null);
  });
}

function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const next = isLight ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
  const icon = document.getElementById('theme-icon');
  if (icon) {
    if (isLight) {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    } else {
      icon.innerHTML = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    }
  }
}

// === Auth ===

async function checkSession() {
  try {
    const r = await fetch(API + 'users.php?action=check');
    const d = await r.json();
    csrfToken = d.csrf_token || '';
    if (d.authenticated) {
      currentUser = d.user;
      showDashboard();
      // check unread reviews
      fetch(API + 'reviews.php?action=unread-count')
        .then(r => r.json())
        .then(d2 => {
          const notif = $('review-notif');
          if (notif) {
            if (d2.count > 0) {
              notif.textContent = d2.count;
              notif.classList.remove('is-hidden');
            } else {
              notif.classList.add('is-hidden');
            }
          }
        }).catch(() => {});
    } else {
      window.location.href = 'access.php';
    }
  } catch { window.location.href = 'access.php'; }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = $('login-email').value.trim();
  const password = $('login-password').value;
  const errEl = $('login-error');
  const unverifiedEl = $('login-unverified');
  if (!email || !password) { errEl.textContent = 'Please fill in all fields.'; errEl.style.display = 'block'; return; }
  unverifiedEl.style.display = 'none';
  try {
    const r = await fetch(API + 'users.php?action=login', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email, password})
    });
    const d = await r.json();
    if (d.success) {
      currentUser = d.user;
      csrfToken = d.csrf_token || '';
      showDashboard();
    } else if (d.email_verified === false) {
      errEl.style.display = 'none';
      unverifiedEl.style.display = 'block';
      unverifiedEl.querySelector('.unverified-email').textContent = d.email || email;
      unverifiedEl.querySelector('.resend-unverified-btn').dataset.email = d.email || email;
    } else {
      errEl.textContent = d.error || 'Login failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function resendFromLogin(email) {
  const btn = document.querySelector('.resend-unverified-btn');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const r = await fetch(API + 'users.php?action=resend-verification', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email})
    });
    const d = await r.json();
    document.getElementById('login-unverified-msg').textContent = d.success ? 'Verification email sent!' : (d.error || 'Failed');
  } catch {
    document.getElementById('login-unverified-msg').textContent = 'Connection error';
  }
  btn.disabled = false;
  btn.textContent = 'Resend Verification';
}

async function handleRegister(e) {
  e.preventDefault();
  const name = $('reg-name').value.trim();
  const email = $('reg-email').value.trim();
  const password = $('reg-password').value;
  const phone = $('reg-phone').value.trim();
  const company = $('reg-company').value.trim();
  const errEl = $('reg-error');
  if (!name || !email || !password) { errEl.textContent = 'Name, email, and password required.'; errEl.style.display = 'block'; return; }
  try {
    const r = await fetch(API + 'users.php?action=register', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({name, email, password, phone, company})
    });
    const d = await r.json();
    if (d.success) {
      showCheckEmail(email, d.verification_link);
    } else {
      errEl.textContent = d.error || 'Registration failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

function showCheckEmail(email, link) {
  $('check-email-address').textContent = email || '';
  const devLink = $('check-email-dev-link');
  if (devLink) {
    if (link) {
      devLink.style.display = 'block';
      const a = devLink.querySelector('a');
      if (a) { a.href = link; a.textContent = link; }
    } else {
      devLink.style.display = 'none';
    }
  }
  showAuthTab('check-email');
}

async function resendVerification() {
  const email = $('check-email-address').textContent;
  if (!email) return;
  const btn = $('resend-verify-btn');
  const msg = $('resend-msg');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  msg.style.display = 'none';
  try {
    const r = await fetch(API + 'users.php?action=resend-verification', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email})
    });
    const d = await r.json();
    msg.textContent = d.success ? 'Verification email sent!' : (d.error || 'Failed');
    msg.style.display = 'block';
    if (d.success && d.verification_link) {
      const devLink = $('check-email-dev-link');
      if (devLink) {
        devLink.style.display = 'block';
        const a = devLink.querySelector('a');
        if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
      }
    }
  } catch {
    msg.textContent = 'Connection error';
    msg.style.display = 'block';
  }
  btn.disabled = false;
  btn.textContent = 'Resend Email';
}

async function handleForgot(e) {
  e.preventDefault();
  const identity = $('forgot-email').value.trim();
  const errEl = $('forgot-error');
  const successEl = $('forgot-success');
  if (!identity) {
    errEl.textContent = resetScope === 'admin' ? 'Please enter your admin username.' : 'Please enter your email.';
    errEl.style.display = 'block';
    return;
  }
  try {
    const endpoint = resetScope === 'admin' ? (API + 'auth.php?action=forgot') : (API + 'users.php?action=forgot');
    const payload = resetScope === 'admin' ? {username: identity} : {email: identity};
    const r = await fetch(endpoint, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (d.success) {
      successEl.textContent = d.message || 'Check your email for reset instructions.';
      successEl.style.display = 'block';
      errEl.style.display = 'none';
      if (d.reset_token) {
        successEl.innerHTML += ' <a href="#" onclick="showReset(\'' + d.reset_token + '\',\'' + resetScope + '\');return false;">Click here to reset</a>';
      }
    } else {
      errEl.textContent = d.error || 'Error';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

function showReset(token, scope) {
  if (scope) resetScope = scope;
  showAuthTab('reset');
  $('reset-token').value = token;
}

async function handleReset(e) {
  e.preventDefault();
  const token = $('reset-token').value;
  const password = $('reset-password').value;
  const errEl = $('reset-error');
  if (!password || password.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; errEl.style.display = 'block'; return; }
  try {
    const endpoint = resetScope === 'admin' ? (API + 'auth.php?action=reset') : (API + 'users.php?action=reset');
    const r = await fetch(endpoint, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({token, password})
    });
    const d = await r.json();
    if (d.success) {
      $('reset-success').textContent = 'Password reset! Sign in with your new password.';
      $('reset-success').style.display = 'block';
      const form = $('auth-reset');
      if (form) form.reset();
      setTimeout(() => showAuthTab('login'), 1500);
    } else {
      errEl.textContent = d.error || 'Reset failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function handleLogout() {
  await fetch(API + 'users.php?action=logout');
  currentUser = null;
  window.location.href = 'access.php';
}

function showAuthTab(tab) {
  document.querySelectorAll('.auth-form').forEach(f => f.style.display = 'none');
  document.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.remove('active'));
  if (tab === 'login') {
    $('auth-login').style.display = 'block';
    $('auth-tab-login').classList.add('active');
  } else if (tab === 'register') {
    $('auth-register').style.display = 'block';
    $('auth-tab-register').classList.add('active');
  } else if (tab === 'forgot') {
    updateForgotResetUI();
    $('auth-forgot').style.display = 'block';
  } else if (tab === 'reset') {
    updateForgotResetUI();
    $('auth-reset').style.display = 'block';
  } else if (tab === 'admin') {
    $('auth-admin').style.display = 'block';
    $('auth-tab-admin').classList.add('active');
  } else if (tab === 'check-email') {
    $('auth-check-email').style.display = 'block';
  }
}

function updateForgotResetUI() {
  const forgotTitle = $('forgot-title');
  const forgotDesc = $('forgot-desc');
  const forgotLabel = $('forgot-label');
  const forgotInput = $('forgot-email');
  const resetTitle = $('reset-title');
  if (resetScope === 'admin') {
    if (forgotTitle) forgotTitle.textContent = 'Admin Forgot Password';
    if (forgotDesc) forgotDesc.textContent = 'Enter your admin username to generate a reset token.';
    if (forgotLabel) forgotLabel.textContent = 'Admin Username';
    if (forgotInput) {
      forgotInput.placeholder = 'admin';
      forgotInput.type = 'text';
    }
    if (resetTitle) resetTitle.textContent = 'Admin Reset Password';
  } else {
    if (forgotTitle) forgotTitle.textContent = 'Forgot Password';
    if (forgotDesc) forgotDesc.textContent = 'Enter your email to receive a reset link.';
    if (forgotLabel) forgotLabel.textContent = 'Email';
    if (forgotInput) {
      forgotInput.placeholder = 'your@email.com';
      forgotInput.type = 'text';
    }
    if (resetTitle) resetTitle.textContent = 'Reset Password';
  }
}

function openForgot(scope) {
  resetScope = scope === 'admin' ? 'admin' : 'user';
  showAuthTab('forgot');
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const username = $('admin-username').value.trim();
  const password = $('admin-password').value;
  const errEl = $('admin-error');
  errEl.style.display = 'none';
  if (!username || !password) { errEl.textContent = 'Please fill in all fields.'; errEl.style.display = 'block'; return; }
  try {
    const r = await fetch(API + 'auth.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({username, password})
    });
    const d = await r.json();
    if (d.success) {
      window.location.href = 'admin.php';
    } else {
      errEl.textContent = d.error || 'Invalid credentials';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

// === Init ===
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  checkSession();
});
