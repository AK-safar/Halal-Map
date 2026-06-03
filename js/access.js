/**
 * Access page functionality
 * Handles user authentication (login, register, forgot password)
 */

const API = 'api/';
let currentRole = 'business';
let csrfToken = '';

function $(id) { return document.getElementById(id); }

async function fetchCsrf() {
  try {
    const r = await fetch(API + 'auth.php?action=csrf');
    const d = await r.json();
    csrfToken = d.csrf_token || '';
  } catch {}
}

function authHeaders(extra) {
  const h = {'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken};
  return extra ? {...h, ...extra} : h;
}

function setRole(role) {
  currentRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.toggle('active', b.dataset.role === role));
  hideMessages();
}

function setMode(mode) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  const form = $('form-' + mode);
  if (form) form.classList.add('active');
  document.getElementById('check-email').classList.remove('active');
  hideMessages();
}

function showForgot() {
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  $('form-forgot').classList.add('active');
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  hideMessages();
}

function showLogin() {
  setMode('login');
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === 'login'));
}

function hideMessages() {
  const err = $('auth-error'); if (err) { err.style.display = 'none'; err.textContent = ''; }
  const suc = $('auth-success'); if (suc) { suc.style.display = 'none'; suc.textContent = ''; }
}

function showError(msg) {
  const el = $('auth-error');
  el.textContent = msg; el.style.display = 'block';
  const suc = $('auth-success'); suc.style.display = 'none';
}

function showSuccess(msg) {
  const el = $('auth-success');
  el.textContent = msg; el.style.display = 'block';
  const err = $('auth-error'); err.style.display = 'none';
}

async function handleLogin() {
  const email = $('login-email').value.trim();
  const password = $('login-password').value;
  if (!email || !password) { showError('Please fill in all fields.'); return; }
  hideMessages();
  try {
    const endpoint = currentRole === 'admin'
      ? API + 'auth.php?action=login'
      : API + 'users.php?action=login';
    const body = currentRole === 'admin'
      ? JSON.stringify({username: email, password})
      : JSON.stringify({email, password});
    const r = await fetch(endpoint, {
      method: 'POST', headers: authHeaders(),
      body
    });
    const d = await r.json();
    if (d.success) {
      var role = (d.user && d.user.role) || currentRole;
      window.location.href = role === 'admin' ? 'admin.php' : (role === 'business' || role === 'business_user') ? 'dashboard.php' : 'user.php';
    } else if (d.email_verified === false) {
      showError('Please verify your email before signing in. <a href="#" id="resend-verify-link" style="color:var(--accent);">Resend verification</a>');
      document.getElementById('resend-verify-link').addEventListener('click', (e) => {
        e.preventDefault();
        resendVerify(d.email || email);
      });
    } else {
      showError(d.error || 'Login failed');
    }
  } catch { showError('Connection error'); }
}

async function resendVerify(email) {
  try {
    const r = await fetch(API + 'users.php?action=resend-verification', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({email})
    });
    const d = await r.json();
    if (d.success) {
      showSuccess('Verification email sent!');
      if (d.verification_link) {
        const devLink = $('check-email-dev-link');
        if (devLink) {
          devLink.style.display = 'block';
          const a = devLink.querySelector('a');
          if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
        }
      }
    } else {
      showError(d.error || 'Failed');
    }
  } catch { showError('Connection error'); }
}

async function handleRegister() {
  const name = $('reg-name').value.trim();
  const email = $('reg-email').value.trim();
  const password = $('reg-password').value;
  if (!name || !email || !password) { showError('All fields required.'); return; }
  hideMessages();
  try {
    const r = await fetch(API + 'users.php?action=register', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({name, email, password, role: currentRole === 'admin' ? 'admin' : currentRole === 'business' ? 'business' : 'user'})
    });
    const d = await r.json();
    if (d.success) {
      $('check-email-address').textContent = email;
      $('auth-error').style.display = 'none';
      $('auth-success').style.display = 'none';
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      $('check-email').classList.add('active');
      const devLink = $('check-email-dev-link');
      if (devLink && d.verification_link) {
        devLink.style.display = 'block';
        const a = devLink.querySelector('a');
        if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
      }
    } else {
      showError(d.error || 'Registration failed');
    }
  } catch { showError('Connection error'); }
}

async function resendVerification() {
  const email = $('check-email-address').textContent;
  if (!email) return;
  const btn = $('resend-btn');
  const msg = $('resend-msg');
  btn.disabled = true; btn.textContent = 'Sending...';
  msg.style.display = 'none';
  try {
    const r = await fetch(API + 'users.php?action=resend-verification', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({email})
    });
    const d = await r.json();
    if (d.success) {
      msg.textContent = 'Verification email sent!';
      msg.style.display = 'block';
      if (d.verification_link) {
        const devLink = $('check-email-dev-link');
        if (devLink) {
          devLink.style.display = 'block';
          const a = devLink.querySelector('a');
          if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
        }
      }
    } else {
      msg.textContent = d.error || 'Failed';
      msg.style.display = 'block';
    }
  } catch { msg.textContent = 'Connection error'; msg.style.display = 'block'; }
  btn.disabled = false; btn.textContent = 'Resend Email';
}

async function handleForgot() {
  const email = $('forgot-email').value.trim();
  if (!email) { showError('Please enter your email.'); return; }
  hideMessages();
  try {
    const r = await fetch(API + 'users.php?action=forgot', {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({email})
    });
    const d = await r.json();
    if (d.success) {
      showSuccess(d.message || 'Check your email for reset instructions.');
    } else {
      showError(d.error || 'Error');
    }
  } catch { showError('Connection error'); }
}

/**
 * Google Sign-In callback
 * Called by Google Identity Services after user authenticates via Google.
 * The response contains an id_token that we send to our backend for verification.
 */
async function handleGoogleCredential(response) {
  if (!response || !response.credential) {
    showError('Google authentication failed.');
    return;
  }
  hideMessages();
  try {
    const r = await fetch(API + 'google-auth.php', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        id_token: response.credential,
        role: currentRole === 'business' ? 'business_user' : 'normal_user'
      })
    });
    const d = await r.json();
    if (d.success) {
      window.location.href = d.redirect || 'dashboard.php';
    } else {
      showError(d.error || 'Google sign-in failed');
    }
  } catch {
    showError('Connection error during Google sign-in');
  }
}

/**
 * Initialize Google One Tap / Sign-In
 * Called after the GSI library loads.
 */
window.handleGoogleCredential = handleGoogleCredential;

document.addEventListener('DOMContentLoaded', async () => {
  await fetchCsrf();
  // Role toggle buttons
  document.querySelectorAll('.role-btn').forEach(btn => {
    btn.addEventListener('click', () => setRole(btn.dataset.role));
  });

  // Mode toggle buttons
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  // Login button
  const loginBtn = document.querySelector('#form-login .auth-submit');
  if (loginBtn) {
    loginBtn.addEventListener('click', handleLogin);
  }

  // Register button
  const regBtn = document.querySelector('#form-register .auth-submit');
  if (regBtn) {
    regBtn.addEventListener('click', handleRegister);
  }

  // Forgot password button
  const forgotBtn = document.querySelector('#form-forgot .auth-submit');
  if (forgotBtn) {
    forgotBtn.addEventListener('click', handleForgot);
  }

  // Forgot link
  const forgotLink = document.querySelector('.forgot-link');
  if (forgotLink) {
    forgotLink.addEventListener('click', showForgot);
  }

  // Back to login link
  const backLinks = document.querySelectorAll('.auth-link a');
  backLinks.forEach(link => {
    link.addEventListener('click', showLogin);
  });

  // Resend verification button
  const resendBtn = document.getElementById('resend-btn');
  if (resendBtn) {
    resendBtn.addEventListener('click', resendVerification);
  }

  // Enter key support
  document.querySelectorAll('input').forEach(inp => {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const activeForm = document.querySelector('.auth-form.active');
        if (activeForm) {
          const btn = activeForm.querySelector('.auth-submit');
          if (btn) btn.click();
        }
      }
    });
  });

  // Theme
  const saved = localStorage.getItem('halal_theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.setAttribute('data-theme', saved === 'light' ? 'light' : '');
  }
});
