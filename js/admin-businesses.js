async function loadStats() {
  try {
    const [biz, pending, reviews, feedback, users, ads, stories, jobs, categories, applications, userBizData] = await Promise.all([
      fetch(API + 'businesses.php').then(r => r.json()),
      fetch(API + 'submissions.php').then(r => r.json()),
      fetch(API + 'reviews.php').then(r => r.json()),
      fetch(API + 'business-feedback.php?all=1').then(r => r.json()).catch(() => []),
      fetch(API + 'users.php?action=list').then(r => r.json()),
      fetch(API + 'ads.php').then(r => r.json()).catch(() => []),
      fetch(API + 'stories.php').then(r => r.json()).catch(() => []),
      fetch(API + 'jobs.php').then(r => r.json()).catch(() => []),
      fetch(API + 'categories.php').then(r => r.json()).catch(() => []),
      fetch(API + 'applications.php').then(r => r.json()).catch(() => []),
      fetch(API + 'admin-approve.php?action=all-user-businesses').then(r => r.json()).catch(() => [])
    ]);
    allBiz = Array.isArray(biz) ? biz : [];
    allPending = Array.isArray(pending) ? pending : [];
    const fbReviews = (Array.isArray(feedback) ? feedback : []).map(f => ({
      id: f.id, business_id: f.business_id, user_name: f.user_name,
      rating: f.rating, comment: f.comment || '',
      status: f.approved ? 'approved' : 'pending', created_at: f.created_at
    }));
    allReviews = [...(Array.isArray(reviews) ? reviews : []), ...fbReviews];
    allUsers = Array.isArray(users) ? users : [];

    window._bizOwnerMap = {};
    window._userNameMap = {};
    allUsers.forEach(u => { if (u.id) window._userNameMap[u.id] = u.name || u.email || u.id; });
    let adminCount = 0;
    try {
      const adminR = await fetch(API + 'auth.php?action=admins');
      const adminData = await adminR.json();
      if (Array.isArray(adminData)) {
        adminData.forEach(a => { if (a.id) window._userNameMap[a.id] = a.name || a.username || a.id; });
        adminCount = adminData.length;
      }
    } catch {}
    (Array.isArray(userBizData) ? userBizData : []).forEach(ub => {
      if (ub.id && ub.user_id) window._bizOwnerMap[ub.id] = ub.user_id;
    });
    allBiz.forEach(b => {
      if (b.id && b.user_id) window._bizOwnerMap[b.id] = b.user_id;
    });

    const bizUsers = allUsers.filter(u => u.role === 'business_user').length;
    const normalUsers = allUsers.filter(u => u.role === 'normal_user').length;
    const totalAds = Array.isArray(ads) ? ads.length : 0;
    const activeStories = Array.isArray(stories) ? stories.filter(s => s.status === 'active').length : 0;
    const activeJobs = Array.isArray(jobs) ? jobs.filter(j => j.status === 'active').length : 0;
    const catCount = Array.isArray(categories) ? categories.length : 0;
    const appCount = Array.isArray(applications) ? applications.length : 0;

    try {
      const sr = await fetch(API + 'compliance.php?action=all-scores');
      const scores = await sr.json();
      if (Array.isArray(scores)) {
        allComplianceScores = {};
        scores.forEach(s => { allComplianceScores[s.business_id] = s; });
      }
    } catch { allComplianceScores = {}; }

    let reportsCount = 0;
    try {
      const rr = await fetch(API + 'story-reports.php');
      const reports = await rr.json();
      if (Array.isArray(reports)) reportsCount = reports.length;
    } catch {}

    let eventsCount = 0;
    try {
      const er = await fetch(API + 'events.php');
      const events = await er.json();
      if (Array.isArray(events)) eventsCount = events.length;
    } catch {}

    let analyticsCount = 0;
    try {
      const ar = await fetch(API + 'analytics-report.php?action=summary&_t=' + Date.now(), { cache: 'no-store' });
      const ad = await ar.json();
      if (ad.success && ad.data) {
        analyticsCount = (ad.data.total_views || 0) + (ad.data.month_views || 0);
      }
    } catch {}

    const pendingCount = allPending.filter(p => p.status === 'pending').length;
    const totalReviews = allReviews.length;
    const mostlyHalal = Object.values(allComplianceScores).filter(s => s.details && s.details.some(d => d.answer && d.answer !== '')).length;

    document.getElementById('stats-row').innerHTML = `
      <div class="widget" onclick="switchTab('businesses')">
        <div class="widget-icon widget-icon-accent"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/></svg></div>
        <div class="widget-value">${allBiz.length}</div>
        <div class="widget-label">Businesses</div>
      </div>
      <div class="widget" onclick="switchTab('business-users')">
        <div class="widget-icon widget-icon-cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M12 6h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/><path d="M8 6h.01"/><path d="M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/><rect x="4" y="2" width="16" height="20" rx="2"/></svg></div>
        <div class="widget-value">${bizUsers}</div>
        <div class="widget-label">Business Users</div>
      </div>
      <div class="widget" onclick="switchTab('users')">
        <div class="widget-icon widget-icon-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/></svg></div>
        <div class="widget-value">${normalUsers}</div>
        <div class="widget-label">Users</div>
      </div>
      <div class="widget" onclick="switchTab('admins')">
        <div class="widget-icon widget-icon-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg></div>
        <div class="widget-value">${adminCount}</div>
        <div class="widget-label">Admins</div>
      </div>
      <div class="widget" onclick="switchTab('pending')">
        <div class="widget-icon widget-icon-warning"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg></div>
        <div class="widget-value">${pendingCount}</div>
        <div class="widget-label">Pending Users</div>
      </div>
      <div class="widget" onclick="switchTab('compliance')">
        <div class="widget-icon widget-icon-success"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg></div>
        <div class="widget-value">${mostlyHalal}</div>
        <div class="widget-label">Compliance</div>
      </div>
      <div class="widget" onclick="switchTab('ads')">
        <div class="widget-icon widget-icon-orange"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg></div>
        <div class="widget-value">${totalAds}</div>
        <div class="widget-label">Ads</div>
      </div>
      <div class="widget" onclick="switchTab('stories')">
        <div class="widget-icon widget-icon-pink"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/></svg></div>
        <div class="widget-value">${activeStories}</div>
        <div class="widget-label">Stories</div>
      </div>
      <div class="widget" onclick="switchTab('reviews')">
        <div class="widget-icon widget-icon-warning"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg></div>
        <div class="widget-value">${totalReviews}</div>
        <div class="widget-label">Reviews</div>
      </div>
      <div class="widget" onclick="switchTab('reports')">
        <div class="widget-icon widget-icon-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/></svg></div>
        <div class="widget-value">${reportsCount}</div>
        <div class="widget-label">Reports</div>
      </div>
      <div class="widget" onclick="switchTab('jobs')">
        <div class="widget-icon widget-icon-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg></div>
        <div class="widget-value">${activeJobs}</div>
        <div class="widget-label">Jobs</div>
      </div>
      <div class="widget" onclick="switchTab('applications')">
        <div class="widget-icon widget-icon-teal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg></div>
        <div class="widget-value">${appCount}</div>
        <div class="widget-label">Applications</div>
      </div>
      <div class="widget" onclick="switchTab('events')">
        <div class="widget-icon widget-icon-cyan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg></div>
        <div class="widget-value">${eventsCount}</div>
        <div class="widget-label">Events</div>
      </div>
      <div class="widget" onclick="switchTab('categories')">
        <div class="widget-icon widget-icon-gray"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/></svg></div>
        <div class="widget-value">${catCount}</div>
        <div class="widget-label">Categories</div>
      </div>
      <div class="widget" onclick="switchTab('analytics')">
        <div class="widget-icon widget-icon-success"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg></div>
        <div class="widget-value">${analyticsCount}</div>
        <div class="widget-label">Analytics</div>
      </div>
    `;

    const recent = [...allBiz].sort((a, b) => {
      const da = a.created_at ? new Date(a.created_at) : new Date(0);
      const db = b.created_at ? new Date(b.created_at) : new Date(0);
      return db - da;
    }).slice(0, 8);

    const recentEl = document.getElementById('recently-added');
    if (recent.length === 0) {
      recentEl.innerHTML = '<div style="font-size:12px;color:var(--text-muted);padding:4px 0;">No businesses yet</div>';
    } else {
      recentEl.innerHTML = recent.map(b => {
        const catLabel = getCatLabel(b.category);
        const city = esc(b.city || '');
        const name = esc(b.name);
        const logoHtml = b.logo
          ? `<img src="${esc(b.logo)}" alt="" class="recent-logo" />`
          : `<div class="recent-logo">${name.charAt(0).toUpperCase()}</div>`;
        const dateStr = b.created_at ? formatDate(b.created_at) : '';
        return `<div class="recent-item">
          ${logoHtml}
          <div class="recent-info">
            <div class="r-name">${name}</div>
            <div class="r-meta"><span>${esc(catLabel)}</span><span class="r-dot"></span><span>${city || '—'}</span></div>
          </div>
          <div class="recent-date">${dateStr}</div>
        </div>`;
      }).join('');
    }
    loadOverviewAnalytics();
  } catch { console.error('Failed to load stats'); }
}

async function loadBiz() {
  try {
    const r = await fetch(API + 'businesses.php');
    allBiz = await r.json();
  } catch { allBiz = []; }
  renderBizTable();
}

function populateCatFilters() {
  const sel = document.getElementById('biz-cat-filter');
  if (!sel) return;
  sel.innerHTML = '<option value="all">All Categories</option>';
  const cats = getActiveCategories();
  cats.forEach(c => {
    sel.innerHTML += `<option value="${esc(c.id)}">${esc(c.label)}</option>`;
  });
}

function updateSubcatFilter() {
  const catSel = document.getElementById('biz-cat-filter');
  const subSel = document.getElementById('biz-subcat-filter');
  if (!catSel || !subSel) return;
  const catId = catSel.value;
  subSel.innerHTML = '<option value="all">All Subcategories</option>';
  if (catId === 'all') return;
  const cat = getCat(catId);
  if (cat && Array.isArray(cat.subcategories)) {
    cat.subcategories.forEach(s => {
      subSel.innerHTML += `<option value="${esc(s)}">${esc(s)}</option>`;
    });
  }
}

function renderBizTable() {
  const container = document.getElementById('biz-grouped-container');
  const empty = document.getElementById('biz-empty');
  if (!container) return;

  let filtered = [...allBiz];

  // Search
  const q = (document.getElementById('biz-search')?.value || '').toLowerCase();
  if (q) filtered = filtered.filter(b =>
    (b.name || '').toLowerCase().includes(q) ||
    (b.city || '').toLowerCase().includes(q) ||
    (b.street || '').toLowerCase().includes(q)
  );

  // Category filter
  const cat = document.getElementById('biz-cat-filter')?.value || 'all';
  if (cat !== 'all') filtered = filtered.filter(b => b.category === cat);

  // Subcategory filter
  const subcat = document.getElementById('biz-subcat-filter')?.value || 'all';
  if (subcat !== 'all') filtered = filtered.filter(b => b.subcategory === subcat);

  // Legal type filter
  const legal = document.getElementById('biz-legal-filter')?.value || 'all';
  if (legal !== 'all') filtered = filtered.filter(b => b.business_legal_type === legal);

  // Sort
  const sort = document.getElementById('biz-sort')?.value || 'date_desc';
  filtered.sort((a, b) => {
    if (sort === 'alpha') return (a.name || '').localeCompare(b.name || '');
    if (sort === 'category') return (a.category || '').localeCompare(b.category || '');
    if (sort === 'date_asc') return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    if (sort === 'hplus') return (b.hplus_score || 0) - (a.hplus_score || 0);
    if (sort === 'approval') return ((b.approved ? 1 : 0) - (a.approved ? 1 : 0));
    if (sort === 'compliance') return (b.compliance_score || 0) - (a.compliance_score || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  if (filtered.length === 0) {
    container.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  // Group by category
  const groups = {};
  filtered.forEach(b => {
    const catId = b.category || 'uncategorized';
    if (!groups[catId]) groups[catId] = [];
    groups[catId].push(b);
  });

  container.innerHTML = Object.entries(groups).map(([catId, bizs]) => {
    const catLabel = getCatLabel(catId);
    const catColor = getCatColor(catId);
    return `<div class="biz-group">
      <h4 class="biz-group-title" style="color:${catColor}">
        <span class="biz-group-dot" style="background:${catColor}"></span>${esc(catLabel)}
        <span class="biz-group-count">(${bizs.length})</span>
      </h4>
      <table class="biz-table"><thead><tr>
        <th>Business Name</th><th>City</th><th>Legal Type</th><th>H+ Score</th><th>Compliance</th><th>Approved</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody>
        ${bizs.map(b => renderBizRow(b)).join('')}
      </tbody></table>
    </div>`;
  }).join('');
}

function renderBizRow(b) {
  const compScore = allComplianceScores[b.id] ? (allComplianceScores[b.id].total_score || null) : null;
  const hplus = compScore !== null ? compScore : '—';
  let compBadge = '—';
  if (compScore !== null) {
    const key = compScore >= 5.0 ? 'fully_halal' : compScore >= 3.5 ? 'mostly_halal' : compScore >= 1.0 ? 'partial' : 'non_compliant';
    const label = compScore >= 5.0 ? 'Fully Halal Certified' : compScore >= 3.5 ? 'Mostly Halal Compliant' : compScore >= 1.0 ? 'Partial Compliance' : 'Non-Compliant';
    compBadge = '<span class="hc-badge hc-badge-' + key + '">' + label + '</span>';
  }
  const approved = b.approved ? `<span class="status-badge status-approved">Approved</span>` : `<span class="status-badge status-pending">Pending</span>`;
  const status = b.status || 'active';
  const statusBadge = status === 'active' ? `<span class="status-badge status-approved">Active</span>` : `<span class="status-badge status-rejected">Inactive</span>`;
  return `<tr>
    <td><strong>${esc(b.name || '—')}</strong></td>
    <td>${esc(b.city || '—')}</td>
    <td>${esc(b.business_legal_type || '—')}</td>
    <td>${hplus}</td>
    <td>${compBadge}</td>
    <td>${approved}</td>
    <td>${statusBadge}</td>
    <td class="actions-cell"><div class="action-btns">
      <button class="btn btn-sm" onclick="openBizModal('${esc(b.id)}')">Edit</button>
      <button class="btn btn-sm ${b.approved ? 'btn-warning' : 'btn-success'}" onclick="toggleBizApproval('${esc(b.id)}', ${!b.approved})">
        ${b.approved ? 'Unapprove' : 'Approve'}
      </button>
      <button class="btn btn-sm btn-danger" onclick="deleteBiz('${esc(b.id)}')">Delete</button>
    </div></td>
  </tr>`;
}

async function toggleBizApproval(id, approve) {
  try {
    const r = await secureFetch(API + 'businesses.php', {
      method: 'PUT',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, approved: approve})
    });
    const d = await r.json();
    if (d.success) loadBiz();
    else alert(d.error || 'Failed to update');
  } catch { alert('Error updating approval'); }
}

async function deleteBiz(id) {
  if (!confirm('Delete this business permanently?')) return;
  try {
    const r = await secureFetch(API + 'businesses.php', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action: 'delete', id})
    });
    const d = await r.json();
    if (d.success) loadBiz();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting business'); }
}

var _bizPhotos = [];

function openBizModal(id) {
  const b = id ? allBiz.find(x => x.id === id) : null;
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const isEdit = !!b;
  _bizPhotos = b && Array.isArray(b.photos) ? b.photos.slice() : [];
  const secStyle = 'font-size:13px;font-weight:700;margin:18px 0 8px;padding-bottom:4px;border-bottom:1px solid var(--border);';
  content.innerHTML = `
    <h2>${isEdit ? 'Edit' : 'Add'} Business</h2>

    <div style="${secStyle}">Basic Info</div>
    <label>Business Name *</label>
    <input id="biz-name" value="${esc(b ? b.name : '')}" placeholder="e.g. My Halal Restaurant" />
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div>
        <label>Category *</label>
        <select id="biz-cat" onchange="updateBizSubcat()">
          <option value="">Select category</option>
          ${getActiveCategories().map(c => `<option value="${esc(c.id)}" ${b && b.category === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label>Subcategory</label>
        <select id="biz-subcat"><option value="">Select subcategory</option></select>
      </div>
    </div>
    <label>Shop Name</label>
    <input id="biz-shop-name" value="${esc(b ? b.shop_name || '' : '')}" placeholder="Display name if different" />

    <div style="${secStyle}">Address</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div>
        <label>Street</label>
        <input id="biz-street" value="${esc(b ? b.street || '' : '')}" placeholder="Street" />
      </div>
      <div>
        <label>House Number</label>
        <input id="biz-house-number" value="${esc(b ? b.house_number || '' : '')}" placeholder="123" />
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div>
        <label>Postal Code</label>
        <input id="biz-postal-code" value="${esc(b ? b.postal_code || '' : '')}" placeholder="30159" />
      </div>
      <div>
        <label>City</label>
        <input id="biz-city" value="${esc(b ? b.city || '' : '')}" placeholder="Hannover" />
      </div>
    </div>
    <label>State</label>
    <select id="biz-state">
      <option value="">Select state</option>
      ${GERMAN_STATES.map(s => `<option value="${esc(s.name)}" ${b && b.state === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
    </select>

    <div style="${secStyle}">Details</div>
    <label>Description</label>
    <textarea id="biz-desc" rows="3" placeholder="Describe your business...">${esc(b ? b.description || '' : '')}</textarea>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div>
        <label>Website</label>
        <input id="biz-website" value="${esc(b ? b.website || '' : '')}" placeholder="https://example.com" />
      </div>
      <div>
        <label>Video URL</label>
        <input id="biz-video" value="${esc(b ? b.video_url || '' : '')}" placeholder="https://youtube.com/watch?v=..." />
      </div>
    </div>
    <label>Why Halal?</label>
    <textarea id="biz-halal" rows="3" placeholder="Explain how your business meets halal standards...">${esc(b ? b.halal_reason || '' : '')}</textarea>

    <div style="${secStyle}">Legal</div>
    <label>Business Legal Type</label>
    <select id="biz-legal-type" onchange="toggleBizLegalCustom()">
      <option value="">Select legal structure...</option>
      <option value="Kleingewerbe" ${b && b.business_legal_type === 'Kleingewerbe' ? 'selected' : ''}>Kleingewerbe</option>
      <option value="Einzelunternehmen" ${b && b.business_legal_type === 'Einzelunternehmen' ? 'selected' : ''}>Einzelunternehmen</option>
      <option value="Freiberufler" ${b && b.business_legal_type === 'Freiberufler' ? 'selected' : ''}>Freiberufler</option>
      <option value="GbR" ${b && b.business_legal_type === 'GbR' ? 'selected' : ''}>GbR</option>
      <option value="UG (haftungsbeschränkt)" ${b && b.business_legal_type === 'UG (haftungsbeschränkt)' ? 'selected' : ''}>UG (haftungsbeschränkt)</option>
      <option value="GmbH" ${b && b.business_legal_type === 'GmbH' ? 'selected' : ''}>GmbH</option>
      <option value="GmbH &amp; Co. KG" ${b && b.business_legal_type === 'GmbH & Co. KG' ? 'selected' : ''}>GmbH &amp; Co. KG</option>
      <option value="AG" ${b && b.business_legal_type === 'AG' ? 'selected' : ''}>AG</option>
      <option value="Verein (e.V.)" ${b && b.business_legal_type === 'Verein (e.V.)' ? 'selected' : ''}>Verein (e.V.)</option>
      <option value="Stiftung" ${b && b.business_legal_type === 'Stiftung' ? 'selected' : ''}>Stiftung</option>
      <option value="NGO / Nonprofit" ${b && b.business_legal_type === 'NGO / Nonprofit' ? 'selected' : ''}>NGO / Nonprofit</option>
      <option value="Mosque / Islamic Center" ${b && b.business_legal_type === 'Mosque / Islamic Center' ? 'selected' : ''}>Mosque / Islamic Center</option>
      <option value="LLC" ${b && b.business_legal_type === 'LLC' ? 'selected' : ''}>LLC</option>
      <option value="Ltd." ${b && b.business_legal_type === 'Ltd.' ? 'selected' : ''}>Ltd.</option>
      <option value="Inc." ${b && b.business_legal_type === 'Inc.' ? 'selected' : ''}>Inc.</option>
      <option value="__other__" ${b && b.business_legal_type && !['Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG (haftungsbeschränkt)','GmbH','GmbH & Co. KG','AG','Verein (e.V.)','Stiftung','NGO / Nonprofit','Mosque / Islamic Center','LLC','Ltd.','Inc.'].includes(b.business_legal_type) ? 'selected' : ''}>Other</option>
    </select>
    <label id="biz-legal-custom-label" style="display:none;">Specify legal type</label>
    <input id="biz-legal-type-other" style="display:none;" value="${esc(b && b.business_legal_type_custom || '')}" placeholder="Enter your legal structure" />

    <div style="${secStyle}">Media</div>
    <label>Logo</label>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="biz-logo-file" accept="image/*" style="flex:1;" />
      ${b && b.logo ? '<a href="' + esc(b.logo) + '" target="_blank" style="font-size:11px;color:#fff;">Current</a>' : ''}
    </div>
    <label>Thumbnail</label>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="biz-thumb-file" accept="image/*" style="flex:1;" />
      ${b && b.thumbnail_image_url ? '<a href="' + esc(b.thumbnail_image_url) + '" target="_blank" style="font-size:11px;color:#fff;">Current</a>' : ''}
    </div>
    <label>Trade License</label>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="biz-license-file" accept="image/*,.pdf" style="flex:1;" />
      ${b && b.trade_license ? '<a href="' + esc(b.trade_license) + '" target="_blank" style="font-size:11px;color:#fff;">Current</a>' : ''}
    </div>
    <label>Photos</label>
    <div id="biz-photos-list" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px;">${renderBizPhotos()}</div>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="biz-photo-file" accept="image/*" style="flex:1;" onchange="uploadBizPhotoFile(this)" />
      <span id="biz-photo-file-name" style="font-size:11px;color:var(--text-muted);"></span>
    </div>

    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveBiz('${esc(b ? b.id : '')}')">${isEdit ? 'Save' : 'Add'}</button>
    </div>
  `;
  overlay.classList.add('open');
  if (b && b.category) { updateBizSubcat(); setTimeout(() => { const s = document.getElementById('biz-subcat'); if (s) s.value = b.subcategory || ''; }, 50); }
  toggleBizLegalCustom();
}

function updateBizSubcat() {
  const catSel = document.getElementById('biz-cat');
  const subSel = document.getElementById('biz-subcat');
  if (!catSel || !subSel) return;
  subSel.innerHTML = '<option value="">Select subcategory</option>';
  const cat = getCat(catSel.value);
  if (cat && Array.isArray(cat.subcategories)) {
    cat.subcategories.forEach(s => {
      subSel.innerHTML += `<option value="${esc(s)}">${esc(s)}</option>`;
    });
  }
}

async function saveBiz(id) {
  const name = document.getElementById('biz-name').value.trim();
  const category = document.getElementById('biz-cat').value;
  const subcategory = document.getElementById('biz-subcat').value;
  const shop_name = document.getElementById('biz-shop-name').value.trim();
  const street = document.getElementById('biz-street').value.trim();
  const house_number = document.getElementById('biz-house-number').value.trim();
  const postal_code = document.getElementById('biz-postal-code').value.trim();
  const city = document.getElementById('biz-city').value.trim();
  const state = document.getElementById('biz-state').value;
  const description = document.getElementById('biz-desc').value.trim();
  const website = document.getElementById('biz-website').value.trim();
  const video_url = document.getElementById('biz-video').value.trim();
  const halal_reason = document.getElementById('biz-halal').value.trim();
  const legalTypeSel = document.getElementById('biz-legal-type');
  const legalType = legalTypeSel.value === '__other__' ? '' : legalTypeSel.value;
  const legalCustom = legalTypeSel.value === '__other__' ? document.getElementById('biz-legal-type-other').value.trim() : '';
  if (!name || !category) { alert('Name and category are required'); return; }
  const data = {
    action: id ? 'update' : 'add', id: id || undefined,
    name, category, subcategory, shop_name,
    street, house_number, postal_code, city, state,
    description, website, video_url, halal_reason,
    business_legal_type: legalType, business_legal_type_custom: legalCustom,
    photos: _bizPhotos
  };
  const logoFile = document.getElementById('biz-logo-file')?.files?.[0];
  const thumbFile = document.getElementById('biz-thumb-file')?.files?.[0];
  const licenseFile = document.getElementById('biz-license-file')?.files?.[0];
  const photoFile = document.getElementById('biz-photo-file')?.files?.[0];
  const hasFiles = logoFile || thumbFile || licenseFile || photoFile;
  try {
    let r;
    if (hasFiles) {
      const fd = new FormData();
      fd.append('data', JSON.stringify(data));
      if (logoFile) fd.append('logo', logoFile);
      if (thumbFile) fd.append('thumbnail', thumbFile);
      if (licenseFile) fd.append('trade_license', licenseFile);
      if (photoFile) fd.append('photo', photoFile);
      r = await secureFetch(API + 'businesses.php', { method: 'POST', body: fd, headers: {} });
    } else {
      r = await secureFetch(API + 'businesses.php', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data)
      });
    }
    const d = await r.json();
    if (d.success) { closeModal(); loadBiz(); loadStats(); }
    else alert(d.error || 'Failed to save business');
  } catch { alert('Error saving business'); }
}

function toggleBizLegalCustom() {
  const sel = document.getElementById('biz-legal-type');
  const isOther = sel && sel.value === '__other__';
  const label = document.getElementById('biz-legal-custom-label');
  const input = document.getElementById('biz-legal-type-other');
  if (label) label.style.display = isOther ? 'block' : 'none';
  if (input) input.style.display = isOther ? 'block' : 'none';
}

function addBizPhoto() {
  const inp = document.getElementById('biz-photo-input');
  const url = inp && inp.value.trim();
  if (!url) return;
  _bizPhotos.push(url);
  inp.value = '';
  const list = document.getElementById('biz-photos-list');
  if (list) list.innerHTML = renderBizPhotos();
}

async function uploadBizPhotoFile(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const nameEl = document.getElementById('biz-photo-file-name');
  if (nameEl) nameEl.textContent = 'Uploading...';
  try {
    const fd = new FormData();
    fd.append('photo', file);
    const r = await secureFetch(API + 'businesses.php', { method: 'POST', body: fd, headers: {} });
    const d = await r.json();
    if (d.success && d.url) {
      _bizPhotos.push(d.url);
      const list = document.getElementById('biz-photos-list');
      if (list) list.innerHTML = renderBizPhotos();
      if (nameEl) nameEl.textContent = '';
    } else {
      if (nameEl) nameEl.textContent = 'Upload failed';
    }
  } catch {
    if (nameEl) nameEl.textContent = 'Upload error';
  }
  input.value = '';
}

function removeBizPhoto(index) {
  _bizPhotos.splice(index, 1);
  const list = document.getElementById('biz-photos-list');
  if (list) list.innerHTML = renderBizPhotos();
}

function renderBizPhotos() {
  if (!_bizPhotos.length) return '<span style="font-size:11px;color:var(--text-muted);">No photos added</span>';
  return _bizPhotos.map((url, i) =>
    '<div style="position:relative;display:inline-block;">'
    + '<img src="' + esc(url) + '" style="width:60px;height:60px;object-fit:cover;border-radius:4px;border:1px solid var(--border);" onerror="this.style.display=\'none\'" />'
    + '<span onclick="removeBizPhoto(' + i + ')" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;cursor:pointer;">&times;</span>'
    + '</div>'
  ).join('');
}

function previewBizMedia(inputId, previewId) {
  const inp = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  if (!inp || !preview) return;
  const url = inp.value.trim();
  preview.innerHTML = url ? '<img src="' + esc(url) + '" style="max-width:80px;max-height:80px;border-radius:6px;border:1px solid var(--border);" onerror="this.style.display=\'none\'" />' : '';
}

function getActiveCategories() {
  if (typeof CATEGORIES !== 'undefined') return CATEGORIES;
  try { return JSON.parse(localStorage.getItem('halal-categories') || '[]'); } catch { return []; }
}

async function loadBusinessUsers() {
  const tbody = document.getElementById('biz-users-table-body');
  const empty = document.getElementById('biz-users-empty');
  if (!tbody) return;
  try {
    const r = await fetch(API + 'users.php?action=list');
    const users = await r.json();
    const bizUsers = Array.isArray(users) ? users.filter(u => u.role === 'business' || u.role === 'business_user') : [];
    if (bizUsers.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';

    // Load user-businesses mapping
    let userBizMap = {};
    try {
      const ub = await fetch(API + 'admin-approve.php?action=all-user-businesses');
      const ubData = await ub.json();
      if (Array.isArray(ubData)) {
        ubData.forEach(entry => {
          if (!userBizMap[entry.user_id]) userBizMap[entry.user_id] = [];
          if (entry.business_name) userBizMap[entry.user_id].push(entry.business_name);
        });
      }
    } catch {}

    tbody.innerHTML = bizUsers.map(u => {
      const bizNames = userBizMap[u.id] && userBizMap[u.id].length > 0 ? userBizMap[u.id].join(', ') : '—';
      const created = u.created_at ? new Date(u.created_at).toLocaleDateString() : '—';
      const status = u.status || 'active';
      return `<tr>
        <td><strong>${esc(u.name || u.email || '—')}</strong></td>
        <td>${esc(u.email || '—')}</td>
        <td><span class="badge badge-blue">Business</span></td>
        <td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${esc(bizNames)}">${esc(bizNames)}</td>
        <td><span class="status-badge status-${status === 'active' ? 'approved' : 'rejected'}">${status}</span></td>
        <td style="color:var(--text-muted);font-size:11px;">${created}</td>
        <td class="actions-cell"><div class="action-btns">
          <button class="btn btn-sm btn-danger" onclick="deleteUser('${esc(u.id)}')">Delete</button>
        </div></td>
      </tr>`;
    }).join('');
  } catch { if (empty) empty.style.display = 'block'; }
}

async function loadPending() {
  const tbody = document.getElementById('pending-table-body');
  const empty = document.getElementById('pending-empty');
  if (!tbody) return;
  try {
    const r = await fetch(API + 'submissions.php');
    const data = await r.json();
    let pending = Array.isArray(data) ? data : [];

    // Status filter
    const statusFilter = document.getElementById('pending-status-filter')?.value || 'all';
    if (statusFilter !== 'all') pending = pending.filter(p => (p.status || 'pending') === statusFilter);

    // Search
    const search = (document.getElementById('pending-search')?.value || '').toLowerCase();
    if (search) pending = pending.filter(p =>
      (p.business_name || '').toLowerCase().includes(search) ||
      (p.submitted_by || p.user_name || p.email || '').toLowerCase().includes(search)
    );

    if (pending.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';

    tbody.innerHTML = pending.map(p => {
      const date = p.created_at ? new Date(p.created_at).toLocaleDateString() : '—';
      const status = p.status || 'pending';
      return `<tr>
        <td><strong>${esc(p.business_name || '—')}</strong></td>
        <td>${esc(p.submitted_by || p.user_name || p.email || '—')}</td>
        <td style="color:var(--text-muted);font-size:11px;">${date}</td>
        <td><span class="status-badge status-${status === 'pending' ? 'pending' : status === 'approved' ? 'approved' : 'rejected'}">${status}</span></td>
        <td class="actions-cell"><div class="action-btns">
          ${status === 'pending' ? `<button class="btn btn-sm btn-success" onclick="approvePending('${esc(p.id)}')">Approve</button>
          <button class="btn btn-sm btn-danger" onclick="rejectPending('${esc(p.id)}')">Reject</button>` : ''}
          <button class="btn btn-sm btn-danger" onclick="deletePending('${esc(p.id)}')">Delete</button>
        </div></td>
      </tr>`;
    }).join('');
  } catch { if (empty) empty.style.display = 'block'; }
}

async function approvePending(id) {
  try {
    const r = await secureFetch(API + 'submissions.php', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action: 'approve', id})
    });
    const d = await r.json();
    if (d.success) { loadPending(); loadStats(); }
    else alert(d.error || 'Failed to approve');
  } catch { alert('Error approving submission'); }
}

async function rejectPending(id) {
  try {
    const r = await secureFetch(API + 'submissions.php', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action: 'reject', id})
    });
    const d = await r.json();
    if (d.success) { loadPending(); }
    else alert(d.error || 'Failed to reject');
  } catch { alert('Error rejecting submission'); }
}

async function deletePending(id) {
  if (!confirm('Delete this submission?')) return;
  try {
    const r = await secureFetch(API + 'submissions.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action: 'delete', id})
    });
    const d = await r.json();
    if (d.success) loadPending();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting submission'); }
}

async function deleteUser(id) {
  if (!confirm('Delete this user? This cannot be undone.')) return;
  try {
    const r = await secureFetch(API + 'users.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action: 'delete', id})
    });
    const d = await r.json();
    if (d.success) { loadBusinessUsers(); loadStats(); }
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting user'); }
}

async function seedDemoUsers() {
  try {
    const r = await fetch(API + 'users.php?action=seed-demo');
    const d = await r.json();
    if (d.success) { alert('Demo users created!'); loadBusinessUsers(); loadStats(); }
    else alert(d.error || 'Failed to seed');
  } catch { alert('Error seeding demo users'); }
}