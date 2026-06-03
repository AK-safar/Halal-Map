'use strict';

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
        + '<button class="btn btn-sm btn-danger" onclick="event.stopPropagation();deleteApp(\'' + a.id + '\')" style="margin-left:4px;">Delete</button>'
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

// ====== User Dashboard: Jobs I Applied To ======
async function loadMyJobApplied() {
  const listEl = $('job-applied-list');
  const emptyEl = $('job-applied-empty');
  if (!listEl) return;

  try {
    const [appsRes, bizRes, allBizRes] = await Promise.all([
      fetch(API + 'applications.php'),
      fetch(API + 'user-businesses.php').catch(() => null),
      fetch(API + 'businesses.php').catch(() => null)
    ]);
    const apps = await appsRes.json();
    const bizMap = {};
    const allBiz = allBizRes ? await allBizRes.json().catch(() => []) : [];
    allBiz.forEach(b => { if (b.id) bizMap[b.id] = b.name || b.shop_name || b.id; });
    const userBiz = bizRes ? await bizRes.json().catch(() => []) : [];
    userBiz.forEach(b => { if (b.id) bizMap[b.id] = b.name || b.shop_name || b.id; });

    if (!Array.isArray(apps) || apps.length === 0) {
      listEl.innerHTML = '';
      if (emptyEl) emptyEl.style.display = 'block';
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    const statusColors = { new: '#3b82f6', reviewed: '#f59e0b', shortlisted: '#22c55e', rejected: '#ef4444' };
    const statusLabels = { new: 'New', reviewed: 'Reviewed', shortlisted: 'Shortlisted', rejected: 'Rejected' };

    listEl.innerHTML = apps.map(a => {
      const sc = statusColors[a.status] || '#6b7280';
      const bizName = bizMap[a.businessId] || a.businessId || '';
      return '<div style="background:var(--section-bg);border:1px solid var(--border);border-radius:12px;padding:14px 16px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;">'
        + '<div style="flex:1;min-width:200px;">'
        + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        + '<strong style="font-size:14px;">' + esc(a.jobTitle || 'Job') + '</strong>'
        + '<span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:10px;font-weight:600;background:' + sc + '20;color:' + sc + ';text-transform:uppercase;">' + (statusLabels[a.status] || a.status) + '</span>'
        + '</div>'
        + (bizName ? '<div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">' + esc(bizName) + '</div>' : '')
        + '<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Applied: ' + (a.submittedAt ? new Date(a.submittedAt).toLocaleDateString() : '') + '</div>'
        + '</div>'
        + '<button class="btn btn-sm btn-outline" onclick="openJobReview(\'' + a.id + '\')" style="align-self:center;flex-shrink:0;">Review</button>'
        + '</div>';
    }).join('');
  } catch {
    if (emptyEl) emptyEl.style.display = 'block';
  }
}

function openJobReview(appId) {
  const existing = document.getElementById('job-review-modal');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'job-review-modal';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;padding:20px;';
  overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };

  (async () => {
    try {
      const [appsRes, jobsRes, allBizRes] = await Promise.all([
        fetch(API + 'applications.php'),
        fetch('data/jobs.json?_t=' + Date.now()).catch(() => null),
        fetch(API + 'businesses.php').catch(() => null)
      ]);
      const apps = await appsRes.json();
      const app = (Array.isArray(apps) ? apps : []).find(a => a.id === appId);
      if (!app) { overlay.innerHTML = '<div style="background:var(--bg);border-radius:16px;padding:24px;">Application not found</div>'; document.body.appendChild(overlay); return; }

      const jobs = (jobsRes && jobsRes.ok) ? await jobsRes.json() : [];
      const job = (Array.isArray(jobs) ? jobs : []).find(j => j.id === app.jobId) || {};
      const allBiz = (allBizRes && allBizRes.ok) ? await allBizRes.json().catch(() => []) : [];
      const jBiz = (Array.isArray(allBiz) ? allBiz : []).find(b => b.id === app.businessId) || {};
      const bizName = jBiz.name || job.businessName || '';
      const bizLogo = jBiz.logo || '';
      const jCat = job.category || '';

      const typeLabels = { 'full-time': 'Vollzeit', 'part-time': 'Teilzeit', 'internship': 'Praktikum', 'minijob': 'Minijob', 'freelance': 'Freelance', 'volunteer': 'Ehrenamt' };
      const logoHtml = bizLogo
        ? '<img src="' + esc(bizLogo) + '" style="width:48px;height:48px;border-radius:10px;object-fit:contain;border:1px solid var(--glass-border);background:var(--input-bg);flex-shrink:0;" />'
        : '<div style="width:48px;height:48px;border-radius:10px;background:var(--input-bg);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">💼</div>';

      overlay.innerHTML = '<div style="background:var(--bg);border-radius:16px;max-width:480px;width:100%;max-height:90vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,0.3);">'
        + '<div style="padding:20px;position:relative;">'
        + '<button onclick="document.getElementById(\'job-review-modal\').remove()" style="position:absolute;top:18px;right:18px;background:none;border:none;font-size:20px;cursor:pointer;color:var(--text-secondary);line-height:1;">×</button>'
        + '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">'
        + logoHtml
        + '<div style="flex:1;min-width:0;">'
        + '<div style="color:var(--accent);font-size:12px;">' + (job.featured ? '<span style="display:inline-flex;align-items:center;gap:3px;margin-right:6px;font-size:9px;font-weight:700;text-transform:uppercase;background:rgba(251,191,36,0.15);color:#fbbf24;padding:1px 5px;border-radius:4px;letter-spacing:0.3px;">⭐ Featured</span>' : '') + esc(jCat) + '</div>'
        + '<div style="font-size:18px;font-weight:600;">' + esc(job.title || app.jobTitle || '') + '</div>'
        + (bizName ? '<div style="font-size:13px;color:var(--accent);font-weight:600;margin-top:1px;">' + esc(bizName) + '</div>' : '')
        + '</div>'
        + '</div>'
        + '<div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:var(--text-primary);margin-bottom:12px;">'
        + (job.location ? '<span>📍 ' + esc(job.location) + '</span>' : '')
        + (job.employmentType ? '<span>💼 ' + (typeLabels[job.employmentType] || job.employmentType) + '</span>' : '')
        + '</div>'
        + (job.description ? '<div style="font-size:13px;color:var(--text-primary);line-height:1.6;white-space:pre-line;">' + esc(job.description) + '</div>' : '')
        + '</div>'
        + '</div>';

      document.body.appendChild(overlay);
    } catch {
      overlay.innerHTML = '<div style="background:var(--bg);border-radius:16px;padding:24px;text-align:center;color:var(--text-secondary);">Failed to load job details</div>';
      document.body.appendChild(overlay);
    }
  })();
}

async function bizUpdateAppStatus(appId) {
  const select = document.getElementById('biz-app-status-select');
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
      const modal = document.getElementById('biz-app-modal');
      if (modal) modal.remove();
      loadMyApplications();
    } else {
      alert(d.error || 'Update failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function deleteApp(id) {
  if (!confirm('Delete this application?')) return;
  try {
    const r = await secureFetch(API + 'applications.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyApplications();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting application'); }
}
