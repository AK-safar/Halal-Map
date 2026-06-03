'use strict';

async function loadAdmins() {
  const tbody = document.getElementById('admins-table-body');
  const empty = document.getElementById('admins-empty');
  if (!tbody) return;
  try {
    const r = await secureFetch(API + 'auth.php?action=admins');
    const data = await r.json();
    if (!Array.isArray(data) || data.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    let filtered = data;

    // Status filter
    const statusFilter = document.getElementById('admin-status-filter')?.value || 'all';
    if (statusFilter !== 'all') filtered = filtered.filter(a => (a.status || 'active') === statusFilter);

    // Search
    const search = (document.getElementById('admin-search')?.value || '').toLowerCase();
    if (search) filtered = filtered.filter(a =>
      (a.name || '').toLowerCase().includes(search) ||
      (a.email || '').toLowerCase().includes(search) ||
      (a.username || '').toLowerCase().includes(search)
    );

    if (filtered.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';

    const currentUser = window._adminUsername || '';
    tbody.innerHTML = filtered.map(a => {
      const created = a.created_at ? new Date(a.created_at).toLocaleDateString() : '-';
      const status = a.status || 'active';
      const isSelf = a.username === currentUser;
      const bizNames = Array.isArray(a.businesses) && a.businesses.length > 0 ? a.businesses.map((n,i)=>esc((i+1)+'. '+n)).join('<br>') : '—';
      return `<tr>
        <td><strong>${esc(a.name || a.username)}</strong></td>
        <td>${esc(a.email || '—')}</td>
        <td><span class="badge badge-blue">${esc(a.role || 'admin')}</span></td>
        <td><span class="status-badge status-${status === 'active' ? 'approved' : 'rejected'}">${status}</span></td>
        <td style="font-size:11px;max-width:200px;overflow:hidden;text-overflow:ellipsis;" title="${esc(a.businesses && a.businesses.length > 0 ? a.businesses.map((n,i)=>(i+1)+'. '+n).join(', ') : '—')}">${bizNames}</td>
        <td style="color:var(--text-muted);font-size:11px;">${created}</td>
        <td class="actions-cell"><div class="action-btns">
          <button class="btn btn-sm" onclick="openEditAdminModal('${esc(a.id)}')">Edit</button>
          ${status === 'active'
            ? `<button class="btn btn-sm btn-danger" onclick="toggleAdminStatus('${esc(a.id)}','inactive')"${isSelf?' disabled title="Cannot deactivate yourself"':''}>Deactivate</button>`
            : `<button class="btn btn-sm btn-success" onclick="toggleAdminStatus('${esc(a.id)}','active')">Activate</button>`}
          <button class="btn btn-sm btn-danger" onclick="deleteAdmin('${esc(a.id)}')"${isSelf?' disabled title="Cannot delete yourself"':''}>Delete</button>
        </div></td>
      </tr>`;
    }).join('');
  } catch {
    if (empty) empty.style.display = 'block';
  }
}

async function toggleAdminStatus(id, status) {
  if (!confirm('Set this admin account to ' + status + '?')) return;
  try {
    const r = await secureFetch(API + 'auth.php?action=toggle-admin-status', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, status})
    });
    const d = await r.json();
    if (d.success) { loadAdmins(); }
    else { alert(d.error || 'Failed to update status'); }
  } catch { alert('Error updating admin status'); }
}

async function deleteAdmin(id) {
  if (!confirm('Are you sure you want to delete this admin account? This cannot be undone.')) return;
  try {
    const r = await secureFetch(API + 'auth.php?action=delete-admin', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) { loadAdmins(); }
    else { alert(d.error || 'Failed to delete admin'); }
  } catch { alert('Error deleting admin'); }
}

function openAddAdminModal() {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = `
    <h2>Add Admin Account</h2>
    <label>Username</label>
    <input id="aa-username" placeholder="admin username" />
    <label>Email</label>
    <input type="email" id="aa-email" placeholder="admin@example.com" />
    <label>Display Name</label>
    <input id="aa-name" placeholder="Display name (optional)" />
    <label>Password (min 4 characters)</label>
    <input type="password" id="aa-password" placeholder="Password" />
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveNewAdmin()">Add Admin</button>
    </div>
  `;
  overlay.classList.add('open');
}

async function saveNewAdmin() {
  const username = document.getElementById('aa-username').value.trim();
  const email = document.getElementById('aa-email').value.trim();
  const password = document.getElementById('aa-password').value;
  const name = document.getElementById('aa-name').value.trim();
  if (!username) { alert('Username is required'); return; }
  if (password.length < 4) { alert('Password must be at least 4 characters'); return; }
  try {
    const r = await secureFetch(API + 'auth.php?action=create-admin', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({username, email, password, name: name || username})
    });
    const d = await r.json();
    if (d.success) {
      closeModal();
      loadAdmins();
    } else {
      alert(d.error || 'Failed to create admin');
    }
  } catch {
    alert('Error creating admin');
  }
}

let _adminListData = [];

async function openEditAdminModal(id) {
  try {
    const r = await secureFetch(API + 'auth.php?action=admins');
    _adminListData = await r.json();
  } catch { _adminListData = []; }
  const a = Array.isArray(_adminListData) ? _adminListData.find(x => x.id === id) : null;
  if (!a) { alert('Admin not found'); return; }

  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = `
    <h2>Edit Admin</h2>
    <label>Username</label>
    <input id="ae-username" value="${esc(a.username)}" disabled style="opacity:0.6;" />
    <label>Email</label>
    <input type="email" id="ae-email" value="${esc(a.email || '')}" placeholder="admin@example.com" />
    <label>Display Name</label>
    <input id="ae-name" value="${esc(a.name || a.username)}" />
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveEditAdmin('${esc(a.id)}')">Save</button>
    </div>
  `;
  overlay.classList.add('open');
}

async function saveEditAdmin(id) {
  const email = document.getElementById('ae-email').value.trim();
  const name = document.getElementById('ae-name').value.trim();
  if (!name) { alert('Name is required'); return; }
  try {
    const r = await secureFetch(API + 'auth.php?action=update-admin', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, name, email})
    });
    const d = await r.json();
    if (d.success) { closeModal(); loadAdmins(); }
    else { alert(d.error || 'Failed to update admin'); }
  } catch { alert('Error updating admin'); }
}
