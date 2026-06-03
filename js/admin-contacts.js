'use strict';

function loadContactMessages() {
  const tbody = document.getElementById('cm-table-body');
  const empty = document.getElementById('cm-empty');
  if (!tbody) return;
  try {
    const status = document.getElementById('cm-filter-status')?.value || '';
    const raw = JSON.parse(localStorage.getItem('halal_contact_messages') || '[]');
    let msgs = raw;
    if (status) msgs = msgs.filter(function (m) { return m.status === status; });
    if (msgs.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = msgs.map(function (m) {
      const date = m.created_at ? m.created_at.slice(0, 10) : '-';
      const statusClass = m.status === 'unread' ? 'pending' : 'approved';
      return '<tr>'
        + '<td style="white-space:nowrap;font-size:11px;">' + date + '</td>'
        + '<td>' + esc(m.name) + '</td>'
        + '<td><a href="mailto:' + esc(m.email) + '" style="color:var(--accent);text-decoration:none;">' + esc(m.email) + '</a></td>'
        + '<td style="font-size:11px;text-transform:capitalize;">' + esc(m.subject) + '</td>'
        + '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(m.message || '') + '</td>'
        + '<td><span class="status-badge status-' + statusClass + '">' + esc(m.status) + '</span></td>'
        + '<td class="actions-cell"><div class="action-btns">'
        + (m.status === 'unread'
          ? '<button class="btn btn-sm btn-success" onclick="markContactRead(\'' + m.id + '\')">Mark Read</button>'
          : '')
        + '<button class="btn btn-sm btn-danger" onclick="deleteContactMessage(\'' + m.id + '\')">Delete</button>'
        + '</div></td></tr>';
    }).join('');
  } catch (e) {
    if (tbody) tbody.innerHTML = '';
  }
}

function markContactRead(id) {
  try {
    const raw = JSON.parse(localStorage.getItem('halal_contact_messages') || '[]');
    const idx = raw.findIndex(function (m) { return m.id === id; });
    if (idx === -1) return;
    raw[idx].status = 'read';
    localStorage.setItem('halal_contact_messages', JSON.stringify(raw));
    loadContactMessages();
  } catch (e) {}
}

function deleteContactMessage(id) {
  if (!confirm('Delete this message permanently?')) return;
  try {
    const raw = JSON.parse(localStorage.getItem('halal_contact_messages') || '[]');
    const filtered = raw.filter(function (m) { return m.id !== id; });
    localStorage.setItem('halal_contact_messages', JSON.stringify(filtered));
    loadContactMessages();
  } catch (e) {}
}
