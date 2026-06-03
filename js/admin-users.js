'use strict';

async function loadUsers() {
  try {
    const r = await fetch(API + 'users.php?action=list');
    allUsers = await r.json();
  } catch { allUsers = []; }
  renderUsersTable();
}

function renderUsersTable() {
  const tbody = document.getElementById('users-table-body');
  const empty = document.getElementById('users-empty');
  if (!tbody) return;

  let filtered = [...allUsers];

  // Exclude business users and admin accounts
  filtered = filtered.filter(u => u.role !== 'business_user' && u.role !== 'admin');

  // Verification filter
  const verifyFilter = document.getElementById('user-verify-filter')?.value || 'all';
  if (verifyFilter === 'verified') filtered = filtered.filter(u => u.email_verified === true);
  else if (verifyFilter === 'unverified') filtered = filtered.filter(u => !u.email_verified);

  // Status filter
  const statusFilter = document.getElementById('user-status-filter')?.value || 'all';
  if (statusFilter !== 'all') filtered = filtered.filter(u => (u.status || 'active') === statusFilter);

  // Search
  const search = (document.getElementById('user-search')?.value || '').toLowerCase();
  if (search) filtered = filtered.filter(u =>
    (u.name || '').toLowerCase().includes(search) ||
    (u.email || '').toLowerCase().includes(search)
  );

  // Sort
  const sort = document.getElementById('user-sort')?.value || 'newest';
  filtered.sort((a, b) => sort === 'newest'
    ? new Date(b.created_at) - new Date(a.created_at)
    : new Date(a.created_at) - new Date(b.created_at));

  if (filtered.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
  if (empty) empty.style.display = 'none';

  renderUserRows(filtered, tbody);
}

function renderUserRows(users, tbody) {
  tbody.innerHTML = users.map(u => {
    const verified = u.email_verified;
    const status = u.status || 'active';
    const avatar = u.avatar || '';
    const initials = (u.first_name || u.name || '?').charAt(0).toUpperCase();
    const avatarHtml = avatar
      ? '<img src="' + esc(avatar) + '" style="width:36px;height:36px;border-radius:50%;object-fit:cover;" />'
      : '<div style="width:36px;height:36px;border-radius:50%;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600;">' + esc(initials) + '</div>';
    return '<tr>'
      + '<td>' + avatarHtml + '</td>'
      + '<td><strong>' + esc(u.name) + '</strong></td>'
      + '<td>' + esc(u.email) + '</td>'
      + '<td>' + formatDate(u.created_at) + '</td>'
      + '<td>' + (verified
        ? '<span class="badge badge-green">Verified</span>'
        : '<span class="badge badge-yellow">Unverified</span>') + '</td>'
      + '<td><span class="status-badge status-' + (status === 'active' ? 'approved' : 'rejected') + '">' + status + '</span></td>'
      + '<td class="actions-cell"><div class="action-btns">'
      + (status === 'active'
        ? '<button class="btn btn-sm btn-danger" onclick="toggleUserStatus(\'' + u.id + '\',\'inactive\')">Deactivate</button>'
        : '<button class="btn btn-sm btn-success" onclick="toggleUserStatus(\'' + u.id + '\',\'active\')">Activate</button>')
      + (!verified ? '<button class="btn btn-sm btn-outline" onclick="adminResendVerify(\'' + u.id + '\')">Resend</button>' : '')
      + '<button class="btn btn-sm btn-danger" onclick="deleteUser(\'' + u.id + '\')">Delete</button>'
      + '</div></td></tr>';
  }).join('');
}

async function toggleUserStatus(id, status) {
  try {
    const r = await secureFetch(API + 'users.php?action=admin-update', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, status})
    });
    const d = await r.json();
    if (d.success) loadUsers();
    else alert(d.error || 'Failed');
  } catch { alert('Error'); }
}

async function adminResendVerify(id) {
  try {
    const r = await secureFetch(API + 'users.php?action=admin-resend', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) alert('Verification email resent.');
    else alert(d.error || 'Failed');
  } catch { alert('Error'); }
}

async function deleteUser(id) {
  if (!confirm('Delete this user? This cannot be undone.')) return;
  await secureFetch(API + 'users.php', { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id}) });
  loadUsers(); loadStats();
}

// === BUSINESS USERS ===
async function loadBusinessUsers() {
  const tbody = document.getElementById('biz-users-table-body');
  const empty = document.getElementById('biz-users-empty');
  if (!tbody) return;
  try {
    const [uR, bizData, allBiz] = await Promise.all([
      fetch(API + 'users.php?action=list').then(r => r.json()),
      fetch(API + 'admin-approve.php?action=all-user-businesses').then(r => r.json()).catch(() => []),
      fetch(API + 'businesses.php').then(r => r.json()).catch(() => [])
    ]);
    const users = Array.isArray(uR) ? uR.filter(u => u.role === 'business_user') : [];

    // Build user → businesses map from both user-businesses.json and businesses.json
    const userBizMap = {};
    (Array.isArray(bizData) ? bizData : []).forEach(b => {
      if (b.user_id && b.name) {
        if (!userBizMap[b.user_id]) userBizMap[b.user_id] = [];
        userBizMap[b.user_id].push(b.name);
      }
    });
    (Array.isArray(allBiz) ? allBiz : []).forEach(b => {
      const uid = b.user_id || '';
      if (!uid) return;
      if (!userBizMap[uid]) userBizMap[uid] = [];
      if (b.name && !userBizMap[uid].includes(b.name)) userBizMap[uid].push(b.name);
    });

    // Filter by status
    const statusFilter = document.getElementById('biz-user-status-filter')?.value || 'all';
    if (statusFilter !== 'all') users = users.filter(u => (u.status || 'active') === statusFilter);

    // Search
    const search = (document.getElementById('biz-user-search')?.value || '').toLowerCase();
    if (search) users = users.filter(u =>
      (u.name || '').toLowerCase().includes(search) ||
      (u.email || '').toLowerCase().includes(search)
    );

    // Sort
    const sort = document.getElementById('biz-user-sort')?.value || 'newest';
    users.sort((a, b) => sort === 'newest'
      ? new Date(b.created_at || 0) - new Date(a.created_at || 0)
      : new Date(a.created_at || 0) - new Date(b.created_at || 0));

    if (users.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';

    tbody.innerHTML = users.map(u => {
      const status = u.status || 'active';
      const bizNames = userBizMap[u.id] || [];
      return '<tr>'
        + '<td><strong>' + esc(u.name) + '</strong></td>'
        + '<td>' + esc(u.email) + '</td>'
        + '<td><span class="badge badge-blue">Business</span></td>'
        + '<td style="font-size:11px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:pre-line;" title="' + esc(bizNames.map((n,i)=>(i+1)+'. '+n).join(', ')) + '">' + (bizNames.length > 0 ? esc(bizNames.map((n,i)=>(i+1)+'. '+n).join('\n')) : '—') + '</td>'
        + '<td><span class="status-badge status-' + (status === 'active' ? 'approved' : 'rejected') + '">' + status + '</span></td>'
        + '<td style="font-size:11px;color:var(--text-muted);">' + formatDate(u.created_at) + '</td>'
        + '<td class="actions-cell"><div class="action-btns">'
        + (status === 'active'
          ? '<button class="btn btn-sm btn-danger" onclick="toggleUserStatus(\'' + u.id + '\',\'inactive\')">Deactivate</button>'
          : '<button class="btn btn-sm btn-success" onclick="toggleUserStatus(\'' + u.id + '\',\'active\')">Activate</button>')
        + '<button class="btn btn-sm btn-danger" onclick="deleteUser(\'' + u.id + '\')">Delete</button>'
        + '</div></td></tr>';
    }).join('');
  } catch { if (tbody) tbody.innerHTML = ''; }
}

async function seedDemoUsers() {
  if (!confirm('Generate demo user accounts for all businesses without owners? This is safe and idempotent.')) return;
  try {
    const r = await fetch(API + 'seed-demo-users.php');
    const d = await r.json();
    if (d.success) {
      alert('Created ' + d.users_created + ' demo users. Linked ' + d.businesses_linked + ' businesses. Total users: ' + d.total_users);
      loadBusinessUsers();
    } else {
      alert(d.error || 'Failed');
    }
  } catch { alert('Error connecting to seed endpoint'); }
}
