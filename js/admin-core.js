'use strict';
let allBiz = [], allPending = [], allReviews = [], allUsers = [], allJobsList = [], allAds = [];
let allComplianceScores = {};
const API = 'api/';

const GERMAN_STATES = [
  { name: 'Niedersachsen', cities: ['Hannover', 'Braunschweig', 'Wolfsburg', 'Osnabrück', 'Oldenburg', 'Göttingen', 'Hildesheim', 'Salzgitter', 'Celle', 'Lüneburg'] },
  { name: 'Nordrhein-Westfalen', cities: ['Köln', 'Düsseldorf', 'Dortmund', 'Essen', 'Bonn', 'Bielefeld', 'Münster', 'Bochum', 'Wuppertal', 'Aachen'] },
  { name: 'Bayern', cities: ['München', 'Nürnberg', 'Augsburg', 'Regensburg', 'Würzburg', 'Ingolstadt', 'Fürth', 'Erlangen'] },
  { name: 'Baden-Württemberg', cities: ['Stuttgart', 'Karlsruhe', 'Mannheim', 'Freiburg', 'Heidelberg', 'Ulm', 'Heilbronn', 'Pforzheim'] },
  { name: 'Berlin', cities: ['Berlin'] },
  { name: 'Hamburg', cities: ['Hamburg'] },
  { name: 'Hessen', cities: ['Frankfurt am Main', 'Wiesbaden', 'Kassel', 'Darmstadt', 'Offenbach'] },
  { name: 'Schleswig-Holstein', cities: ['Kiel', 'Lübeck', 'Flensburg', 'Neumünster'] },
  { name: 'Brandenburg', cities: ['Potsdam', 'Cottbus', 'Brandenburg an der Havel', 'Frankfurt (Oder)'] },
  { name: 'Mecklenburg-Vorpommern', cities: ['Rostock', 'Schwerin', 'Neubrandenburg', 'Stralsund'] },
  { name: 'Sachsen', cities: ['Leipzig', 'Dresden', 'Chemnitz', 'Zwickau'] },
  { name: 'Sachsen-Anhalt', cities: ['Magdeburg', 'Halle (Saale)', 'Dessau-Roßlau'] },
  { name: 'Thüringen', cities: ['Erfurt', 'Jena', 'Gera', 'Weimar'] },
  { name: 'Rheinland-Pfalz', cities: ['Mainz', 'Ludwigshafen', 'Koblenz', 'Trier', 'Kaiserslautern'] },
  { name: 'Saarland', cities: ['Saarbrücken', 'Saarlouis', 'Homburg'] },
  { name: 'Bremen', cities: ['Bremen', 'Bremerhaven'] }
];

const CATEGORIES = [
  { id: 'food_beverage', label: 'Food & Beverage', color: '#f97316', subcategories: ['Restaurants','Cafes','Coffee Shops','Bakeries','Supermarkets','Butchers','Dessert Shops','Catering'] },
  { id: 'islamic_orgs', label: 'Islamic Organizations', color: '#22c55e', subcategories: ['Mosques','Islamic Centers','Quran Schools','Educational Institutes','Charities','Event Organizers'] },
  { id: 'education', label: 'Education', color: '#3b82f6', subcategories: ['Schools','Tutors','Training Centers','Language Institutes'] },
  { id: 'media_marketing', label: 'Media & Marketing', color: '#a855f7', subcategories: ['Videography','Photography','Graphic Design','Marketing Agencies','Social Media Management','Web Development'] },
  { id: 'automotive', label: 'Automotive', color: '#ef4444', subcategories: ['Car Garages','Mechanics','Car Wash','Tire Services','Auto Parts'] },
  { id: 'health_wellness', label: 'Health & Wellness', color: '#06b6d4', subcategories: ['Doctors','Dentists','Pharmacies','Fitness Centers','Nutritionists'] },
  { id: 'retail_shopping', label: 'Retail & Shopping', color: '#ec4899', subcategories: ['Clothing Stores','Bookstores','Electronics','Gift Shops'] },
  { id: 'professional_services', label: 'Professional Services', color: '#64748b', subcategories: ['Lawyers','Accountants','Consultants','Insurance'] },
  { id: 'home_services', label: 'Home Services', color: '#14b8a6', subcategories: ['Cleaning','Plumbing','Electrical','Renovation'] },
  { id: 'technology', label: 'Technology', color: '#6366f1', subcategories: ['IT Services','Software Development','Computer Repair'] },
  { id: 'travel_transport', label: 'Travel & Transport', color: '#f59e0b', subcategories: ['Travel Agencies','Taxi Services','Car Rental'] },
  { id: 'real_estate', label: 'Real Estate', color: '#8b5cf6', subcategories: ['Agents','Property Management'] },
  { id: 'events_entertainment', label: 'Events & Entertainment', color: '#f43f5e', subcategories: ['Event Planners','Decorators','Audio/Video Services'] },
  { id: 'beauty_personal_care', label: 'Beauty & Personal Care', color: '#e879f9', subcategories: ['Barbers','Salons','Cosmetic Services'] },
  { id: 'nonprofit_community', label: 'Nonprofit & Community', color: '#10b981', subcategories: ['Community Centers','Volunteer Organizations'] },
];

function getCat(id) { return getActiveCategories().find(c => c.id === id); }
function getCatLabel(id) { const c = getCat(id); return c ? c.label : id; }
function getCatColor(id) { const c = getCat(id); return c ? c.color : '#64748b'; }

try { lucide.createIcons(); } catch (e) {}

// Auth check
var csrfToken = '';
// Fallback: read CSRF token from meta tag (set by PHP server-side)
var metaCsrf = document.querySelector('meta[name="csrf-token"]');
if (metaCsrf) csrfToken = metaCsrf.getAttribute('content');

async function checkAuth() {
  try {
    const r = await fetch(API + 'auth.php?action=check');
    const d = await r.json();
    csrfToken = d.csrf_token || '';
    if (d.authenticated) {
      if (d.username) window._adminUsername = d.username;
      if (loginOverlay) loginOverlay.classList.add('hidden');
      initDashboard();
    }
  } catch {}
}
checkAuth();

var loginBtn = document.getElementById('login-btn');
var loginPass = document.getElementById('login-pass');
var loginOverlay = document.getElementById('login-overlay');
var loginUser = document.getElementById('login-user');
var loginError = document.getElementById('login-error');

if (loginBtn) loginBtn.addEventListener('click', login);
if (loginPass) loginPass.addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });

async function login() {
  if (!loginUser || !loginPass || !loginError) return;
  const username = loginUser.value.trim();
  const password = loginPass.value;
  loginError.textContent = '';
  try {
    const r = await fetch(API + 'auth.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({username, password})
    });
    const d = await r.json();
    if (d.success) {
      if (loginOverlay) loginOverlay.classList.add('hidden');
      try { const c = await fetch(API + 'auth.php?action=csrf'); const cd = await c.json(); csrfToken = cd.csrf_token || ''; } catch {}
      initDashboard();
    } else {
      loginError.textContent = d.error || 'Invalid credentials';
    }
  } catch { loginError.textContent = 'Connection error'; }
}

document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch(API + 'auth.php?action=logout');
  location.reload();
});

// Theme toggle
document.getElementById('theme-btn').addEventListener('click', () => {
  const html = document.documentElement;
  const theme = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  html.setAttribute('data-theme', theme);
  localStorage.setItem('halal-dash-theme', theme);
  updateThemeIcon();
});
function updateThemeIcon() {
  const icon = document.querySelector('#theme-btn i');
  if (!icon) return;
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  icon.setAttribute('data-lucide', isLight ? 'sun' : 'moon');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}
const savedTheme = localStorage.getItem('halal-dash-theme');
if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeIcon();

// Sidebar Navigation — click delegation on [data-tab] elements
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-tab]');
  if (el) {
    var tab = el.getAttribute('data-tab');
    if (tab) {
      e.preventDefault();
      switchTab(tab);
    }
  }
});

function switchTab(tab) {
  try {
    // Stop analytics auto-refresh when switching away
    if (tab !== 'analytics') {
      stopAnalyticsAutoRefresh();
    }
    
    document.querySelectorAll('.nav-item[data-tab]').forEach(function (n) { n.classList.remove('active'); });
    const target = document.querySelector('.nav-item[data-tab="' + tab.replace(/["\\]/g, '') + '"]');
    if (target) target.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
    var panel = document.getElementById('tab-' + tab);
    if (panel) panel.classList.add('active');
    var titleEl = document.getElementById('page-title');
    if (titleEl) {
      var titles = { events: 'Events', categories: 'Categories', admins: 'Admins' };
      titleEl.textContent = titles[tab] || tab.charAt(0).toUpperCase() + tab.slice(1);
    }
    if (tab === 'overview') { loadStats(); initNotifCenter('notif-center-container', { role: 'admin' }); }
    else if (tab === 'businesses') { loadBiz(); populateCatFilters(); }
    else if (tab === 'business-users') loadBusinessUsers();
    else if (tab === 'pending') loadPending();
    else if (tab === 'reviews') loadReviews();
    else if (tab === 'users') loadUsers();
    else if (tab === 'admins') loadAdmins();
    else if (tab === 'categories') loadCategories();
    else if (tab === 'ads') { loadAdsList(); loadAdRequests(); if (!allBiz.length) loadBiz(); populateAdminCatFilters(); }
    else if (tab === 'jobs') { loadAdminJobs(); if (!allBiz.length) loadBiz(); populateAdminCatFilters(); }
    else if (tab === 'events') { loadAdminEvents(); populateAdminCatFilters(); }
    else if (tab === 'stories') { loadAdminStories(); populateStoryBizSelect(); populateStoryEventSelect(); }
    else if (tab === 'compliance') { loadComplianceQuestions(); loadComplianceScores(); loadComplianceAudit(); }
    else if (tab === 'applications') loadAdminApplications();
    else if (tab === 'reports') loadStoryReports();
    else if (tab === 'analytics') { loadAnalytics(); startAnalyticsAutoRefresh(); }
    else if (tab === 'pages') loadAdminPages();
    else if (tab === 'seo') loadSeoSettings();
    else if (tab === 'settings') { try { loadAdminProfile(); } catch (e) {} }
  } catch (e) { console.warn('switchTab error:', e); }
}

// ===== ANALYTICS DASHBOARD =====
let aChartTrend = null, aChartSources = null;
let analyticsAutoRefreshInterval = null;

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('modal-overlay').classList.remove('cms-modal-active');
  document.getElementById('modal-content').innerHTML = '';
}

function showModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-overlay').classList.add('open');
}

// Init — load from hash
async function initDashboard() {
  // Preload categories from server in background
  try {
    const r = await fetch(API + 'categories.php');
    const server = await r.json();
    if (Array.isArray(server) && server.length > 0) {
      window._customCategories = server;
    }
  } catch {}
  var tab = window.location.hash.replace('#', '') || 'overview';
  switchTab(tab);
}

function populateAdminCatFilters() {
  const ids = ['ads-cat-filter', 'jobs-cat-filter', 'events-cat-filter'];
  const cats = typeof getActiveCategories === 'function' ? getActiveCategories() : [];
  ids.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = '<option value="all">All Categories</option>';
    cats.forEach(c => { sel.innerHTML += '<option value="' + esc(c.id) + '">' + esc(c.label || c.name) + '</option>'; });
  });
}

// === STATS + RECENTLY ADDED ===
async function loadOverviewAnalytics() {
  try {
    const r = await fetch(API + 'analytics-report.php?action=summary&_t=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    if (!d.success || !d.data) return;
    const a = d.data;
    const setNum = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? '—'; };
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? ''; };

    setNum('oa-today', a.today_views);
    setText('oa-today-unique', a.today_uniques + ' unique');
    setNum('oa-week', a.week_views);
    setNum('oa-month', a.month_views);
    setText('oa-month-unique', a.month_uniques + ' unique');

    const growthEl = document.getElementById('oa-growth');
    if (growthEl) {
      const g = a.growth_percent;
      const gLabel = document.getElementById('oa-growth-label');
      growthEl.textContent = (g >= 0 ? '+' : '') + g + '%';
      growthEl.style.color = g >= 0 ? 'var(--green)' : 'var(--red)';
      if (gLabel) gLabel.textContent = g >= 0 ? '▲ Up' : '▼ Down';
    }

    // Render sparkline
    const spark = document.getElementById('oa-spark');
    if (spark && Array.isArray(a.sparkline) && a.sparkline.length > 0) {
      const maxVal = Math.max(...a.sparkline, 1);
      spark.innerHTML = a.sparkline.map(v => {
        const h = Math.max(2, (v / maxVal) * 36);
        const cls = v === maxVal ? 'max' : (v > maxVal * 0.6 ? 'high' : '');
        return `<div class="oa-spark-bar ${cls}" style="height:${h}px;" title="${v} views"></div>`;
      }).join('');
    }
  } catch {}
}

function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
function formatDate(d) { if (!d) return '—'; try { return new Date(d).toLocaleDateString(); } catch { return d; } }

// === ADMIN NOTIFICATIONS / RECENT ACTIVITY ===
async function loadAdminActivity() {
  try {
    const [notifR, activityR] = await Promise.all([
      fetch(API + 'notifications.php'),
      fetch(API + 'recent-activity.php')
    ]);
    const notifs = await notifR.json();
    const activity = await activityR.json();

    // Update bell badge
    const unread = Array.isArray(notifs) ? notifs.filter(n => !n.read).length : 0;
    const badge = document.getElementById('admin-notif-count');
    if (badge) {
      badge.textContent = unread;
      badge.classList.toggle('is-hidden', !unread);
    }

    // Render activity feed
    const list = document.getElementById('recent-activity');
    if (!list) return;
    const items = Array.isArray(activity) && activity.length ? activity : notifs;
    if (items.length) {
      list.innerHTML = items.slice(0, 15).map(n => {
        let icon = 'bell';
        if (n.type === 'review' || n.type === 'feedback' || n.type === 'new_review') icon = 'star';
        else if (n.type === 'application' || n.type === 'job_application') icon = 'file-text';
        else if (n.type === 'pending_business' || n.type === 'new_business') icon = 'store';
        else if (n.type === 'report' || n.type === 'story_report') icon = 'flag';
        return '<div class="notif-item' + (n.read ? '' : ' unread') + '">'
          + '<div class="notif-title"><i data-lucide="' + icon + '" style="width:12px;height:12px;margin-right:4px;"></i>' + esc(n.title || 'Event') + '</div>'
          + '<div class="notif-msg">' + esc(n.message || '') + '</div>'
          + '<div class="notif-time">' + timeAgo(n.created_at) + '</div></div>';
      }).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    } else {
      list.innerHTML = '<div class="empty-state"><p>No recent activity</p></div>';
    }
  } catch (e) { console.warn('loadAdminActivity error:', e); }
}

function timeAgo(d) {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + ' min ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  return days + 'd ago';
}

// Secure fetch: includes CSRF token for state-changing methods
async function secureFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    options.headers = options.headers || {};
    if (csrfToken) options.headers['X-CSRF-Token'] = csrfToken;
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
