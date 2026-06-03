'use strict';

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
  if (!avatar) return;
  const name = currentUser ? (currentUser.display_name || currentUser.name) : '';
  const avatarUrl = currentUser ? currentUser.avatar : '';
  if (avatarUrl) {
    avatar.innerHTML = '<img src="' + esc(avatarUrl) + '" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">';
    avatar.style.background = 'none';
  } else {
    avatar.textContent = name ? name.charAt(0).toUpperCase() : '?';
    avatar.style.background = '';
  }
}

function getDisplayName(user) {
  return user ? (user.display_name || user.name || 'User') : 'User';
}

function openProfileFromAvatar() {
  switchTab('settings');
}

function showDashboard() {
  if ((currentUser.role === 'business' || currentUser.role === 'business_user' || currentUser.business_owner) && window.location.pathname.indexOf('user.php') !== -1) {
    window.location.href = 'dashboard.php';
    return;
  }
  showView('view-dashboard');
  $('dashboard').classList.add('active');
  $('dash-user-name').textContent = currentUser.display_name || currentUser.name;
  updateHeaderAvatar();
  if (currentUser.role === 'user' || currentUser.role === 'normal_user') {
    $('dashboard').classList.add('role-user');
    $('dash-page-title').textContent = 'My Profile';
    loadProfile();
    switchTab('settings');
    return;
  }
  loadOverview();
  switchTab('overview');
  checkUserComplianceStatus();
  // check unread reviews
  fetch(API + 'reviews.php?action=unread-count')
    .then(r => r.json())
    .then(d2 => {
      const notif = document.getElementById('review-notif');
      if (notif) {
        if (d2.count > 0) {
          notif.textContent = d2.count;
          notif.classList.remove('is-hidden');
        } else {
          notif.classList.add('is-hidden');
        }
      }
    }).catch(() => {});
}

function switchTab(tab) {
  if ((currentUser.role === 'user' || currentUser.role === 'normal_user') && !['my-job-applied','my-reviews','my-reports','settings'].includes(tab)) tab = 'settings';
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
  else if (tab === 'my-reports') loadMyReports();
  else if (tab === 'my-events') loadUserEvents();
  else if (tab === 'my-jobs') loadMyJobs();
  else if (tab === 'my-applications') loadMyApplications();
  else if (tab === 'my-job-applied') loadMyJobApplied();
  else if (tab === 'settings') loadProfile();
}

async function loadOverview() {
  // Fetch all data in parallel
  const [bizRes, adsRes, jobsRes, appsRes, rvRes, compRes, storiesRes, reportsRes, evtRes] = await Promise.all([
    fetch(API + 'user-businesses.php').catch(() => null),
    fetch(API + 'ad-requests.php').catch(() => null),
    fetch(API + 'jobs.php?action=my').catch(() => null),
    fetch(API + 'applications.php').catch(() => null),
    fetch(API + 'reviews.php?action=my-reviews').catch(() => null),
    fetch(API + 'compliance.php?action=all-scores').catch(() => null),
    fetch(API + 'stories.php?action=list&all=1').catch(() => null),
    fetch(API + 'story-reports.php').catch(() => null),
    fetch(API + 'events.php').catch(() => null)
  ]);

  const businesses = bizRes ? await bizRes.json().catch(() => []) : [];
  const total = businesses.length;
  $('ov-total-biz').textContent = total;
  if (total > 0) {
    const b = businesses[0];
    const complete = !!(b.name && b.category && b.street && b.house_number && b.postal_code && b.city && b.state);
    updateOverviewProfileStatus(complete);
  } else {
    updateOverviewProfileStatus(false);
  }

  const ads = adsRes ? await adsRes.json().catch(() => []) : [];
  $('ov-ads').textContent = Array.isArray(ads) ? ads.length : 0;

  const jobs = jobsRes ? await jobsRes.json().catch(() => []) : [];
  $('ov-jobs').textContent = Array.isArray(jobs) ? jobs.length : 0;

  const apps = appsRes ? await appsRes.json().catch(() => []) : [];
  $('ov-apps').textContent = Array.isArray(apps) ? apps.length : 0;

  const rv = rvRes ? await rvRes.json().catch(() => []) : [];
  $('ov-reviews').textContent = Array.isArray(rv) ? rv.length : 0;

  // Compliance: show score only (no badge label)
  const scores = compRes ? await compRes.json().catch(() => []) : [];
  if (Array.isArray(scores) && businesses.length > 0) {
    const myBizId = businesses[0].id;
    const myScore = scores.find(s => s.business_id === myBizId);
    $('ov-compliance').textContent = myScore ? (myScore.total_score ?? '—') + ' / 5' : '—';
  } else {
    $('ov-compliance').textContent = '—';
  }

  // Stories: count active stories for this user's business
  const stories = storiesRes ? await storiesRes.json().catch(() => []) : [];
  let storyCount = 0;
  if (Array.isArray(stories) && businesses.length > 0) {
    const myBizId = businesses[0].id;
    storyCount = stories.filter(s => s.business_id === myBizId && s.is_active).length;
  }
  $('ov-stories').textContent = storyCount;

  // Reports: count reports on this user's business stories
  const reports = reportsRes ? await reportsRes.json().catch(() => []) : [];
  let reportCount = 0;
  if (Array.isArray(reports) && businesses.length > 0) {
    const myBizId = businesses[0].id;
    reportCount = reports.filter(r => r.business_id === myBizId).length;
  }
  $('ov-reports').textContent = reportCount;

  const events = evtRes ? await evtRes.json().catch(() => []) : [];
  var userEvtCount = Array.isArray(events) ? events.filter(function(e) {
    return e.created_by_user_id === (currentUser ? currentUser.id : null);
  }).length : 0;
  $('ov-events').textContent = userEvtCount;

  initNotifCenter('notif-center-container', { role: (currentUser && currentUser.role) || 'user' });
}

function updateOverviewProfileStatus(complete) {
  const el = document.getElementById('biz-profile-status');
  if (!el) return;
  if (complete) {
    el.innerHTML =
      '<div class="biz-status biz-status-complete">'
      + '<svg class="biz-status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
      + '<div><strong>Profile Complete</strong> &mdash; Your business profile is complete and ready for display on the map.</div>'
      + '</div>';
  } else {
    el.innerHTML =
      '<div class="biz-status biz-status-incomplete">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
      + '<div><strong>Profile Incomplete</strong> &mdash; Your business will not appear on the map until you complete all required fields (name, category, street, house number, postal code, city, state).</div>'
      + '</div>';
  }
}

function overviewClick(target) {
  switchTab(target);
}

// Legacy notification functions replaced by notification-center.js

function formatDate(d) {
  if (!d) return '-';
  try { return new Date(d).toLocaleDateString('de-DE'); } catch { return d; }
}

function timeAgo(d) {
  if (!d) return '';
  // Server sends UTC dates without timezone info; treat as UTC
  var dateStr = d;
  if (typeof d === 'string' && d.indexOf('Z') === -1 && d.indexOf('+') === -1) dateStr = d.replace(' ', 'T') + 'Z';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  if (days < 7) return days + 'd ago';
  return formatDate(d);
}

function toggleMobileMenu() {
  document.querySelector('.dash-sidebar').classList.toggle('mobile-open');
}

// Real-time sync polling
let _lastBizData = null;
let _bizPollTimer = null;
let _pollInterval = null;

function previewUserAvatar(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (ev) {
    var img = document.querySelector('#prof-avatar-preview img');
    if (img) { img.src = ev.target.result; img.style.display = 'inline-block'; }
  };
  reader.readAsDataURL(file);
}

async function changeUserPassword() {
  var current = document.getElementById('prof-current-password').value;
  var newPw = document.getElementById('prof-password').value;
  var msg = document.getElementById('settings-msg');
  if (!current) { if (msg) msg.innerHTML = '<span class="badge badge-red">Current password is required</span>'; return; }
  if (newPw.length < 6) { if (msg) msg.innerHTML = '<span class="badge badge-red">Password must be at least 6 characters</span>'; return; }
  try {
    var r = await secureFetch(API + 'users.php?action=profile', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({current_password: current, new_password: newPw})
    });
    if (!r.ok) { if (msg) msg.innerHTML = '<span class="badge badge-red">Server error (' + r.status + ')</span>'; return; }
    var d = await r.json();
    if (d.success) {
      if (msg) msg.innerHTML = '<span class="badge badge-green">Password updated</span>';
      document.getElementById('prof-current-password').value = '';
      document.getElementById('prof-password').value = '';
    } else {
      if (msg) msg.innerHTML = '<span class="badge badge-red">' + (d.error || 'Failed') + '</span>';
    }
  } catch(e) { if (msg) msg.innerHTML = '<span class="badge badge-red">Error: ' + (e.message || e) + '</span>'; }
}

function startBizSyncPolling() {
  if (_bizPollTimer) clearInterval(_bizPollTimer);
  _bizPollTimer = setInterval(pollBizChanges, 15000);
  pollBizChanges();
}

function stopBizSyncPolling() {
  if (_pollInterval) { clearInterval(_pollInterval); _pollInterval = null; }
}

async function pollBizChanges() {
  const tab = document.querySelector('.dash-tab.active');
  if (!tab || tab.id === 'settings-tab' || tab.id === 'profile-tab') return;
  // Skip if user is on My Business tab and form has unsaved changes
  if (tab.id === 'my-businesses-tab') {
    const formId = document.getElementById('biz-form-id');
    if (formId && formId.value && editingBizData) {
      const current = {name:$('biz-name')?.value,category:$('biz-category')?.value,street:$('biz-street')?.value,city:$('biz-city')?.value};
      const saved = {name:editingBizData.name,category:editingBizData.category,street:editingBizData.street,city:editingBizData.city};
      if (JSON.stringify(current) !== JSON.stringify(saved)) return;
    }
  }
  try {
    const r = await fetch(API + 'user-businesses.php?t=' + Date.now());
    const businesses = await r.json();
    if (!Array.isArray(businesses) || businesses.length === 0) return;
    const b = businesses[0];
    const snapshot = JSON.stringify({name:b.name,category:b.category,street:b.street,house_number:b.house_number,postal_code:b.postal_code,city:b.city,state:b.state,logo:b.logo,thumbnail_image_url:b.thumbnail_image_url,trade_license:b.trade_license,photos:b.photos,description:b.description,website:b.website,video_url:b.video_url,halal_reason:b.halal_reason,business_legal_type:b.business_legal_type,business_legal_type_custom:b.business_legal_type_custom,latitude:b.latitude,longitude:b.longitude,approval_status:b.approval_status});
    if (_lastBizData !== null && _lastBizData !== snapshot) {
      _lastBizData = snapshot;
      if (typeof loadMyBusinesses === 'function') loadMyBusinesses();
      if (typeof loadOverview === 'function') loadOverview();
    }
    if (_lastBizData === null) _lastBizData = snapshot;
  } catch {}
}

document.addEventListener('DOMContentLoaded', function() {
  startBizSyncPolling();
});
