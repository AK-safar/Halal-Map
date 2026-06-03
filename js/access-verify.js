'use strict';

const AUTH_API = 'api/';
let currentRole = 'business';

function authId(id) { return document.getElementById(id); }

function hideAuthMessages() {
  ['auth-error', 'auth-success', 'login-msg', 'reg-msg'].forEach(function(id) {
    var el = authId(id);
    if (el) { el.style.display = 'none'; el.textContent = ''; }
  });
}

function showAuthError(msg) {
  var el = authId('auth-error');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  var succ = authId('auth-success');
  if (succ) succ.style.display = 'none';
}

function showAuthSuccess(msg) {
  var el = authId('auth-success');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  var err = authId('auth-error');
  if (err) err.style.display = 'none';
}

function setRole(role) {
  currentRole = role;
  document.querySelectorAll('.role-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-role') === role);
  });
  hideAuthMessages();
}

function setMode(mode) {
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-auth-nav') === mode);
  });
  document.querySelectorAll('.auth-form').forEach(function(f) { f.classList.remove('active'); });
  var chk = authId('auth-check-email');
  if (chk) chk.classList.remove('active');
  var form = authId((mode === 'login' ? 'auth-login' : mode === 'register' ? 'auth-register' : 'auth-forgot'));
  if (form) form.classList.add('active');
  hideAuthMessages();
}

function showForgot() {
  document.querySelectorAll('.auth-form').forEach(function(f) { f.classList.remove('active'); });
  var chk = authId('auth-check-email');
  if (chk) chk.classList.remove('active');
  document.querySelectorAll('.mode-btn').forEach(function(b) { b.classList.remove('active'); });
  var f = authId('auth-forgot');
  if (f) f.classList.add('active');
  hideAuthMessages();
}

function showLogin() { setMode('login'); }

// === Auth API calls ===
async function handleLogin() {
  var email = authId('login-email').value.trim();
  var password = authId('login-password').value;
  if (!email || !password) { showAuthError('Please fill in all fields.'); return; }
  hideAuthMessages();
  try {
    var r = await fetch(AUTH_API + 'users.php?action=login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    });
    var d = await r.json();
    if (d.success) {
      window.location.href = 'dashboard.html';
      return;
    }
    if (d.email_verified === false) {
      var msg = 'Please verify your email before signing in. <a href="#" class="auth-inline-link" id="resend-from-login" data-email="' + (d.email || email) + '">Resend verification</a>';
      showAuthError(msg);
      var link = authId('resend-from-login');
      if (link) link.addEventListener('click', function(e) { e.preventDefault(); resendVerify(this.getAttribute('data-email')); });
      return;
    }
    showAuthError(d.error || 'Login failed');
  } catch { showAuthError('Connection error'); }
}

async function resendVerify(email) {
  try {
    var r = await fetch(AUTH_API + 'users.php?action=resend-verification', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email })
    });
    var d = await r.json();
    if (d.success) {
      showAuthSuccess('Verification email sent!');
      var devLink = authId('check-email-dev-link');
      if (devLink && d.verification_link) {
        devLink.style.display = 'block';
        var a = devLink.querySelector('a');
        if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
      }
    } else { showAuthError(d.error || 'Failed'); }
  } catch { showAuthError('Connection error'); }
}

async function handleRegister() {
  var name = authId('reg-name').value.trim();
  var email = authId('reg-email').value.trim();
  var password = authId('reg-password').value;
  if (!name || !email || !password) { showAuthError('All fields required.'); return; }
  hideAuthMessages();
  try {
    var r = await fetch(AUTH_API + 'users.php?action=register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, email: email, password: password, role: currentRole })
    });
    var d = await r.json();
    if (!d.success) { showAuthError(d.error || 'Registration failed'); return; }
    var addr = authId('check-email-address');
    if (addr) addr.textContent = email;
    document.querySelectorAll('.auth-form').forEach(function(f) { f.classList.remove('active'); });
    var chk = authId('auth-check-email');
    if (chk) chk.classList.add('active');
    var devLink = authId('check-email-dev-link');
    if (devLink) {
      if (d.verification_link) {
        devLink.style.display = 'block';
        var a = devLink.querySelector('a');
        if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
      } else { devLink.style.display = 'none'; }
    }
  } catch { showAuthError('Connection error'); }
}

async function handleForgot() {
  var email = authId('forgot-email').value.trim();
  if (!email) { showAuthError('Please enter your email.'); return; }
  hideAuthMessages();
  try {
    var r = await fetch(AUTH_API + 'users.php?action=forgot', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email })
    });
    var d = await r.json();
    if (d.success) { showAuthSuccess(d.message || 'Password reset link sent.'); return; }
    showAuthError(d.error || 'Failed to send reset link');
  } catch { showAuthError('Connection error'); }
}

async function resendVerification() {
  var email = authId('check-email-address').textContent;
  var btn = authId('resend-btn');
  var msg = authId('resend-msg');
  if (!email || !btn || !msg) return;
  btn.disabled = true;
  btn.textContent = 'Sending...';
  msg.style.display = 'none';
  try {
    var r = await fetch(AUTH_API + 'users.php?action=resend-verification', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email })
    });
    var d = await r.json();
    msg.textContent = d.success ? 'Verification email sent!' : (d.error || 'Failed');
    msg.style.display = 'block';
    if (d.success && d.verification_link) {
      var devLink = authId('check-email-dev-link');
      if (devLink) {
        devLink.style.display = 'block';
        var a = devLink.querySelector('a');
        if (a) { a.href = d.verification_link; a.textContent = d.verification_link; }
      }
    }
  } catch { msg.textContent = 'Connection error'; msg.style.display = 'block'; }
  btn.disabled = false;
  btn.textContent = 'Resend Email';
}

// === Init ===
document.addEventListener('DOMContentLoaded', function() {
  // Ensure default active state for login form via CSS class
  document.querySelectorAll('.auth-form').forEach(function(f) { f.classList.remove('active'); });
  document.querySelectorAll('.check-email-view').forEach(function(f) { f.classList.remove('active'); });
  var loginForm = authId('auth-login');
  if (loginForm && !loginForm.classList.contains('active')) loginForm.classList.add('active');

  // Bind role toggle
  document.querySelectorAll('.role-btn').forEach(function(btn) {
    btn.addEventListener('click', function() { setRole(btn.getAttribute('data-role')); });
  });

  // Bind mode toggle
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.addEventListener('click', function() { setMode(btn.getAttribute('data-auth-nav')); });
  });

  // Bind auth-nav links (forgot, login back)
  document.querySelectorAll('[data-auth-nav]').forEach(function(el) {
    el.addEventListener('click', function() {
      var nav = el.getAttribute('data-auth-nav');
      if (nav === 'forgot') showForgot();
      else if (nav === 'login') setMode('login');
      else if (nav === 'register') setMode('register');
    });
  });

  // Bind buttons
  var loginBtn = authId('login-btn');
  if (loginBtn) loginBtn.addEventListener('click', handleLogin);

  var regBtn = authId('register-btn');
  if (regBtn) regBtn.addEventListener('click', handleRegister);

  var forgotBtn = authId('forgot-btn');
  if (forgotBtn) forgotBtn.addEventListener('click', handleForgot);

  var resendBtn = authId('resend-btn');
  if (resendBtn) resendBtn.addEventListener('click', resendVerification);

  // Enter key on password fields
  var loginPass = authId('login-password');
  if (loginPass) loginPass.addEventListener('keydown', function(e) { if (e.key === 'Enter') handleLogin(); });
  var regPass = authId('reg-password');
  if (regPass) regPass.addEventListener('keydown', function(e) { if (e.key === 'Enter') handleRegister(); });

  // URL params
  var params = new URLSearchParams(window.location.search);
  var modeParam = params.get('mode');

  if (modeParam === 'register') {
    setMode('register');
  }
});
