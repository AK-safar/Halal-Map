const API = 'api/';
const LANG = (document.documentElement.lang || 'de').slice(0, 2);
let currentUser = null;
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
  const icon = $('theme-icon');
  if (icon) icon.textContent = theme === 'light' ? '☀️' : '🌙';
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

function toggleTheme() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const next = isLight ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
}

// === Auth ===
async function checkSession() {
  try {
    const r = await fetch(API + 'users.php?action=check');
    const d = await r.json();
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
      showView('view-auth');
      showAuthTab('login');
    }
  } catch { showView('view-auth'); showAuthTab('login'); }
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
  $('dashboard').classList.remove('active');
  showView('view-auth');
  showAuthTab('login');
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
      window.location.href = 'admin.html';
    } else {
      errEl.textContent = d.error || 'Invalid credentials';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

function showLogoPreview(url) {
  const container = $('prof-logo-preview');
  if (!container) return;
  const img = container.querySelector('img');
  if (url) {
    img.src = url;
    container.style.display = 'block';
  } else {
    container.style.display = 'none';
  }
}

function showAvatarPreview(url) {
  const container = $('prof-avatar-preview');
  if (!container) return;
  const img = container.querySelector('img');
  if (!url) {
    container.style.display = 'none';
    if (img) img.src = '';
    return;
  }
  if (img) img.src = url;
  container.style.display = 'block';
}

function updateHeaderAvatar() {
  const avatar = $('dash-user-avatar');
  const name = currentUser ? currentUser.name : '';
  const avatarUrl = currentUser ? (currentUser.avatar || currentUser.logo) : '';
  if (avatarUrl) {
    avatar.innerHTML = '<img src="' + esc(avatarUrl) + '" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">';
    avatar.style.background = 'none';
  } else {
    avatar.textContent = name ? name.charAt(0).toUpperCase() : '?';
    avatar.style.background = '';
  }
}

function openProfileFromAvatar() {
  switchTab('profile');
}

function showDashboard() {
  showView('view-dashboard');
  $('dashboard').classList.add('active');
  $('dash-user-name').textContent = currentUser.name;
  updateHeaderAvatar();
  if (currentUser.role === 'user') {
    $('dashboard').classList.add('role-user');
    $('dash-page-title').textContent = 'My Profile';
    loadProfile();
    switchTab('profile');
    return;
  }
  loadOverview();
  switchTab('overview');
  checkUserComplianceStatus();
}

// === Tabs ===
function switchTab(tab) {
  if (currentUser.role === 'user' && !['my-reviews','my-applications','profile'].includes(tab)) tab = 'profile';
  document.querySelectorAll('.dash-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.dash-nav a').forEach(a => a.classList.remove('active'));
  const tabEl = $(tab + '-tab');
  if (tabEl) tabEl.classList.add('active');
  const navEl = document.querySelector('.dash-nav a[data-tab="' + tab + '"]');
  if (navEl) navEl.classList.add('active');
  if (tab === 'overview') loadOverview();
  else if (tab === 'my-businesses') { loadMyBusinesses(); }
  else if (tab === 'my-compliance') loadMyCompliance();
  else if (tab === 'ad-requests') loadAdRequests();
  else if (tab === 'daily-status') loadDailyStatus();
  else if (tab === 'my-reviews') loadMyReviews();
  else if (tab === 'my-jobs') loadMyJobs();
  else if (tab === 'my-applications') loadMyApplications();
  else if (tab === 'profile') loadProfile();
}

// === Overview ===
async function loadOverview() {
  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    const total = businesses.length;
    const pending = businesses.filter(b => b.approval_status === 'pending').length;
    const approved = businesses.filter(b => b.approval_status === 'approved').length;
    const rejected = businesses.filter(b => b.approval_status === 'rejected').length;

    $('ov-total-biz').textContent = total;
    $('ov-pending-biz').textContent = pending;
    $('ov-approved-biz').textContent = approved;
    $('ov-rejected-biz').textContent = rejected;
  } catch {}

  try {
    const r = await fetch(API + 'ad-requests.php');
    const ads = await r.json();
    const adPending = ads.filter(a => a.status === 'pending').length;
    const adActive = ads.filter(a => a.status === 'active' || a.status === 'approved').length;
    $('ov-ad-pending').textContent = adPending;
    $('ov-ad-active').textContent = adActive;
  } catch {}

  try {
    const r = await fetch(API + 'jobs.php?action=my');
    const jobs = await r.json();
    $('ov-total-jobs').textContent = jobs.length;
  } catch {}

  try {
    const r = await fetch(API + 'applications.php');
    const apps = await r.json();
    $('ov-total-apps').textContent = Array.isArray(apps) ? apps.length : 0;
  } catch {}

  try {
    const r = await fetch(API + 'reviews.php?action=my-reviews');
    const rv = await r.json();
    $('ov-total-reviews').textContent = Array.isArray(rv) ? rv.length : 0;
  } catch {}

  loadNotifications();
}

function overviewClick(target) {
  switchTab(target);
}

// === My Business (single profile) ===
async function loadMyBusinesses() {
  $('biz-form-success').style.display = 'none';
  $('biz-form-error').style.display = 'none';
  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    if (Array.isArray(businesses) && businesses.length > 0) {
      fillBusinessForm(businesses[0]);
    } else {
      resetBusinessForm();
    }
  } catch {
    resetBusinessForm();
  }
}

function fillBusinessForm(b) {
  editingBizData = b;
  $('biz-form-id').value = b.id;
  $('biz-form-title').textContent = 'My Business Profile';
  $('biz-submit-btn').textContent = 'Update Business';
  populateBizCategories();
  populateBizStates();
  $('biz-name').value = b.name || '';
  $('biz-category').value = b.category || '';
  $('biz-subcategory').value = b.subcategory || '';
  $('biz-shop-name').value = b.shop_name || '';
  $('biz-street').value = b.street || '';
  $('biz-house-number').value = b.house_number || '';
  $('biz-postal-code').value = b.postal_code || '';
  $('biz-city').value = b.city || '';
  $('biz-state').value = b.state || '';
  $('biz-desc').value = b.description || '';
  $('biz-website').value = b.website || '';
  $('biz-video').value = b.video_url || '';
  $('biz-halal').value = b.halal_reason || '';
  const legalType = b.business_legal_type || '';
  const legalCustom = b.business_legal_type_custom || '';
  if (legalType && !['Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG (haftungsbeschränkt)','GmbH','GmbH & Co. KG','AG','Verein (e.V.)','Stiftung','NGO / Nonprofit','Mosque / Islamic Center','LLC','Ltd.','Inc.'].includes(legalType)) {
    $('biz-legal-type').value = '__other__';
    $('biz-legal-type-other').value = legalType;
  } else {
    $('biz-legal-type').value = legalType;
    $('biz-legal-type-other').value = legalCustom || '';
  }
  toggleLegalTypeCustom();
  renderUserLicense(b);
  renderUserPhotos(b);
  $('user-photo-section').style.display = 'block';
  renderUserThumbnail(b);
  $('user-thumb-section').style.display = 'block';
  renderUserLogo(b);
  $('user-logo-section').style.display = 'block';
}

function viewOnMap(id) {
  window.open('map.html?business=' + id, '_blank');
}

async function deleteBusiness(id) {
  if (!confirm('Delete this business? This action cannot be undone.')) return;
  try {
    const r = await fetch(API + 'user-businesses.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyBusinesses();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting business'); }
}

// === Add/Edit Business ===
function resetBusinessForm() {
  $('biz-form-id').value = '';
  $('biz-form-title').textContent = 'Add New Business';
  $('biz-submit-btn').textContent = 'Submit for Review';
  editingBizData = null;
  document.querySelectorAll('#add-biz-form input, #add-biz-form textarea, #add-biz-form select').forEach(el => {
    if (el.type !== 'button' && el.type !== 'submit') el.value = '';
  });
  $('biz-form-success').style.display = 'none';
  $('biz-form-error').style.display = 'none';
  const ps = $('user-photo-section');
  if (ps) ps.style.display = 'none';
  const ts = $('user-thumb-section');
  if (ts) ts.style.display = 'none';
  const ls = $('user-logo-section');
  if (ls) ls.style.display = 'none';
  populateBizCategories();
}

function toggleLegalTypeCustom() {
  const sel = $('biz-legal-type');
  const wrap = $('biz-legal-type-other-wrap');
  if (wrap) wrap.style.display = sel && sel.value === '__other__' ? 'block' : 'none';
}

function populateBizCategories() {
  const catSelect = $('biz-category');
  const cats = [
    {id:'food_beverage', label:'Food & Beverage'},
    {id:'retail_shopping', label:'Retail & Shopping'},
    {id:'media_marketing', label:'Media & Marketing'},
    {id:'health_wellness', label:'Health & Wellness'},
    {id:'education_culture', label:'Education & Culture'},
    {id:'travel_hospitality', label:'Travel & Hospitality'},
    {id:'professional_services', label:'Professional Services'},
    {id:'sports_recreation', label:'Sports & Recreation'},
    {id:'community', label:'Community & Social'},
    {id:'other', label:'Other'}
  ];
  catSelect.innerHTML = '<option value="">Select category</option>'
    + cats.map(c => '<option value="' + c.id + '">' + c.label + '</option>').join('');
}

function populateBizStates() {
  const stateSelect = $('biz-state');
  const states = [
    'Baden-Württemberg','Bayern','Berlin','Brandenburg','Bremen','Hamburg','Hessen',
    'Mecklenburg-Vorpommern','Niedersachsen','Nordrhein-Westfalen','Rheinland-Pfalz',
    'Saarland','Sachsen','Sachsen-Anhalt','Schleswig-Holstein','Thüringen'
  ];
  stateSelect.innerHTML = '<option value="">Select state</option>'
    + states.map(s => '<option value="' + s + '">' + s + '</option>').join('');
}


async function handleBusinessSubmit(e) {
  e.preventDefault();
  const errEl = $('biz-form-error');
  const successEl = $('biz-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const data = {
    id: $('biz-form-id').value,
    name: $('biz-name').value.trim(),
    category: $('biz-category').value,
    subcategory: $('biz-subcategory').value.trim(),
    shop_name: $('biz-shop-name').value.trim(),
    street: $('biz-street').value.trim(),
    house_number: $('biz-house-number').value.trim(),
    postal_code: $('biz-postal-code').value.trim(),
    city: $('biz-city').value.trim(),
    state: $('biz-state').value,
    description: $('biz-desc').value.trim(),
    website: $('biz-website').value.trim(),
    video_url: $('biz-video').value.trim(),
    halal_reason: $('biz-halal').value.trim(),
    business_legal_type: $('biz-legal-type').value === '__other__' ? '' : $('biz-legal-type').value,
    business_legal_type_custom: $('biz-legal-type').value === '__other__' ? $('biz-legal-type-other').value.trim() : ''
  };

  if (!data.name) { errEl.textContent = 'Business name is required.'; errEl.style.display = 'block'; return; }
  if (!data.category) { errEl.textContent = 'Please select a category.'; errEl.style.display = 'block'; return; }

  const isEdit = !!data.id;
  const url = API + 'user-businesses.php';
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const r = await fetch(url, {
      method, headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const d = await r.json();
    if (d.success) {
      successEl.textContent = isEdit ? 'Business updated! It will be reviewed by an admin.' : 'Business submitted! It is pending review by an admin.';
      successEl.style.display = 'block';
      if (!isEdit) document.querySelectorAll('#add-biz-form input, #add-biz-form textarea, #add-biz-form select').forEach(el => {
        if (el.type !== 'button' && el.type !== 'submit') el.value = '';
      });
      loadMyBusinesses();
    } else {
      errEl.textContent = d.error || 'Save failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

let editingBizData = null;

async function editBusiness(id) {
  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    const b = businesses.find(x => x.id === id);
    if (!b) { alert('Business not found'); return; }
    editingBizData = b;

    $('biz-form-id').value = b.id;
    $('biz-form-title').textContent = 'My Business Profile';
    $('biz-submit-btn').textContent = 'Update Business';
    populateBizCategories();
    populateBizStates();
    $('biz-name').value = b.name || '';
    $('biz-category').value = b.category || '';
    $('biz-subcategory').value = b.subcategory || '';
    $('biz-shop-name').value = b.shop_name || '';
    $('biz-street').value = b.street || '';
    $('biz-house-number').value = b.house_number || '';
    $('biz-postal-code').value = b.postal_code || '';
    $('biz-city').value = b.city || '';
    $('biz-state').value = b.state || '';
    $('biz-desc').value = b.description || '';
    $('biz-website').value = b.website || '';
    $('biz-video').value = b.video_url || '';
    $('biz-halal').value = b.halal_reason || '';
    const legalType = b.business_legal_type || '';
    const legalCustom = b.business_legal_type_custom || '';
    if (legalType && !['Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG (haftungsbeschränkt)','GmbH','GmbH & Co. KG','AG','Verein (e.V.)','Stiftung','NGO / Nonprofit','Mosque / Islamic Center','LLC','Ltd.','Inc.'].includes(legalType)) {
      $('biz-legal-type').value = '__other__';
      $('biz-legal-type-other').value = legalType;
    } else {
      $('biz-legal-type').value = legalType;
      $('biz-legal-type-other').value = legalCustom || '';
    }
    toggleLegalTypeCustom();
    $('biz-form-success').style.display = 'none';
    $('biz-form-error').style.display = 'none';
    renderUserLicense(b);
    renderUserPhotos(b);
    $('user-photo-section').style.display = 'block';
    renderUserThumbnail(b);
    $('user-thumb-section').style.display = 'block';
    renderUserLogo(b);
    $('user-logo-section').style.display = 'block';
    switchTab('my-businesses');
    setTimeout(() => document.getElementById('biz-form-wrap').scrollIntoView({behavior:'smooth'}), 100);
  } catch { alert('Error loading business'); }
}

function h(s) { return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function renderUserLogo(b) {
  const preview = $('user-logo-preview');
  const removeBtn = $('user-logo-remove-btn');
  if (!preview) return;
  if (b.logo) {
    preview.innerHTML = '<img src="' + h(b.logo) + '" style="width:64px;height:64px;border-radius:8px;object-fit:cover;border:1px solid var(--border);">';
    if (removeBtn) removeBtn.style.display = 'inline-block';
  } else {
    preview.innerHTML = '';
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

async function uploadUserLogo() {
  const fileInput = $('user-logo-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('logo', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await fetch(API + 'upload-logo.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function removeUserLogo() {
  const id = $('biz-form-id').value;
  if (!id || !confirm('Remove this logo?')) return;
  try {
    const r = await fetch(API + 'upload-logo.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, source: 'user', remove: true})
    });
    const d = await r.json();
    if (d.success) editBusiness(id);
    else alert(d.error || 'Remove failed');
  } catch { alert('Error removing logo'); }
}

function renderUserLicense(b) {
  const preview = $('user-license-preview');
  const removeBtn = $('user-license-remove-btn');
  if (!preview) return;
  if (b.trade_license) {
    const ext = (b.trade_license.split('.').pop() || '').toLowerCase();
    if (ext === 'pdf') {
      preview.innerHTML = '<a href="' + h(b.trade_license) + '" target="_blank" style="font-size:12px;">📄 View License PDF</a>';
    } else {
      preview.innerHTML = '<img src="' + h(b.trade_license) + '" style="max-width:160px;max-height:80px;border-radius:6px;border:1px solid var(--border);">';
    }
    if (removeBtn) removeBtn.style.display = 'inline-block';
  } else {
    preview.innerHTML = '';
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

async function uploadUserLicense() {
  const fileInput = $('user-license-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('license', fileInput.files[0]);
  fd.append('business_id', id);
  try {
    const r = await fetch(API + 'upload-license.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function removeUserLicense() {
  const id = $('biz-form-id').value;
  if (!id || !confirm('Remove license?')) return;
  try {
    const r = await fetch(API + 'upload-license.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, remove: true})
    });
    const d = await r.json();
    if (d.success) editBusiness(id);
    else alert(d.error || 'Remove failed');
  } catch { alert('Error removing license'); }
}

function renderUserPhotos(b) {
  const list = $('user-photos-list');
  if (!list) return;
  const photos = b.photos || [];
  if (!photos.length) {
    list.innerHTML = '<div style="font-size:12px;color:var(--text-muted);">No photos yet</div>';
    return;
  }
  list.innerHTML = photos.map(p =>
    '<div style="position:relative;width:60px;height:60px;border-radius:6px;overflow:hidden;border:1px solid var(--border);flex-shrink:0;">'
    + '<img src="' + h(p) + '" style="width:100%;height:100%;object-fit:cover;display:block;" />'
    + '<button class="btn btn-sm" style="position:absolute;top:2px;right:2px;width:18px;height:18px;padding:0;font-size:9px;line-height:1;border-radius:50%;background:rgba(239,68,68,0.85);color:#fff;border:none;cursor:pointer;" onclick="deleteUserPhoto(\'' + h(b.id) + '\',\'' + h(p) + '\')">✕</button>'
    + '</div>'
  ).join('');
}

async function uploadUserPhoto() {
  const fileInput = $('user-photo-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('photo', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await fetch(API + 'upload-photo.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function deleteUserPhoto(bizId, url) {
  if (!confirm('Remove this photo?')) return;
  try {
    const r = await fetch(API + 'delete-photo.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: bizId, photo_url: url, source: 'user'})
    });
    const d = await r.json();
    if (d.success) {
      editBusiness(bizId);
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Delete error'); }
}

function renderUserThumbnail(b) {
  const preview = $('user-thumb-preview');
  if (!preview) return;
  if (b.thumbnail_image_url) {
    preview.innerHTML = '<div style="position:relative;display:inline-block;">'
      + '<img src="' + h(b.thumbnail_image_url) + '" style="width:100%;max-width:320px;border-radius:8px;border:1px solid var(--border);aspect-ratio:16/9;object-fit:cover;display:block;" />'
      + '<button class="btn btn-sm" style="position:absolute;top:6px;right:6px;width:24px;height:24px;padding:0;font-size:10px;line-height:1;border-radius:50%;background:rgba(239,68,68,0.85);color:#fff;border:none;cursor:pointer;" onclick="deleteUserThumbnail(\'' + h(b.id) + '\')">✕</button>'
      + '</div>';
  } else {
    preview.innerHTML = '<div style="width:100%;max-width:320px;border-radius:8px;border:1px dashed var(--border);aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--text-muted);">No thumbnail</div>';
  }
}

async function uploadUserThumbnail() {
  const fileInput = $('user-thumb-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('thumbnail', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await fetch(API + 'upload-thumbnail.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function deleteUserThumbnail(id) {
  if (!confirm('Remove this thumbnail?')) return;
  try {
    const r = await fetch(API + 'delete-thumbnail.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, source: 'user'})
    });
    const d = await r.json();
    if (d.success) {
      editBusiness(id);
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Delete error'); }
}

// === Ad Requests ===
var editingAdReqId = null;

async function loadAdRequests() {
  populateAdCategories();
  populateAdState();
  const tbody = $('ad-table-body');
  const empty = $('ad-empty');
  try {
    const r = await fetch(API + 'ad-requests.php');
    const requests = await r.json();
    if (!requests.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    tbody.innerHTML = requests.sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).map(r => {
      const statusLabel = {pending:'Pending', approved:'Approved', rejected:'Rejected', active:'Active', expired:'Expired'}[r.status] || r.status;
      const badgeClass = {pending:'badge-yellow', approved:'badge-blue', rejected:'badge-red', active:'badge-green', expired:'badge-gray'}[r.status] || 'badge-gray';
      var editBtn = r.status === 'pending'
        ? '<button class="btn btn-sm" onclick="editAdRequest(\'' + r.id + '\')">Edit</button>'
        : '';
      var deleteBtn = r.status === 'rejected'
        ? '<button class="btn btn-sm btn-danger" onclick="deleteAdRequest(\'' + r.id + '\')">Delete</button>'
        : '';
      return '<tr><td>' + esc(r.title || '-') + '</td>'
        + '<td>' + esc(r.business_name || '-') + '</td>'
        + '<td>' + esc(r.target_city || '-') + '</td>'
        + '<td>' + esc(r.target_category || '-') + '</td>'
        + '<td>' + formatDate(r.start_date) + '</td>'
        + '<td>' + formatDate(r.end_date) + '</td>'
        + '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>'
        + '<td>' + formatDate(r.created_at) + '</td>'
        + '<td>' + editBtn + ' ' + deleteBtn + '</td></tr>';
    }).join('');
  } catch {
    tbody.innerHTML = '';
    empty.style.display = 'block';
  }
}

function editAdRequest(id) {
  fetch(API + 'ad-requests.php').then(function(r){ return r.json(); }).then(function(requests){
    var req = requests.find(function(x){ return x.id === id; });
    if (!req) return;
    editingAdReqId = id;
    $('ad-business-name').value = req.business_name || '';
    $('ad-campaign-title').value = req.title || '';
    $('ad-campaign-desc').value = req.description || '';
    $('ad-target-state').value = req.target_state || '';
    populateAdCities();
    $('ad-target-city').value = req.target_city || '';
    $('ad-target-category').value = req.target_category || '';
    $('ad-start-date').value = req.start_date || '';
    $('ad-end-date').value = req.end_date || '';
    $('ad-budget').value = req.budget || '';
    $('ad-notes').value = req.notes || '';
    $('ad-submit-btn').textContent = 'Update Request';
    $('ad-request-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function cancelAdEdit() {
  editingAdReqId = null;
  $('ad-request-form').reset();
  $('ad-submit-btn').textContent = 'Submit Request';
}

async function handleAdRequestSubmit(e) {
  e.preventDefault();
  const errEl = $('ad-form-error');
  const successEl = $('ad-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const title = $('ad-campaign-title').value.trim();
  if (!title) { errEl.textContent = 'Campaign title is required.'; errEl.style.display = 'block'; return; }

  var dataObj = {
    business_name: $('ad-business-name').value.trim(),
    title: title,
    description: $('ad-campaign-desc').value.trim(),
    target_state: $('ad-target-state').value,
    target_city: $('ad-target-city').value,
    target_category: $('ad-target-category').value,
    start_date: $('ad-start-date').value,
    end_date: $('ad-end-date').value,
    budget: $('ad-budget').value.trim(),
    notes: $('ad-notes').value.trim()
  };

  var method = 'POST';
  if (editingAdReqId) {
    dataObj.id = editingAdReqId;
    method = 'PUT';
  }

  var fd = new FormData();
  fd.append('data', JSON.stringify(dataObj));
  var fileInput = $('ad-banner-file');
  if (fileInput && fileInput.files && fileInput.files[0]) {
    fd.append('banner_image', fileInput.files[0]);
  }

  try {
    var r = await secureFetch(API + 'ad-requests.php', {
      method: method, body: fd
    });
    var d = await r.json();
    if (d.success) {
      successEl.textContent = editingAdReqId ? 'Ad request updated!' : 'Ad request submitted! It is pending review by an admin.';
      successEl.style.display = 'block';
      cancelAdEdit();
      $('ad-request-form').reset();
      loadAdRequests();
    } else {
      errEl.textContent = d.error || 'Submit failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function deleteAdRequest(id) {
  if (!confirm('Delete this rejected ad request?')) return;
  try {
    const r = await fetch(API + 'ad-requests.php', {
      method: 'DELETE',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) {
      loadAdRequests();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Connection error'); }
}

// === Job Postings ===
async function loadMyJobs() {
  const tbody = $('job-table-body');
  const empty = $('job-empty');
  try {
    const filter = $('job-list-status-filter').value;
    const r = await fetch(API + 'jobs.php');
    let all = await r.json();
    if (!Array.isArray(all)) all = [];
    const email = currentUser?.email;
    let jobs = email ? all.filter(j => j.submittedBy === email) : [];
    if (filter !== 'all') jobs = jobs.filter(j => j.status === filter);
    if (!jobs.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    tbody.innerHTML = jobs.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(j => {
      const labels = {pending:'Pending', active:'Active', inactive:'Inactive'};
      const cls = {pending:'badge-yellow', active:'badge-green', inactive:'badge-red'};
      return '<tr><td><span style="font-weight:600;">' + esc(j.title) + '</span></td>'
        + '<td>' + esc(j.employmentType || '-') + '</td>'
        + '<td>' + esc(j.location || '-') + '</td>'
        + '<td><span class="badge ' + (cls[j.status] || 'badge-gray') + '">' + (labels[j.status] || j.status) + '</span></td>'
        + '<td>' + formatDate(j.createdAt) + '</td>'
        + '<td><div class="action-btns">'
        + '<button class="btn btn-sm btn-outline" onclick="editJob(\'' + j.id + '\')">Edit</button>'
        + '<button class="btn btn-sm btn-danger" onclick="deleteJob(\'' + j.id + '\')">Delete</button>'
        + '</div></td></tr>';
    }).join('');
  } catch {
    tbody.innerHTML = '';
    empty.style.display = 'block';
  }
}

function resetJobForm() {
  $('job-form-id').value = '';
  $('job-form').reset();
  $('job-form-success').style.display = 'none';
  $('job-form-error').style.display = 'none';
  $('job-cancel-btn').style.display = 'none';
}

async function handleJobSubmit(e) {
  e.preventDefault();
  const errEl = $('job-form-error');
  const successEl = $('job-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const isEdit = !!$('job-form-id').value;
  const data = {
    id: isEdit ? $('job-form-id').value : undefined,
    businessName: $('job-business').value.trim(),
    title: $('job-title').value.trim(),
    employmentType: $('job-type').value,
    location: $('job-location').value.trim(),
    description: $('job-description').value.trim(),
    category: $('job-category').value.trim(),
    submittedBy: currentUser?.email
  };

  if (!data.title) { errEl.textContent = 'Job title is required.'; errEl.style.display = 'block'; return; }
  if (!data.businessName) { errEl.textContent = 'Business name is required.'; errEl.style.display = 'block'; return; }
  if (!data.employmentType) { errEl.textContent = 'Employment type is required.'; errEl.style.display = 'block'; return; }
  if (!data.description) { errEl.textContent = 'Description is required.'; errEl.style.display = 'block'; return; }

  const method = isEdit ? 'PUT' : 'POST';

  try {
    const r = await fetch(API + 'jobs.php', {
      method, headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const d = await r.json();
    if (d.success) {
      successEl.textContent = isEdit ? 'Job posting updated!' : 'Job submitted for review!';
      successEl.style.display = 'block';
      if (!isEdit) resetJobForm();
      loadMyJobs();
    } else {
      errEl.textContent = d.error || 'Save failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function editJob(id) {
  try {
    const r = await fetch(API + 'jobs.php');
    let all = await r.json();
    if (!Array.isArray(all)) all = [];
    const j = all.find(x => x.id === id);
    if (!j) { alert('Job not found'); return; }

    $('job-form-id').value = j.id;
    $('job-business').value = j.businessName || '';
    $('job-title').value = j.title || '';
    $('job-type').value = j.employmentType || '';
    $('job-location').value = j.location || '';
    $('job-description').value = j.description || '';
    $('job-category').value = j.category || '';
    $('job-form-success').style.display = 'none';
    $('job-form-error').style.display = 'none';
    $('job-cancel-btn').style.display = 'inline-block';
    switchTab('my-jobs');
    $('my-jobs-tab').querySelector('.form-section').scrollIntoView({behavior:'smooth'});
  } catch { alert('Error loading job'); }
}

async function deleteJob(id) {
  if (!confirm('Delete this job posting? This action cannot be undone.')) return;
  try {
    const r = await fetch(API + 'jobs.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyJobs();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting job'); }
}

// === Profile ===
async function loadProfile() {
  try {
    const r = await fetch(API + 'users.php?action=me');
    const d = await r.json();
    if (d.user) {
      $('prof-name').value = d.user.name || '';
      $('prof-email').value = d.user.email || '';
      $('prof-phone').value = d.user.phone || '';
      $('prof-company').value = d.user.company || '';
      $('prof-avatar').value = d.user.avatar || '';
      $('prof-logo').value = d.user.logo || '';
      if (currentUser) {
        currentUser.logo = d.user.logo || '';
        currentUser.avatar = d.user.avatar || '';
      }
      showAvatarPreview(d.user.avatar || '');
      showLogoPreview(d.user.logo || '');
    }
  } catch {}
  $('prof-success').style.display = 'none';
  $('prof-error').style.display = 'none';
  updateHeaderAvatar();
  const reviewsEl = $('reviews-section');
  if (reviewsEl) reviewsEl.style.display = (currentUser && currentUser.role === 'user') ? 'block' : 'none';
  // Skip compliance profile for normal users
  if (currentUser && currentUser.role !== 'user') loadUserComplianceForm();
}

async function handleProfileSubmit(e) {
  e.preventDefault();
  const errEl = $('prof-error');
  const successEl = $('prof-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const fileInput = $('prof-logo-file');
  const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;
  const avatarFileInput = $('prof-avatar-file');
  const hasAvatarFile = avatarFileInput && avatarFileInput.files && avatarFileInput.files.length > 0;

  if (hasFile || hasAvatarFile) {
    // Use FormData for file upload
    const fd = new FormData();
    fd.append('name', $('prof-name').value.trim());
    fd.append('email', $('prof-email').value.trim());
    fd.append('phone', $('prof-phone').value.trim());
    fd.append('company', $('prof-company').value.trim());
    fd.append('avatar', $('prof-avatar').value.trim());
    fd.append('logo', $('prof-logo').value.trim());
    fd.append('new_password', $('prof-password').value);
    if (hasFile) fd.append('logo_file', fileInput.files[0]);
    if (hasAvatarFile) fd.append('avatar_file', avatarFileInput.files[0]);

    if (!$('prof-name').value.trim()) { errEl.textContent = 'Name is required.'; errEl.style.display = 'block'; return; }

    try {
      const r = await fetch(API + 'users.php?action=profile', { method: 'PUT', body: fd });
      const d = await r.json();
      if (d.success) {
        successEl.textContent = 'Profile updated!';
        successEl.style.display = 'block';
        $('prof-password').value = '';
        if (currentUser) {
          currentUser.avatar = d.avatar || $('prof-avatar').value.trim();
          currentUser.logo = d.logo || $('prof-logo').value.trim();
          updateHeaderAvatar();
          showAvatarPreview(currentUser.avatar);
          showLogoPreview(currentUser.logo);
        }
      } else {
        errEl.textContent = d.error || 'Update failed';
        errEl.style.display = 'block';
      }
    } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
  } else {
    // Use JSON (no file)
    const data = {
      name: $('prof-name').value.trim(),
      email: $('prof-email').value.trim(),
      phone: $('prof-phone').value.trim(),
      company: $('prof-company').value.trim(),
      avatar: $('prof-avatar').value.trim(),
      logo: $('prof-logo').value.trim(),
      new_password: $('prof-password').value
    };

    if (!data.name) { errEl.textContent = 'Name is required.'; errEl.style.display = 'block'; return; }

    try {
      const r = await fetch(API + 'users.php?action=profile', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data)
      });
      const d = await r.json();
      if (d.success) {
        successEl.textContent = 'Profile updated!';
        successEl.style.display = 'block';
        $('prof-password').value = '';
        if (currentUser) {
          currentUser.name = data.name;
          currentUser.avatar = data.avatar;
          currentUser.logo = data.logo;
          updateHeaderAvatar();
          showAvatarPreview(currentUser.avatar);
          showLogoPreview(currentUser.logo);
        }
      } else {
        errEl.textContent = d.error || 'Update failed';
        errEl.style.display = 'block';
      }
    } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
  }
}

// === Notifications ===
async function loadNotifications() {
  try {
    const r = await fetch(API + 'notifications.php');
    const notifs = await r.json();
    const unread = notifs.filter(n => !n.read).length;

    const list = $('notif-list');
    if (notifs.length) {
      list.innerHTML = notifs.slice(0, 10).map(n =>
        '<div class="notif-item' + (n.read ? '' : ' unread') + '" onclick="markNotifRead(\'' + n.id + '\')">'
        + '<div class="notif-title">' + esc(n.title) + '</div>'
        + '<div class="notif-msg">' + esc(n.message) + '</div>'
        + '<div class="notif-time">' + timeAgo(n.created_at) + '</div></div>'
      ).join('');
    } else {
      list.innerHTML = '<div class="empty-state"><p>No notifications</p></div>';
    }
  } catch {}
}

async function markNotifRead(id) {
  await fetch(API + 'notifications.php', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({id})
  });
  loadNotifications();
}

// === Helpers ===
function formatDate(d) {
  if (!d) return '-';
  try { return new Date(d).toLocaleDateString('de-DE'); } catch { return d; }
}

function timeAgo(d) {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  if (days < 7) return days + 'd ago';
  return formatDate(d);
}

// === Mobile toggle ===
function toggleMobileMenu() {
  document.querySelector('.dash-sidebar').classList.toggle('mobile-open');
}

// === Init ===
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  // Auth tab switching
  document.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => showAuthTab(btn.dataset.tab));
  });

  // Show forgot password
  document.querySelectorAll('.forgot-link').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      if (el.classList.contains('admin-forgot-link')) {
        openForgot('admin');
      } else {
        resetScope = 'user';
        showAuthTab('forgot');
      }
    });
  });

  // Back to login from forgot
  document.querySelectorAll('.back-to-login').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      showAuthTab('login');
    });
  });

  // Clear errors on input
  document.querySelectorAll('.auth-card input').forEach(el => {
    el.addEventListener('input', () => {
      const parent = el.closest('.auth-form');
      if (parent) {
        const err = parent.querySelector('.auth-error');
        if (err) err.style.display = 'none';
      }
    });
  });

  checkSession();
});

// ====== Business Dashboard: Applications ======
async function loadMyApplications() {
  const listEl = $('biz-app-list');
  const emptyEl = $('biz-app-empty');
  if (!listEl) return;

  try {
    const r = await fetch(API + 'applications.php');
    const apps = await r.json();
    if (!Array.isArray(apps) || apps.length === 0) {
      listEl.innerHTML = '';
      if (emptyEl) emptyEl.style.display = 'block';
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    const statusFilter = $('biz-app-status-filter')?.value || 'all';
    let filtered = apps;
    if (statusFilter !== 'all') filtered = apps.filter(a => a.status === statusFilter);

    const statusColors = { new: '#3b82f6', reviewed: '#f59e0b', shortlisted: '#22c55e', rejected: '#ef4444' };
    const statusLabels = { new: 'New', reviewed: 'Reviewed', shortlisted: 'Shortlisted', rejected: 'Rejected' };

    listEl.innerHTML = filtered.map(a => {
      const sc = statusColors[a.status] || '#6b7280';
      const cvLink = a.cvFilePath
        ? '<a href="' + esc(a.cvFilePath) + '" target="_blank" style="color:var(--accent);text-decoration:none;font-size:12px;">Download CV</a>'
        : '';
      return '<div style="background:var(--section-bg);border:1px solid var(--border);border-radius:12px;padding:14px 16px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;cursor:pointer;" onclick="bizViewApplication(\'' + a.id + '\')">'
        + '<div style="flex:1;min-width:200px;">'
        + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        + '<strong style="font-size:14px;">' + esc(a.applicantName) + '</strong>'
        + '<span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:10px;font-weight:600;background:' + sc + '20;color:' + sc + ';text-transform:uppercase;">' + (statusLabels[a.status] || a.status) + '</span>'
        + '</div>'
        + '<div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">' + esc(a.jobTitle) + '</div>'
        + '<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">' + esc(a.applicantEmail) + (a.applicantCity ? ' · ' + esc(a.applicantCity) : '') + '</div>'
        + '</div>'
        + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;">'
        + (cvLink ? cvLink : '')
        + '<span style="color:var(--text-muted);font-size:11px;">' + new Date(a.submittedAt).toLocaleDateString() + '</span>'
        + '</div>'
        + '</div>';
    }).join('');
  } catch (e) {
    if (emptyEl) emptyEl.style.display = 'block';
  }
}

function bizViewApplication(appId) {
  // Fetch latest apps and find the one with this id
  fetch(API + 'applications.php').then(r => r.json()).then(apps => {
    const app = Array.isArray(apps) ? apps.find(a => a.id === appId) : null;
    if (!app) return;

    const statusColors = { new: '#3b82f6', reviewed: '#f59e0b', shortlisted: '#22c55e', rejected: '#ef4444' };
    const sc = statusColors[app.status] || '#6b7280';
    const cvHtml = app.cvFilePath
      ? '<a href="' + esc(app.cvFilePath) + '" target="_blank" style="display:inline-flex;align-items:center;gap:4px;padding:8px 14px;background:var(--section-bg);border:1px solid var(--border);border-radius:8px;text-decoration:none;color:var(--accent);font-size:13px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download CV</a>'
      : '<span style="color:var(--text-secondary);font-size:12px;">No CV uploaded</span>';

    const statusOptions = ['new', 'reviewed', 'shortlisted', 'rejected'].map(s =>
      '<option value="' + s + '" ' + (s === app.status ? 'selected' : '') + '>' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>'
    ).join('');

    // Create a modal overlay
    const overlay = document.createElement('div');
    overlay.id = 'biz-app-modal';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };

    overlay.innerHTML = '<div style="background:var(--bg);border-radius:16px;max-width:540px;width:100%;max-height:85vh;overflow-y:auto;padding:24px;box-shadow:0 20px 60px rgba(0,0,0,0.3);">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">'
      + '<div>'
      + '<div style="font-size:18px;font-weight:700;">' + esc(app.applicantName) + '</div>'
      + '<div style="font-size:13px;color:var(--accent);">' + esc(app.jobTitle) + '</div>'
      + '</div>'
      + '<span style="display:inline-block;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;background:' + sc + '20;color:' + sc + ';text-transform:uppercase;">' + (app.status.charAt(0).toUpperCase() + app.status.slice(1)) + '</span>'
      + '</div>'
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;font-size:13px;">'
      + '<div><strong>Email:</strong><br><a href="mailto:' + esc(app.applicantEmail) + '" style="color:var(--accent);text-decoration:none;">' + esc(app.applicantEmail) + '</a></div>'
      + (app.applicantPhone ? '<div><strong>Phone:</strong><br>' + esc(app.applicantPhone) + '</div>' : '')
      + (app.applicantCity ? '<div><strong>City:</strong><br>' + esc(app.applicantCity) + '</div>' : '')
      + '<div><strong>Job Title:</strong><br>' + esc(app.applicantJobTitle || '—') + '</div>'
      + (app.yearsExperience ? '<div><strong>Experience:</strong><br>' + esc(app.yearsExperience) + ' yrs</div>' : '')
      + '</div>'
      + (app.skills ? '<div style="margin-bottom:10px;font-size:13px;"><strong>Skills:</strong><br>' + esc(app.skills) + '</div>' : '')
      + (app.coverMessage ? '<div style="margin-bottom:10px;font-size:13px;background:var(--section-bg);padding:12px;border-radius:10px;border:1px solid var(--border);"><strong>Cover Message:</strong><br>' + esc(app.coverMessage) + '</div>' : '')
      + '<div style="margin-bottom:12px;font-size:13px;"><strong>CV:</strong><br>' + cvHtml + '</div>'
      + (app.portfolioUrl ? '<div style="margin-bottom:12px;font-size:13px;"><strong>Portfolio:</strong><br><a href="' + esc(app.portfolioUrl) + '" target="_blank" style="color:var(--accent);text-decoration:none;">' + esc(app.portfolioUrl) + '</a></div>' : '')
      + '<div style="margin-bottom:12px;font-size:12px;color:var(--text-secondary);"><strong>Submitted:</strong> ' + new Date(app.submittedAt).toLocaleDateString() + '</div>'
      + '<div style="margin-bottom:14px;">'
      + '<label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Update Status</label>'
      + '<select id="biz-app-status-select" style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--input-bg);color:var(--input-text);font-size:13px;">' + statusOptions + '</select>'
      + '</div>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end;">'
      + '<button class="btn btn-outline btn-sm" onclick="document.getElementById(\'biz-app-modal\').remove()">Close</button>'
      + '<button class="btn btn-primary btn-sm" onclick="bizUpdateAppStatus(\'' + app.id + '\')">Save Status</button>'
      + '</div>'
      + '</div>';

    document.body.appendChild(overlay);
  }).catch(() => {});
}

async function bizUpdateAppStatus(appId) {
  const select = document.getElementById('biz-app-status-select');
  if (!select) return;
  const newStatus = select.value;
  try {
    const r = await fetch(API + 'applications.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: appId, status: newStatus })
    });
    const d = await r.json();
    if (d.success) {
      const modal = document.getElementById('biz-app-modal');
      if (modal) modal.remove();
      loadMyApplications();
    } else {
      alert(d.error || 'Update failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

// ====== Daily Status (Stories) ======
async function loadDailyStatus() {
  const form = $('story-form');
  const noBiz = $('story-no-business');
  const currentEl = $('story-current');

  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    const approved = Array.isArray(businesses) ? businesses.filter(b => b.approval_status === 'approved') : [];

    if (approved.length === 0) {
      form.style.display = 'none';
      noBiz.style.display = 'flex';
      currentEl.style.display = 'none';
      return;
    }

    noBiz.style.display = 'none';
    form.style.display = 'block';

    const select = $('story-business-select');
    select.innerHTML = approved.map(b =>
      '<option value="' + esc(b.id) + '">' + esc(b.name || b.id) + '</option>'
    ).join('');

    // Check if any business already has an active story
    try {
      const sr = await fetch(API + 'stories.php');
      const allStories = await sr.json();
      const bizIds = approved.map(b => b.id);
      const myStories = Array.isArray(allStories) ? allStories.filter(s => bizIds.includes(s.business_id)) : [];
      if (myStories.length > 0) {
        showCurrentStory(myStories[0]);
      } else {
        currentEl.style.display = 'none';
      }
    } catch {
      currentEl.style.display = 'none';
    }

    // Select the business that already has a story
    if (currentEl.style.display !== 'none') {
      const bizId = currentEl.dataset.businessId;
      if (bizId) { select.value = bizId; }
    }
  } catch (e) {
    console.warn('loadDailyStatus error:', e);
    form.style.display = 'none';
    noBiz.style.display = 'flex';
  }
}

function showCurrentStory(story) {
  const el = $('story-current');
  el.style.display = 'block';
  el.dataset.businessId = story.business_id;
  el.dataset.storyId = story.id;

  const preview = $('story-current-preview');
  preview.innerHTML = story.media_urls.slice(0, 3).map(u => {
    const isVid = story.story_type === 'video';
    return isVid
      ? '<video src="' + u + '" style="width:60px;height:80px;border-radius:6px;object-fit:cover;border:1px solid var(--border);" muted></video>'
      : '<img src="' + u + '" style="width:60px;height:80px;border-radius:6px;object-fit:cover;border:1px solid var(--border);" />';
  }).join('');
  if (story.media_urls.length > 3) {
    preview.innerHTML += '<div style="width:60px;height:80px;border-radius:6px;background:var(--field-bg);display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--text-muted);">+' + (story.media_urls.length - 3) + '</div>';
  }

  $('story-current-type').textContent = story.story_type === 'video' ? '🎬 Video' : '📷 ' + story.media_urls.length + ' photos';
  $('story-current-time').textContent = story.time_ago || '';
  $('story-current-expires').textContent = 'Expires in ' + formatRemaining(story.remaining_seconds);
}

function formatRemaining(secs) {
  if (secs <= 0) return 'expired';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return h + 'h ' + m + 'm';
  return m + 'm';
}

function toggleStoryType() {
  const isPhotos = document.querySelector('input[name="story-type"]:checked').value === 'photos';
  $('story-photos-field').style.display = isPhotos ? 'block' : 'none';
  $('story-video-field').style.display = isPhotos ? 'none' : 'block';
}

// Preview selected photos
$('story-photos')?.addEventListener('change', function() {
  const preview = $('story-photos-preview');
  preview.innerHTML = '';
  for (const file of this.files) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = document.createElement('img');
      img.src = e.target.result;
      img.style.cssText = 'width:60px;height:60px;border-radius:6px;object-fit:cover;border:1px solid var(--border);';
      preview.appendChild(img);
    };
    reader.readAsDataURL(file);
  }
});

// Video trim controls with visual timeline + frame preview
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
}

$('story-video')?.addEventListener('change', function() {
  const list = document.getElementById('user-video-trim-list');
  list.innerHTML = '';
  for (let i = 0; i < Math.min(this.files.length, 5); i++) {
    const file = this.files[i];
    const div = document.createElement('div');
    div.style.cssText = 'padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);';
    div.innerHTML = '<div style="font-size:13px;font-weight:600;margin-bottom:4px;">Video ' + (i + 1) + ': ' + esc(file.name) + ' <span style="font-weight:400;color:var(--text-muted);font-size:12px;">(' + formatFileSize(file.size) + ')</span></div>'
      + '<div id="uv-dur-' + i + '" style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">Loading preview...</div>'
      + '<div class="uv-track-' + i + '" style="position:relative;height:70px;border-radius:8px;background:#0d0d1a;border:1px solid rgba(255,255,255,0.1);cursor:pointer;user-select:none;touch-action:none;overflow:hidden;">'
        + '<div class="uv-loadbar-' + i + '" style="position:absolute;bottom:0;left:0;height:3px;background:linear-gradient(90deg,#007aff,#00d4ff);border-radius:2px;width:0%;z-index:4;transition:width 0.3s;"></div>'
        + '<canvas class="uv-canvas-' + i + '" style="width:100%;height:100%;display:block;position:absolute;top:0;left:0;z-index:0;"></canvas>'
        + '<div class="uv-range-' + i + '" style="position:absolute;top:0;bottom:0;left:0;right:0;background:rgba(0,122,255,0.25);border-radius:8px;pointer-events:none;z-index:1;"></div>'
        + '<div class="uv-hl-start uv-hl-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;left:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
        + '<div class="uv-hr-end uv-hr-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-right:-2px;right:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
      + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:5px;color:var(--text);">'
        + '<span class="uv-t-start-' + i + '">0.0s</span>'
        + '<span style="color:var(--text-muted);font-size:11px;">&#9664; drag handles &#9654;</span>'
        + '<span class="uv-t-end-' + i + '">0.0s</span>'
      + '</div>'
      + '<input type="hidden" id="uv-start-' + i + '" value="0">'
      + '<input type="hidden" id="uv-end-' + i + '" value="">';
    list.appendChild(div);

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.src = url;

    video.onloadedmetadata = function() {
      const dur = video.duration;
      const durEl = document.getElementById('uv-dur-' + i);
      if (durEl) durEl.textContent = 'Duration: ' + dur.toFixed(1) + 's (trim max 30s)';

      const canvas = div.querySelector('.uv-canvas-' + i);
      const track = div.querySelector('.uv-track-' + i);
      const hEnd = div.querySelector('.uv-hr-' + i);
      const hStart = div.querySelector('.uv-hl-' + i);
      const range = div.querySelector('.uv-range-' + i);
      const tStart = div.querySelector('.uv-t-start-' + i);
      const tEnd = div.querySelector('.uv-t-end-' + i);
      const inEnd = document.getElementById('uv-end-' + i);

      // ---- Sample frames onto canvas -----
      function sampleFrames() {
        const cw = track.offsetWidth;
        const ch = track.offsetHeight;
        if (cw === 0) { setTimeout(sampleFrames, 50); return; }
        canvas.width = cw * 2;
        canvas.height = ch * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = '#0d0d1a';
        ctx.fillRect(0, 0, cw, ch);

        const numFrames = 12;
        const frameW = cw / numFrames;
        const loadBar = div.querySelector('.uv-loadbar-' + i);
        let frameIdx = 0;

        function onSeeked() {
          ctx.drawImage(video, frameIdx * frameW, 0, frameW, ch);
          frameIdx++;
          if (loadBar) loadBar.style.width = Math.round((frameIdx / numFrames) * 100) + '%';
          if (frameIdx >= numFrames) {
            video.removeEventListener('seeked', onSeeked);
            if (loadBar) loadBar.style.display = 'none';
            finishSetup();
          } else {
            video.currentTime = (frameIdx / numFrames) * dur;
          }
        }
        video.addEventListener('seeked', onSeeked);
        video.currentTime = 0;
      }

      function finishSetup() {
        const maxDur = Math.min(30, dur);
        const endPct = ((dur - maxDur) / dur) * 100;
        if (endPct > 0) hEnd.style.right = endPct + '%';
        tEnd.textContent = maxDur.toFixed(1) + 's';
        if (inEnd) inEnd.value = maxDur.toFixed(1);

        // ---- Drag logic -----
        let dragging = null;
        function getPct(clientX) {
          const rect = track.getBoundingClientRect();
          return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
        }
        function updateRange() {
          const sl = parseFloat(hStart.style.left) || 0;
          const sr = parseFloat(hEnd.style.right) || 0;
          range.style.left = sl + '%';
          range.style.right = sr + '%';
          const startTime = (sl / 100) * dur;
          const endTime = dur - (sr / 100) * dur;
          tStart.textContent = startTime.toFixed(1) + 's';
          tEnd.textContent = endTime.toFixed(1) + 's';
          document.getElementById('uv-start-' + i).value = startTime.toFixed(1);
          document.getElementById('uv-end-' + i).value = endTime.toFixed(1);
        }
        function onDown(e) {
          e.preventDefault();
          const el = e.target.closest('[class^="uv-hl-"], [class^="uv-hr-"]');
          if (!el) return;
          dragging = el.classList.contains('uv-hl-' + i) ? 'start' : 'end';
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
          document.addEventListener('touchmove', onMove, { passive: false });
          document.addEventListener('touchend', onUp);
        }
        function onMove(e) {
          e.preventDefault();
          const t = e.touches ? e.touches[0] : e;
          const pct = getPct(t.clientX);
          if (dragging === 'start') {
            const endLeft = 100 - (parseFloat(hEnd.style.right) || 0);
            hStart.style.left = Math.min(pct, Math.max(0, endLeft - 2)) + '%';
          } else {
            const startLeft = parseFloat(hStart.style.left) || 0;
            hEnd.style.right = Math.max(0, 100 - Math.max(pct, startLeft + 2)) + '%';
          }
          updateRange();
        }
        function onUp() {
          dragging = null;
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          document.removeEventListener('touchmove', onMove);
          document.removeEventListener('touchend', onUp);
        }
        hStart.addEventListener('mousedown', onDown);
        hEnd.addEventListener('mousedown', onDown);
        hStart.addEventListener('touchstart', onDown, { passive: false });
        hEnd.addEventListener('touchstart', onDown, { passive: false });

        URL.revokeObjectURL(url);
      }

      sampleFrames();
    };
  }
});

async function loadMyReviews() {
  const tbody = $('reviews-table-body');
  const empty = $('reviews-empty');
  if (!tbody) return;
  try {
    const r = await fetch(API + 'reviews.php?action=my-reviews');
    const reviews = await r.json();
    const table = $('reviews-table');
    if (!Array.isArray(reviews) || reviews.length === 0) {
      table.classList.add('is-hidden');
      empty.style.display = 'block';
      return;
    }
    table.classList.remove('is-hidden');
    empty.style.display = 'none';
    tbody.innerHTML = reviews.map(rv => {
      const statusClass = rv.status === 'approved' ? 'status-approved' : rv.status === 'pending' ? 'status-pending' : 'status-rejected';
      return `<tr>
        <td>${esc(rv.business_name || rv.business_id)}</td>
        <td>${esc(rv.user_name)}</td>
        <td>${'★'.repeat(Math.round(rv.rating))} ${rv.rating}</td>
        <td style="max-width:250px;">${esc(rv.comment || '')}</td>
        <td><span class="status-badge ${statusClass}">${rv.status}</span></td>
        <td style="font-size:11px;">${rv.created_at ? new Date(rv.created_at).toLocaleDateString() : ''}</td>
      </tr>`;
    }).join('');
    // mark as read
    fetch(API + 'reviews.php?action=mark-read', { method: 'GET' }).catch(() => {});
  } catch {
    if (tbody) tbody.innerHTML = '';
  }
}

async function handleStorySubmit(e) {
  e.preventDefault();
  const submitBtn = $('story-submit-btn');
  const progressEl = document.getElementById('story-processing');
  const progressBar = document.getElementById('story-progress-bar');
  const progressText = document.getElementById('story-progress-text');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Posting...';
  progressEl.style.display = 'block';
  progressBar.style.animation = 'loadingPulse 1.5s infinite';

  const cancelBtn = document.getElementById('story-cancel-btn');
  const controller = new AbortController();
  let cancelled = false;
  cancelBtn.style.display = '';
  cancelBtn.onclick = function () {
    cancelled = true;
    controller.abort();
    cancelBtn.style.display = 'none';
    progressText.textContent = 'Cancelling...';
  };

  const errEl = $('story-form-error');
  const successEl = $('story-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const businessId = $('story-business-select').value;
  const storyType = document.querySelector('input[name="story-type"]:checked').value;
  const formData = new FormData();
  formData.append('business_id', businessId);
  formData.append('story_type', storyType);

  if (storyType === 'photos') {
    const fileInput = $('story-photos');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one photo.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    if (fileInput.files.length > 5) {
      errEl.textContent = 'Maximum 5 photos allowed.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    for (const file of fileInput.files) {
      formData.append('media[]', file);
    }
    progressText.textContent = 'Uploading photos...';
  } else {
    const fileInput = $('story-video');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one video.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    // Client-side size check (server limit is ~20MB, check at 18MB)
    for (const f of fileInput.files) {
      if (f.size > 450 * 1024 * 1024) {
        errEl.textContent = 'Video "' + f.name + '" is too large (' + (f.size / 1024 / 1024).toFixed(1) + 'MB). Maximum file size is 450MB. Please use a smaller video or reduce quality before uploading.';
        errEl.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Post Story';
        progressEl.style.display = 'none';
        return;
      }
    }
    for (let i = 0; i < fileInput.files.length; i++) {
      formData.append('media[]', fileInput.files[i]);
      const startEl = document.getElementById('uv-start-' + i);
      const endEl = document.getElementById('uv-end-' + i);
      formData.append('start_time[]', startEl ? startEl.value : '0');
      formData.append('end_time[]', endEl ? endEl.value : '');
    }
    progressText.textContent = 'Uploading ' + fileInput.files.length + ' video(s)...';
  }

  try {
    progressText.textContent = 'Compressing and processing...';
    const r = await secureFetch(API + 'stories.php', {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
    const d = await r.json();
    progressEl.style.display = 'none';
    if (d.success) {
      successEl.textContent = 'Story posted successfully! It will appear on the map for 24 hours.';
      successEl.style.display = 'block';
      $('story-photos').value = '';
      $('story-photos-preview').innerHTML = '';
      $('story-video').value = '';
      document.getElementById('user-video-trim-list').innerHTML = '';
      loadDailyStatus();
    } else {
      errEl.textContent = d.error || 'Failed to post story.';
      errEl.style.display = 'block';
    }
  } catch (err) {
    progressEl.style.display = 'none';
    if (cancelled || err.name === 'AbortError') {
      errEl.textContent = 'Upload cancelled.';
    } else {
      errEl.textContent = 'Connection error: ' + (err.message || 'unknown');
    }
    errEl.style.display = 'block';
  }
  cancelBtn.onclick = null;
  submitBtn.disabled = false;
  submitBtn.textContent = 'Post Story';
}

async function deleteCurrentStory() {
  const el = $('story-current');
  const storyId = el.dataset.storyId;
  if (!storyId) return;
  if (!confirm('Delete this story? This cannot be undone.')) return;

  try {
    const r = await secureFetch(API + 'stories.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: storyId })
    });
    const d = await r.json();
    if (d.success) {
      el.style.display = 'none';
      $('story-form-success').textContent = 'Story deleted.';
      $('story-form-success').style.display = 'block';
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (err) {
    alert('Error: ' + (err.message || 'unknown'));
  }
}

// === User Compliance Profile ===
async function checkUserComplianceStatus() {
  try {
    const [qR, bR] = await Promise.all([
      fetch(API + 'compliance.php?action=questions'),
      fetch(API + 'user-businesses.php')
    ]);
    const questions = await qR.json();
    const businesses = await bR.json();
    const banner = $('compliance-banner');
    if (!banner) return;
    const activeQ = Array.isArray(questions) ? questions.filter(q => q.is_active !== false) : [];
    if (activeQ.length === 0) { banner.style.display = 'none'; return; }
    const myBiz = Array.isArray(businesses) && businesses.length > 0 ? businesses[0] : null;
    if (!myBiz) { banner.style.display = 'none'; return; }
    const aR = await fetch(API + 'compliance.php?action=answers&business_id=' + myBiz.id);
    const existing = await aR.json();
    const answeredIds = Array.isArray(existing) ? existing.map(a => a.question_id) : [];
    const answeredCount = activeQ.filter(q => answeredIds.includes(q.id)).length;
    const completed = answeredCount >= activeQ.length;
    if (completed) {
      banner.style.display = 'block';
      banner.innerHTML = '<div style="display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#059669,#10b981);color:#fff;border-radius:8px;padding:10px 14px;">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>'
        + '<div style="flex:1;"><div style="font-weight:600;font-size:13px;">Compliance Completed</div><div style="font-size:11px;opacity:0.9;">Your halal compliance profile is complete.</div></div>'
        + '<button class="btn" style="background:rgba(255,255,255,0.2);color:#fff;font-weight:600;font-size:11px;padding:5px 12px;border:1px solid rgba(255,255,255,0.3);border-radius:6px;cursor:pointer;flex-shrink:0;" onclick="switchTab(\'my-compliance\')">Edit</button>'
        + '</div>';
    } else {
      banner.style.display = 'block';
      banner.innerHTML = '<div style="display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;border-radius:8px;padding:10px 14px;">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
        + '<div style="flex:1;"><div style="font-weight:600;font-size:13px;">Complete Your Compliance</div><div style="font-size:11px;opacity:0.9;">Answer a few questions to earn your halal compliance badge.</div></div>'
        + '<button class="btn" style="background:rgba(255,255,255,0.2);color:#fff;font-weight:600;font-size:11px;padding:5px 12px;border:1px solid rgba(255,255,255,0.3);border-radius:6px;cursor:pointer;flex-shrink:0;" onclick="switchTab(\'my-compliance\')">Get Started</button>'
        + '</div>';
    }
  } catch {
    const banner = $('compliance-banner');
    if (banner) banner.style.display = 'none';
  }
}

async function loadUserComplianceForm() {
  const section = $('profile-compliance-section');
  const container = $('profile-compliance-questions');
  if (!section || !container) return;
  try {
    const r = await fetch(API + 'compliance.php?action=questions');
    const questions = await r.json();
    if (!Array.isArray(questions) || questions.length === 0) {
      section.style.display = 'none';
      return;
    }
    section.style.display = 'block';

    // Load existing answers
    const ar = await fetch(API + 'compliance.php?action=user-answers');
    const existing = await ar.json();
    const answerMap = {};
    if (Array.isArray(existing)) existing.forEach(a => { answerMap[a.question_id] = a.answer; });

    container.innerHTML = questions.map((q, i) => {
      const val = answerMap[q.id] || '';
      return '<div style="border:1px solid var(--border);border-radius:8px;padding:10px;">'
        + '<div style="font-size:13px;font-weight:500;margin-bottom:6px;">' + (i + 1) + '. ' + esc(q.question_text) + '</div>'
        + (q.description ? '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">' + esc(q.description) + '</div>' : '')
        + '<div style="display:flex;gap:12px;">'
        + '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;font-size:13px;">'
          + '<input type="radio" name="ucq-' + q.id + '" value="yes" ' + (val === 'yes' ? 'checked' : '') + '> '
          + (LANG === 'de' ? 'Ja' : 'Yes')
        + '</label>'
        + '<label style="display:flex;align-items:center;gap:4px;cursor:pointer;font-size:13px;">'
          + '<input type="radio" name="ucq-' + q.id + '" value="no" ' + (val === 'no' ? 'checked' : '') + '> '
          + (LANG === 'de' ? 'Nein' : 'No')
        + '</label>'
        + (q.is_required ? '<span style="font-size:10px;color:var(--accent);margin-left:auto;">*' + (LANG === 'de' ? ' erforderlich' : ' required') + '</span>' : '')
        + '</div>'
        + '</div>';
    }).join('');
    $('profile-compliance-msg').textContent = '';
  } catch {
    section.style.display = 'none';
  }
}

async function saveUserCompliance() {
  const questions = document.querySelectorAll('#profile-compliance-questions input[type="radio"]');
  const answerMap = {};
  questions.forEach(input => {
    if (input.checked) {
      const qId = input.name.replace('ucq-', '');
      answerMap[qId] = input.value;
    }
  });
  const answers = Object.keys(answerMap).map(qId => ({ question_id: qId, answer: answerMap[qId] }));
  const msg = $('profile-compliance-msg');
  if (answers.length === 0) {
    msg.textContent = 'Please answer at least one question.';
    msg.style.color = 'var(--red)';
    return;
  }
  try {
    const r = await fetch(API + 'compliance.php?action=user-answers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers })
    });
    const d = await r.json();
    if (d.success) {
      msg.textContent = 'Compliance answers saved!';
      msg.style.color = 'var(--green)';
      // Hide banner if visible
      const banner = $('compliance-banner');
      if (banner) banner.style.display = 'none';
    } else {
      msg.textContent = d.error || 'Save failed';
      msg.style.color = 'var(--red)';
    }
  } catch {
    msg.textContent = 'Connection error';
    msg.style.color = 'var(--red)';
  }
}

// === Compliance Tab (business-level) ===
async function loadMyCompliance() {
  const container = $('compliance-questions-container');
  if (!container) return;
  container.innerHTML = '<p>Loading questions...</p>';

  try {
    const [qR, bR] = await Promise.all([
      fetch(API + 'compliance.php?action=questions'),
      fetch(API + 'user-businesses.php')
    ]);
    const questions = await qR.json();
    const businesses = await bR.json();
    const myBiz = Array.isArray(businesses) && businesses.length > 0 ? businesses[0] : null;

    if (!myBiz) {
      container.innerHTML = '<p class="empty-state">Please create your business profile first.</p>';
      return;
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      container.innerHTML = '<p class="empty-state">No compliance questions available yet.</p>';
      return;
    }

    const activeQ = questions.filter(q => q.is_active !== false);
    if (activeQ.length === 0) {
      container.innerHTML = '<p class="empty-state">No compliance questions available yet.</p>';
      return;
    }

    // Load existing answers for this business
    const aR = await fetch(API + 'compliance.php?action=answers&business_id=' + myBiz.id);
    const existing = await aR.json();
    const answerMap = {};
    if (Array.isArray(existing)) existing.forEach(a => { answerMap[a.question_id] = a.answer; });

    container.innerHTML = '<form id="compliance-form">'
      + activeQ.map((q, i) => {
          const val = answerMap[q.id] || '';
          return '<div class="compliance-q-item">'
            + '<div class="compliance-q-text">' + (i + 1) + '. ' + esc(q.question_text) + '</div>'
            + (q.description ? '<div class="compliance-q-desc">' + esc(q.description) + '</div>' : '')
            + '<div class="compliance-q-options">'
            + '<label class="compliance-q-label"><input type="radio" name="cq-' + q.id + '" value="yes" ' + (val === 'yes' ? 'checked' : '') + '> ' + (LANG === 'de' ? 'Ja' : 'Yes') + '</label>'
            + '<label class="compliance-q-label"><input type="radio" name="cq-' + q.id + '" value="no" ' + (val === 'no' ? 'checked' : '') + '> ' + (LANG === 'de' ? 'Nein' : 'No') + '</label>'
            + (q.is_required ? '<span class="compliance-q-required">*' + (LANG === 'de' ? ' erforderlich' : ' required') + '</span>' : '')
            + '</div></div>';
        }).join('')
      + '<div class="compliance-actions">'
        + '<button type="submit" class="btn btn-primary">' + (LANG === 'de' ? 'Speichern' : 'Save Answers') + '</button>'
        + ' <span id="compliance-save-msg" style="font-size:13px;"></span>'
      + '</div>'
      + '</form>';

    $('compliance-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('compliance-save-msg');
      msg.textContent = 'Saving...';
      msg.style.color = 'var(--text-muted)';
      const inputs = document.querySelectorAll('#compliance-form input[type="radio"]:checked');
      const answerArr = [];
      inputs.forEach(inp => {
        const qId = inp.name.replace('cq-', '');
        answerArr.push({ question_id: qId, answer: inp.value });
      });
      try {
        const r = await fetch(API + 'compliance.php?action=answers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ business_id: myBiz.id, answers: answerArr })
        });
        const d = await r.json();
        if (d.success) {
          msg.textContent = 'Compliance answers saved!';
          msg.style.color = 'var(--green)';
          checkUserComplianceStatus();
          loadMyCompliance();
        } else {
          msg.textContent = d.error || 'Save failed';
          msg.style.color = 'var(--red)';
        }
      } catch {
        msg.textContent = 'Connection error';
        msg.style.color = 'var(--red)';
      }
    });
  } catch {
    container.innerHTML = '<p>Error loading compliance data.</p>';
  }
}
