'use strict';

// ====== Admin Applications ======
var allAdminApps = [];

async function loadAdminApplications() {
  try {
    const r = await fetch(API + 'applications.php');
    allAdminApps = await r.json();
    if (!Array.isArray(allAdminApps)) allAdminApps = [];
  } catch (e) { allAdminApps = []; }
  renderAdminApplications();
}

function renderAdminApplications() {
  const body = document.getElementById('admin-app-table-body');
  const empty = document.getElementById('admin-app-empty');
  if (!body) return;

  const statusFilter = document.getElementById('admin-app-status-filter')?.value || 'all';
  const searchQ = (document.getElementById('admin-app-search')?.value || '').toLowerCase().trim();

  let filtered = allAdminApps.filter(a => {
    if (statusFilter !== 'all' && (a.status || '') !== statusFilter) return false;
    if (searchQ) {
      const haystack = [a.applicantName, a.jobTitle, a.businessOwnerEmail, a.applicantEmail].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(searchQ)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    body.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  body.innerHTML = filtered.map(a => {
    const statusColors = { new: '#3b82f6', reviewed: '#f59e0b', shortlisted: '#22c55e', rejected: '#ef4444' };
    const sc = statusColors[a.status] || '#6b7280';
    return '<tr>'
      + '<td><strong>' + esc(a.applicantName) + '</strong></td>'
      + '<td>' + esc(a.jobTitle) + '</td>'
      + '<td>' + esc(a.businessOwnerEmail) + '</td>'
      + '<td><a href="mailto:' + esc(a.applicantEmail) + '" style="color:var(--accent);text-decoration:none;">' + esc(a.applicantEmail) + '</a></td>'
      + '<td>' + formatDate(a.submittedAt) + '</td>'
      + '<td><span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:600;background:' + sc + '20;color:' + sc + ';text-transform:uppercase;">' + esc(a.status) + '</span></td>'
      + '<td style="white-space:nowrap;">'
      + '<button class="btn btn-sm" onclick="adminViewApplication(\'' + a.id + '\')" style="margin-right:4px;">View</button>'
      + '<button class="btn btn-sm btn-danger" onclick="adminDeleteApplication(\'' + a.id + '\')">Delete</button>'
      + '</td>'
      + '</tr>';
  }).join('');
}

function adminViewApplication(appId) {
  const app = allAdminApps.find(a => a.id === appId);
  if (!app) return;

  const statusColors = { new: '#3b82f6', reviewed: '#f59e0b', shortlisted: '#22c55e', rejected: '#ef4444' };
  const sc = statusColors[app.status] || '#6b7280';
  const cvHtml = app.cvFilePath
    ? '<a href="' + esc(app.cvFilePath) + '" target="_blank" class="btn btn-sm" style="text-decoration:none;display:inline-flex;align-items:center;gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download CV</a>'
    : '<span style="color:var(--text-secondary);font-size:12px;">No CV</span>';

  const statusOptions = ['new', 'reviewed', 'shortlisted', 'rejected'].map(s =>
    '<option value="' + s + '" ' + (s === app.status ? 'selected' : '') + '>' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>'
  ).join('');

  document.getElementById('modal-content').innerHTML = ''
    + '<div style="min-width:400px;">'
    + '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;">'
    + '<h3 style="margin:0;">' + esc(app.applicantName) + '</h3>'
    + '<span style="display:inline-block;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:600;background:' + sc + '20;color:' + sc + ';text-transform:uppercase;">' + esc(app.status) + '</span>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;font-size:13px;">'
    + '<div><strong>Email:</strong><br><a href="mailto:' + esc(app.applicantEmail) + '" style="color:var(--accent);text-decoration:none;">' + esc(app.applicantEmail) + '</a></div>'
    + (app.applicantPhone ? '<div><strong>Phone:</strong><br>' + esc(app.applicantPhone) + '</div>' : '')
    + (app.applicantCity ? '<div><strong>City:</strong><br>' + esc(app.applicantCity) + '</div>' : '')
    + '<div><strong>Job Title:</strong><br>' + esc(app.applicantJobTitle || '—') + '</div>'
    + (app.yearsExperience ? '<div><strong>Experience:</strong><br>' + esc(app.yearsExperience) + ' yrs</div>' : '')
    + '</div>'
    + (app.skills ? '<div style="margin-bottom:12px;font-size:13px;"><strong>Skills:</strong><br>' + esc(app.skills) + '</div>' : '')
    + (app.coverMessage ? '<div style="margin-bottom:12px;font-size:13px;background:var(--section-bg);padding:12px;border-radius:10px;border:1px solid var(--border);"><strong>Cover Message:</strong><br>' + esc(app.coverMessage) + '</div>' : '')
    + '<div style="margin-bottom:16px;font-size:13px;"><strong>CV:</strong><br>' + cvHtml + '</div>'
    + (app.portfolioUrl ? '<div style="margin-bottom:16px;font-size:13px;"><strong>Portfolio:</strong><br><a href="' + esc(app.portfolioUrl) + '" target="_blank" style="color:var(--accent);text-decoration:none;">' + esc(app.portfolioUrl) + '</a></div>' : '')
    + '<div style="margin-bottom:16px;font-size:12px;color:var(--text-secondary);"><strong>Submitted:</strong> ' + formatDate(app.submittedAt) + '</div>'
    + '<div style="margin-bottom:16px;">'
    + '<label style="font-size:12px;font-weight:600;display:block;margin-bottom:4px;">Status</label>'
    + '<select id="app-status-select" style="width:100%;padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--input-bg);color:var(--input-text);font-size:13px;">' + statusOptions + '</select>'
    + '</div>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;">'
    + '<button class="btn" onclick="closeModal()">Close</button>'
    + '<button class="btn btn-primary" onclick="adminUpdateAppStatus(\'' + app.id + '\')">Save Status</button>'
    + '</div>'
    + '</div>';

  document.getElementById('modal-overlay').classList.add('open');
}

async function adminUpdateAppStatus(appId) {
  const select = document.getElementById('app-status-select');
  if (!select) return;
  const newStatus = select.value;
  try {
    const r = await secureFetch(API + 'applications.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: appId, status: newStatus })
    });
    const d = await r.json();
    if (d.success) {
      closeModal();
      loadAdminApplications();
    } else {
      alert(d.error || 'Update failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function adminDeleteApplication(appId) {
  if (!confirm('Delete this application?')) return;
  try {
    const r = await secureFetch(API + 'applications.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: appId })
    });
    const d = await r.json();
    if (d.success) {
      loadAdminApplications();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}
