'use strict';

const ACCOUNT_TYPES = [
  { value: '', label: 'All Accounts', roles: [] },
  { value: 'admin', label: 'Admin', roles: ['admin'] },
  { value: 'business_user', label: 'Business User', roles: ['business_user'] },
  { value: 'user', label: 'User', roles: ['user'] }
];

const NOTIF_ICONS = {
  reports: 'flag', moderation: 'shield', stories: 'camera', videos: 'video',
  business: 'building', payments: 'credit-card', system: 'bell', security: 'lock',
  review: 'star', ads: 'megaphone', jobs: 'briefcase', application: 'file-text',
  feedback: 'message-square', compliance: 'clipboard-check', warning: 'alert-triangle',
  approved: 'check-circle', rejected: 'x-circle', info: 'info', events: 'calendar'
};

function getNotifIcon(categoryOrType) {
  const direct = NOTIF_ICONS[categoryOrType];
  if (direct) return direct;
  const prefixMap = { ad_: 'megaphone', story: 'camera', job_: 'briefcase', report: 'flag', compliance: 'clipboard-check', business: 'building', review: 'star', application: 'file-text', event: 'calendar' };
  for (const [prefix, icon] of Object.entries(prefixMap)) {
    if (categoryOrType.startsWith(prefix)) return icon;
  }
  return 'bell';
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s || '';
  return d.innerHTML;
}

function notifTimeAgo(d) {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return mins + ' min ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  if (days < 7) return days + 'd ago';
  return new Date(d).toLocaleDateString();
}

function notifTimeGroup(d) {
  if (!d) return 'earlier';
  const now = new Date();
  const date = new Date(d);
  const diff = now - date;
  const day = 86400000;
  if (diff < day) return 'today';
  if (diff < 2 * day) return 'yesterday';
  return 'earlier';
}

const TIME_GROUP_LABELS = { today: 'Today', yesterday: 'Yesterday', earlier: 'Earlier' };

const BUSINESS_CATEGORIES = [
  { value: '', label: 'All', icon: 'bell' },
  { value: 'compliance', label: 'Compliance', icon: 'clipboard-check' },
  { value: 'ads', label: 'Ad Request', icon: 'megaphone' },
  { value: 'jobs', label: 'Job Posting', icon: 'briefcase' },
  { value: 'application', label: 'Applications', icon: 'file-text' },
  { value: 'stories', label: 'Stories', icon: 'camera' },
  { value: 'review', label: 'Reviews', icon: 'star' },
  { value: 'reports', label: 'Reports', icon: 'flag' }
];

const DATE_FILTERS = [
  { value: '', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' }
];

function dateFilterRange(value) {
  const now = new Date();
  const day = 86400000;
  const ts = now.getTime();
  switch (value) {
    case 'today': return { date_from: now.toISOString().slice(0, 10) };
    case 'yesterday': return { date_from: new Date(ts - day).toISOString().slice(0, 10), date_to: new Date(ts - day).toISOString().slice(0, 10) };
    case '7d': return { date_from: new Date(ts - 7 * day).toISOString().slice(0, 10) };
    case '30d': return { date_from: new Date(ts - 30 * day).toISOString().slice(0, 10) };
    case 'month': return { date_from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10) };
    default: return {};
  }
}

let _cachedAccounts = null;

async function fetchAccounts() {
  if (_cachedAccounts) return _cachedAccounts;
  try {
    const r = await fetch('api/users.php?action=list', { cache: 'no-store' });
    const data = await r.json();
    _cachedAccounts = Array.isArray(data) ? data : [];
    return _cachedAccounts;
  } catch { return []; }
}

function invalidateAccountCache() {
  _cachedAccounts = null;
}

function getAccountsByType(type) {
  const cfg = ACCOUNT_TYPES.find(a => a.value === type);
  if (!cfg || !cfg.roles.length) return [];
  return (_cachedAccounts || []).filter(u => cfg.roles.includes(u.role));
}

function accountDisplayName(u) {
  return u.display_name || u.name || u.email || 'Unknown';
}

function accountAvatarInitial(u) {
  const name = accountDisplayName(u);
  return name.charAt(0).toUpperCase();
}

function accountRoleLabel(role) {
  const map = { admin: 'Admin', business_user: 'Business', user: 'User' };
  return map[role] || role;
}

let notifState = {
  items: [],
  total: 0,
  unreadCount: 0,
  page: 1,
  limit: 20,
  accountType: '',
  accountId: '',
  category: '',
  dateFilter: '',
  search: '',
  role: 'user',
  loading: false,
  polling: null
};

async function fetchNotif(params = {}) {
  const q = new URLSearchParams();
  if (params.account_type) q.set('account_type', params.account_type);
  if (params.account_id) q.set('account_id', params.account_id);
  if (params.category) q.set('category', params.category);
  if (params.date_from) q.set('date_from', params.date_from);
  if (params.date_to) q.set('date_to', params.date_to);
  if (params.search) q.set('search', params.search);
  if (params.page) q.set('page', params.page);
  if (params.limit) q.set('limit', params.limit);
  const url = 'api/notifications.php?' + q.toString();
  try {
    const r = await fetch(url, { cache: 'no-store' });
    return await r.json();
  } catch { return null; }
}

function renderNotifItem(n) {
  const isUnread = !n.read;
  const icon = getNotifIcon(n.category || n.type);
  return '<div class="notif-card' + (isUnread ? ' unread' : '') + '" data-id="' + esc(n.id) + '" onclick="notifClick(\'' + esc(n.id) + '\')">'
    + '<div class="notif-icon-wrap">'
    + '<i data-lucide="' + icon + '" width="16" height="16"></i>'
    + '</div>'
    + '<div class="notif-body">'
    + '<div class="notif-title">' + esc(n.title) + '</div>'
    + '<div class="notif-msg">' + esc(n.message) + '</div>'
    + '<div class="notif-footer">'
    + '<span class="notif-time">' + notifTimeAgo(n.created_at) + '</span>'
    + (n.action_url ? '<a href="' + esc(n.action_url) + '" class="notif-action" onclick="event.stopPropagation()">View</a>' : '')
    + '</div>'
    + '</div>'
    + '<button class="notif-dismiss" onclick="event.stopPropagation();notifDismiss(\'' + esc(n.id) + '\')" title="Dismiss">'
    + '<i data-lucide="x" width="12" height="12"></i>'
    + '</button>'
    + '</div>';
}

function renderNotifGrouped(items) {
  if (!items || items.length === 0) return '';
  const groups = { today: [], yesterday: [], earlier: [] };
  items.forEach(n => {
    const g = notifTimeGroup(n.created_at);
    if (groups[g]) groups[g].push(n);
  });
  let html = '';
  ['today', 'yesterday', 'earlier'].forEach(key => {
    if (groups[key].length === 0) return;
    html += '<div class="notif-group">'
      + '<div class="notif-group-label">' + TIME_GROUP_LABELS[key] + '</div>'
      + groups[key].map(renderNotifItem).join('')
      + '</div>';
  });
  return html;
}

async function loadNotifCenter(containerId = 'notif-center-list', opts = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  notifState.loading = true;
  container.innerHTML = '<div class="notif-loading"><i data-lucide="loader-2" width="20" height="20" class="spin"></i> Loading...</div>';

  const dateRange = dateFilterRange(notifState.dateFilter);
  const data = await fetchNotif({
    account_type: notifState.accountType || undefined,
    account_id: notifState.accountId || undefined,
    category: notifState.category || undefined,
    date_from: dateRange.date_from,
    date_to: dateRange.date_to,
    search: notifState.search || undefined,
    page: notifState.page,
    limit: notifState.limit
  });

  if (!data) {
    container.innerHTML = '<div class="notif-empty"><i data-lucide="bell-off" width="24" height="24"></i><p>Could not load notifications</p></div>';
    notifState.loading = false;
    return;
  }

  notifState.items = data.items || [];
  notifState.total = data.total || 0;
  notifState.unreadCount = data.unread_count || 0;

  updateNotifBadge(notifState.unreadCount);

  if (notifState.items.length === 0) {
    container.innerHTML = '<div class="notif-empty"><i data-lucide="bell-off" width="24" height="24"></i><p>No notifications</p></div>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    notifState.loading = false;
    return;
  }

  container.innerHTML = renderNotifGrouped(notifState.items)
    + (notifState.total > notifState.page * notifState.limit
      ? '<div class="notif-load-more"><button class="btn btn-sm" onclick="notifLoadMore()">Load more (' + (notifState.total - notifState.page * notifState.limit) + ' remaining)</button></div>'
      : '');

  if (typeof lucide !== 'undefined') lucide.createIcons();
  notifState.loading = false;
}

async function notifLoadMore() {
  notifState.page++;
  const container = document.getElementById('notif-center-list');
  if (!container) return;
  const loadMore = container.querySelector('.notif-load-more');
  if (loadMore) loadMore.remove();

  const dateRange = dateFilterRange(notifState.dateFilter);
  const data = await fetchNotif({
    account_type: notifState.accountType || undefined,
    account_id: notifState.accountId || undefined,
    category: notifState.category || undefined,
    date_from: dateRange.date_from,
    date_to: dateRange.date_to,
    search: notifState.search || undefined,
    page: notifState.page,
    limit: notifState.limit
  });

  if (data && data.items) {
    notifState.items = notifState.items.concat(data.items);
    container.insertAdjacentHTML('beforeend', renderNotifGrouped(data.items)
      + (notifState.total > notifState.page * notifState.limit
        ? '<div class="notif-load-more"><button class="btn btn-sm" onclick="notifLoadMore()">Load more (' + (notifState.total - notifState.page * notifState.limit) + ' remaining)</button></div>'
        : ''));
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

async function notifSearch(query) {
  notifState.search = query;
  notifState.page = 1;
  loadNotifCenter();
}

async function notifDateFilter(value) {
  notifState.dateFilter = value;
  notifState.page = 1;
  loadNotifCenter();
}

async function notifCategoryFilter(value) {
  notifState.category = value;
  notifState.page = 1;
  loadNotifCenter();
}

async function notifAccountTypeChange(type) {
  notifState.accountType = type;
  notifState.accountId = '';
  notifState.page = 1;

  document.getElementById('notif-account-type').value = type;

  const accountSelect = document.getElementById('notif-account-select');
  const accountWrap = document.getElementById('notif-account-select-wrap');

  if (!type) {
    accountWrap.classList.add('is-hidden');
    accountSelect.innerHTML = '';
    loadNotifCenter();
    return;
  }

  const accounts = getAccountsByType(type);
  accountSelect.innerHTML = '<option value="">All ' + (ACCOUNT_TYPES.find(a => a.value === type)?.label || '') + '</option>'
    + accounts.map(u => {
      const avatarUrl = u.avatar || '';
      const name = accountDisplayName(u);
      const roleLabel = accountRoleLabel(u.role);
      const initial = accountAvatarInitial(u);
      const avatarHtml = avatarUrl
        ? '<img src="' + esc(avatarUrl) + '" alt="" class="notif-account-avatar-img">'
        : '<span class="notif-account-avatar-init">' + initial + '</span>';
      return '<option value="' + esc(u.id) + '" data-avatar="' + esc(avatarUrl) + '" data-role="' + roleLabel + '" data-name="' + esc(name) + '">'
        + name + ' — ' + roleLabel + '</option>';
    }).join('');

  accountWrap.classList.remove('is-hidden');
  loadNotifCenter();
}

async function notifAccountChange(id) {
  notifState.accountId = id;
  notifState.page = 1;
  loadNotifCenter();
}

async function notifClick(id) {
  try {
    await fetch('api/notifications.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const card = document.querySelector('.notif-card[data-id="' + id + '"]');
    if (card) {
      card.classList.remove('unread');
    }
    if (notifState.unreadCount > 0) notifState.unreadCount--;
    updateNotifBadge(notifState.unreadCount);
  } catch {}
}

async function notifMarkAllRead() {
  try {
    const r = await secureFetch('api/notifications.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'all' })
    });
    if (!r.ok) return;
    document.querySelectorAll('.notif-card.unread').forEach(c => c.classList.remove('unread'));
    notifState.unreadCount = 0;
    updateNotifBadge(0);
    const list = document.getElementById('notif-center-list');
    if (list) {
      invalidateAccountCache();
      await fetchAccounts();
      loadNotifCenter('notif-center-list');
    }
  } catch(e) { console.warn('mark all read failed', e); }
}

async function notifDismiss(id) {
  try {
    await fetch('api/notifications.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const card = document.querySelector('.notif-card[data-id="' + id + '"]');
    if (card) card.remove();
    if (notifState.unreadCount > 0) notifState.unreadCount--;
    updateNotifBadge(notifState.unreadCount);
  } catch {}
}

function updateNotifBadge(count) {
  const adminBadge = document.getElementById('admin-notif-count');
  if (adminBadge) {
    adminBadge.textContent = count;
    adminBadge.classList.toggle('is-hidden', count === 0);
  }
  const dashBadge = document.getElementById('notif-count');
  if (dashBadge) {
    dashBadge.textContent = count;
    dashBadge.classList.toggle('is-hidden', count === 0);
  }
}

function buildNotifCenterHTML() {
  const isAdmin = notifState.role === 'admin';

  const dateOptions = DATE_FILTERS.map(d =>
    '<option value="' + d.value + '"' + (d.value === notifState.dateFilter ? ' selected' : '') + '>' + d.label + '</option>'
  ).join('');

  const accountFilters = isAdmin
    ? (() => {
        const accountTypeOptions = ACCOUNT_TYPES.map(a =>
          '<option value="' + a.value + '"' + (a.value === notifState.accountType ? ' selected' : '') + '>' + a.label + '</option>'
        ).join('');
        const hideAccountSelect = !notifState.accountType;
        return '<select id="notif-account-type" class="notif-select" onchange="notifAccountTypeChange(this.value)">'
          + accountTypeOptions
          + '</select>'
          + '<div id="notif-account-select-wrap" class="notif-account-select-wrap' + (hideAccountSelect ? ' is-hidden' : '') + '">'
          + '<select id="notif-account-select" class="notif-select notif-select-account" onchange="notifAccountChange(this.value)">'
          + '<option value="">Loading...</option>'
          + '</select>'
          + '</div>';
      })()
    : (() => {
        return '<div class="notif-category-chips">'
          + BUSINESS_CATEGORIES.map(c =>
              '<button class="notif-chip' + (c.value === notifState.category ? ' active' : '') + '" onclick="notifCategoryFilter(\'' + c.value + '\')">'
              + '<i data-lucide="' + c.icon + '" width="12" height="12"></i>'
              + esc(c.label)
              + '</button>'
            ).join('')
          + '</div>';
      })();

  return '<div class="notif-center role-' + notifState.role + '">'
    + '<div class="notif-center-header">'
    + '<h3>Notifications</h3>'
    + '</div>'
    + '<div class="notif-center-toolbar">'
    + '<div class="notif-search-wrap">'
    + '<i data-lucide="search" width="14" height="14"></i>'
    + '<input type="text" class="notif-search" placeholder="Search notifications..." oninput="notifSearch(this.value)">'
    + '</div>'
    + '<div class="notif-filter-row">'
    + accountFilters
    + '<div class="notif-date-filter-wrap">'
    + '<select id="notif-date-filter" class="notif-select notif-select-date" onchange="notifDateFilter(this.value)">'
    + dateOptions
    + '</select>'
    + '</div>'
    + '<button class="notif-mark-read-btn" onclick="notifMarkAllRead()" title="Mark all as read"><i data-lucide="check-check" width="14" height="14"></i></button>'
    + '</div>'
    + '</div>'
    + '<div class="notif-center-list" id="notif-center-list">'
    + '<div class="notif-loading"><i data-lucide="loader-2" width="20" height="20" class="spin"></i> Loading...</div>'
    + '</div>'
    + '</div>';
}

async function initNotifCenter(containerId, opts = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;
  notifState.role = opts.role || 'user';
  notifState.accountType = '';
  notifState.accountId = '';
  notifState.dateFilter = '';
  notifState.category = '';
  notifState.page = 1;
  notifState.search = '';

  await fetchAccounts();
  container.innerHTML = buildNotifCenterHTML();

  if (typeof lucide !== 'undefined') lucide.createIcons();
  loadNotifCenter('notif-center-list', opts);
  startNotifPolling();
}

function stopNotifPolling() {
  if (notifState.polling) {
    clearInterval(notifState.polling);
    notifState.polling = null;
  }
}

function startNotifPolling() {
  stopNotifPolling();
  notifState.polling = setInterval(async () => {
    try {
      const r = await fetch('api/notifications.php?unread=1&limit=1', { cache: 'no-store' });
      const data = await r.json();
      if (data && typeof data.unread_count === 'number') {
        updateNotifBadge(data.unread_count);
        notifState.unreadCount = data.unread_count;
        const list = document.getElementById('notif-center-list');
        if (list && !notifState.loading) {
          if (list.offsetParent !== null) {
            invalidateAccountCache();
            await fetchAccounts();
            loadNotifCenter('notif-center-list');
          }
        }
      }
    } catch {}
  }, 15000);
}
