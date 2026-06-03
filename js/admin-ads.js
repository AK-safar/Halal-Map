'use strict';

async function loadAdsList() {
  try {
    const r = await fetch(API + 'ads.php');
    allAds = await r.json();
  } catch { allAds = []; }
  renderAdsTable();
}

function renderAdsTable() {
  const tbody = document.getElementById('ads-table-body');
  const empty = document.getElementById('ads-empty');
  if (!tbody) return;
  if (allAds.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
  if (empty) empty.style.display = 'none';

  // Category filter
  const catFilter = document.getElementById('ads-cat-filter')?.value || 'all';
  let filtered = allAds;
  if (catFilter !== 'all') filtered = filtered.filter(a => {
    const cats = a.targetCategories || (a.category ? [a.category] : []);
    return cats.includes(catFilter);
  });

  tbody.innerHTML = filtered.sort((a, b) => (a.priority || 3) - (b.priority || 3)).map(a => {
    const cities = Array.isArray(a.targetCities) ? a.targetCities.join(', ') : (a.city || '—');
    const cats = Array.isArray(a.targetCategories) ? a.targetCategories.map(c => getCatLabel(c)).join(', ') : (getCatLabel(a.category) || '—');
    const prio = a.priority || 3;
    const prioLabel = prio === 1 ? 'High' : prio === 2 ? 'Med' : 'Low';
    const dateStr = (a.startDate || '') + ' — ' + (a.endDate || '');
    const stat = a.status === 'active' ? 'active' : 'inactive';
    return '<tr>'
      + '<td><strong>' + esc(a.title || a.businessName || 'Untitled') + '</strong></td>'
      + '<td>' + esc(a.businessName || '—') + '</td>'
      + '<td style="font-size:11px;">' + esc(cities) + '</td>'
      + '<td style="font-size:11px;">' + esc(cats) + '</td>'
      + '<td><span style="font-weight:600;color:' + (prio === 1 ? 'var(--red)' : prio === 2 ? 'var(--amber)' : 'var(--text-muted)') + ';">' + prioLabel + '</span></td>'
      + '<td style="font-size:11px;">' + dateStr + '</td>'
      + '<td><span class="status-badge ' + (stat === 'active' ? 'status-approved' : 'status-rejected') + '">' + (stat === 'active' ? 'Active' : 'Inactive') + '</span></td>'
      + '<td class="actions-cell"><div class="action-btns">'
      + '<button class="btn btn-sm" onclick="openAdModal(\'' + a.id + '\')">Edit</button>'
      + '<button class="btn btn-sm btn-danger" onclick="deleteAd(\'' + a.id + '\')">Delete</button>'
      + '</div></td></tr>';
  }).join('');
}

function openAdModal(id) {
  const ad = id ? allAds.find(a => a.id === id) : null;
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const isEdit = !!ad;

  const catOpts = getActiveCategories().map(c =>
    '<option value="' + c.id + '"' + (isEdit && ad.targetCategories?.includes(c.id) ? ' selected' : '') + '>' + c.label + '</option>'
  ).join('');

  const subcatOpts = isEdit && ad.targetCategories && ad.targetCategories.length > 0
    ? getSubcatOptions(ad.targetCategories[0], ad.targetSubcategories)
    : '';

  const cityOpts = getActiveCities().map(c =>
    '<option value="' + c + '"' + (isEdit && ad.targetCities?.includes(c) ? ' selected' : '') + '>' + c + '</option>'
  ).join('');

  const stateOpts = GERMAN_STATES ? GERMAN_STATES.map(s =>
    '<option value="' + s.name + '"' + (isEdit && ad.state === s.name ? ' selected' : '') + '>' + s.name + '</option>'
  ).join('') : '';

  // Build business selector from allBiz
  const bizOpts = (Array.isArray(allBiz) ? allBiz : []).map(b =>
    '<option value="' + b.id + '"' + (isEdit && ad.business_id === b.id ? ' selected' : '') + '>' + esc(b.name) + (b.city ? ' (' + esc(b.city) + ')' : '') + '</option>'
  ).join('');

  content.innerHTML = `
    <h2>${isEdit ? 'Edit Ad Campaign' : 'New Ad Campaign'}</h2>
    <label>Campaign Title</label>
    <input id="ad-title" value="${isEdit ? esc(ad.title) : ''}" />
    <label>Linked Business <span style="color:var(--red);font-size:11px;">* Required</span></label>
    <select id="ad-business-id" required>
      <option value="">— Select a Business —</option>
      ${bizOpts}
    </select>
    <label>Business Name (display)</label>
    <input id="ad-business-name" value="${isEdit ? esc(ad.businessName) : ''}" />
    <label>Short Description</label>
    <input id="ad-short-desc" value="${isEdit ? esc(ad.shortDescription) : ''}" />
    <label>Full Description</label>
    <textarea id="ad-desc">${isEdit ? esc(ad.description) : ''}</textarea>
    <label>Call-to-Action Text</label>
    <input id="ad-cta-text" value="${isEdit ? esc(ad.ctaText) : ''}" />
    <label>Call-to-Action Link</label>
    <input id="ad-cta-link" value="${isEdit ? esc(ad.ctaLink) : ''}" />
    <label>Website</label>
    <input id="ad-website" value="${isEdit ? esc(ad.website) : ''}" />
    <label>Phone Number</label>
    <input id="ad-phone" type="tel" value="${isEdit ? esc(ad.phone) : ''}" placeholder="+49 511 1234567" />
    <label>Banner Image</label>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="ad-banner-file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="document.getElementById('ad-banner-name').textContent = this.files[0]?.name || ''" />
      ${isEdit && ad.bannerImageUrl ? '<img src="' + esc(ad.bannerImageUrl) + '" style="max-height:40px;border-radius:4px;" />' : ''}
      <span id="ad-banner-name" style="font-size:10px;color:var(--text-muted);"></span>
    </div>
    <label>Company Logo</label>
    <div style="display:flex;gap:8px;align-items:center;">
      <input type="file" id="ad-logo-file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="document.getElementById('ad-logo-name').textContent = this.files[0]?.name || ''" />
      ${isEdit && ad.companyLogoUrl ? '<img src="' + esc(ad.companyLogoUrl) + '" style="max-height:40px;border-radius:4px;" />' : ''}
      <span id="ad-logo-name" style="font-size:10px;color:var(--text-muted);"></span>
    </div>

    <label>Target Cities</label>
    <select id="ad-cities" multiple style="min-height:80px;">${cityOpts}</select>
    <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">Hold Ctrl/Cmd to select multiple. Leave empty for nationwide.</div>

    <label>Target Categories</label>
    <select id="ad-categories" multiple style="min-height:80px;" onchange="updateAdSubcats()">${catOpts}</select>

    <label>Target Subcategories</label>
    <select id="ad-subcats" multiple style="min-height:60px;">${subcatOpts}</select>

    <label>State (for filtering)</label>
    <select id="ad-state"><option value="">—</option>${stateOpts}</select>
    <label>City (for filtering)</label>
    <input id="ad-city" value="${isEdit ? esc(ad.city) : ''}" />

    <div style="display:flex;gap:16px;">
      <div style="flex:1;">
        <label>Start Date</label>
        <input id="ad-start" type="date" value="${isEdit ? (ad.startDate || '') : ''}" />
      </div>
      <div style="flex:1;">
        <label>End Date</label>
        <input id="ad-end" type="date" value="${isEdit ? (ad.expirationDate || ad.endDate || '') : ''}" />
      </div>
    </div>

    <label>Priority</label>
    <select id="ad-priority">
      <option value="1" ${isEdit && ad.priority === 1 ? 'selected' : ''}>1 - Highest</option>
      <option value="2" ${isEdit && ad.priority === 2 ? 'selected' : ''}>2 - Medium</option>
      <option value="3" ${isEdit && (!ad.priority || ad.priority === 3) ? 'selected' : ''}>3 - Normal</option>
    </select>

    <label>Status</label>
    <select id="ad-status">
      <option value="active" ${isEdit && ad.status === 'active' ? 'selected' : ''}>Active</option>
      <option value="inactive" ${isEdit && ad.status === 'inactive' ? 'selected' : ''}>Inactive</option>
    </select>

    <label>Category (display)</label>
    <select id="ad-display-cat">
      <option value="">—</option>
      ${getActiveCategories().map(c => '<option value="' + c.id + '" ' + (isEdit && ad.category === c.id ? 'selected' : '') + '>' + c.label + '</option>').join('')}
    </select>
    <label>Subcategory (display)</label>
    <input id="ad-display-sub" value="${isEdit ? esc(ad.subcategory) : ''}" />

    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveAd('${isEdit ? ad.id : ''}')">${isEdit ? 'Update' : 'Create'}</button>
    </div>
  `;
  overlay.classList.add('open');
}

function getSubcatOptions(catId, selected) {
  const cat = getActiveCategories().find(c => c.id === catId);
  if (!cat || !cat.subcategories) return '';
  return cat.subcategories.map(s =>
    '<option value="' + s + '"' + (selected?.includes(s) ? ' selected' : '') + '>' + s + '</option>'
  ).join('');
}

function getActiveCities() {
  const cities = [];
  GERMAN_STATES.forEach(s => s.cities.forEach(c => { if (!cities.includes(c)) cities.push(c); }));
  return cities.sort();
}

function updateAdSubcats() {
  const catSelect = document.getElementById('ad-categories');
  const subSelect = document.getElementById('ad-subcats');
  if (!catSelect || !subSelect) return;
  const selected = Array.from(catSelect.selectedOptions).map(o => o.value);
  if (selected.length === 0) { subSelect.innerHTML = ''; return; }
  const cat = getActiveCategories().find(c => c.id === selected[0]);
  if (!cat || !cat.subcategories) { subSelect.innerHTML = ''; return; }
  subSelect.innerHTML = cat.subcategories.map(s =>
    '<option value="' + s + '">' + s + '</option>'
  ).join('');
}

async function saveAd(id) {
  const isEdit = !!id;
  const catSelect = document.getElementById('ad-categories');
  const subSelect = document.getElementById('ad-subcats');
  const citySelect = document.getElementById('ad-cities');

  const businessId = document.getElementById('ad-business-id')?.value || '';
  if (!businessId) {
    alert('Please select a linked business.');
    return;
  }

  const data = {
    business_id: businessId,
    title: document.getElementById('ad-title').value.trim(),
    businessName: document.getElementById('ad-business-name').value.trim(),
    shortDescription: document.getElementById('ad-short-desc').value.trim(),
    description: document.getElementById('ad-desc').value.trim(),
    ctaText: document.getElementById('ad-cta-text').value.trim(),
    ctaLink: document.getElementById('ad-cta-link').value.trim(),
    website: document.getElementById('ad-website').value.trim(),
    phone: document.getElementById('ad-phone').value.trim(),
    targetCities: citySelect ? Array.from(citySelect.selectedOptions).map(o => o.value) : [],
    targetCategories: catSelect ? Array.from(catSelect.selectedOptions).map(o => o.value) : [],
    targetSubcategories: subSelect ? Array.from(subSelect.selectedOptions).map(o => o.value) : [],
    startDate: document.getElementById('ad-start').value,
    endDate: document.getElementById('ad-end').value || '',
    expirationDate: document.getElementById('ad-end').value || '',
    priority: parseInt(document.getElementById('ad-priority').value) || 3,
    status: document.getElementById('ad-status').value,
    category: document.getElementById('ad-display-cat').value,
    subcategory: document.getElementById('ad-display-sub').value.trim(),
    city: document.getElementById('ad-city').value.trim(),
    state: document.getElementById('ad-state').value
  };

  if (isEdit) data.id = id;

  // If this came from an ad request, tag it so we can mark the request as converted
  if (id && id.startsWith('_temp_')) {
    data._adreq_id = id.replace('_temp_', '');
  }

  if (!data.title && !data.businessName) {
    alert('Please enter at least a title or business name.');
    return;
  }

  const bannerFile = document.getElementById('ad-banner-file')?.files?.[0];
  const logoFile = document.getElementById('ad-logo-file')?.files?.[0];
  const hasFiles = bannerFile || logoFile;

  try {
    let r;
    if (hasFiles) {
      const fd = new FormData();
      if (bannerFile) fd.append('bannerImage', bannerFile);
      if (logoFile) fd.append('companyLogo', logoFile);
      fd.append('data', JSON.stringify(data));
      r = await secureFetch(API + 'ads.php', { method: 'POST', body: fd });
    } else {
      r = await secureFetch(API + 'ads.php', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data)
      });
    }
    const d = await r.json();
    if (d.success) {
      closeModal();
      loadAdsList();
      // If this campaign was created from an ad request, mark the request as converted
      if (data._adreq_id) {
        secureFetch(API + 'ad-requests.php', {
          method: 'PUT', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({id: data._adreq_id, status: 'converted'})
        }).then(function(r){ return r.json(); }).then(function(res){
          if (res.success) loadAdRequests();
        }).catch(function(){});
      }
    } else {
      alert(d.error || 'Save failed');
    }
  } catch (e) { alert('Error saving ad campaign'); }
}

async function deleteAd(id) {
  if (!confirm('Delete this ad campaign?')) return;
  try {
    const r = await secureFetch(API + 'ads.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadAdsList();
  } catch {}
}

// === User Businesses Management ===
async function loadUserBiz() {
  const tbody = document.getElementById('ubiz-table-body');
  const empty = document.getElementById('ubiz-empty');
  const filter = document.getElementById('ubiz-filter')?.value || 'pending';
  try {
    const r = await fetch(API + 'admin-approve.php?action=all-user-businesses');
    let biz = await r.json();
    if (!Array.isArray(biz)) biz = [];
    if (filter !== 'all') biz = biz.filter(b => (b.approval_status || '') === filter);
    if (biz.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';

    const users = await (await fetch(API + 'users.php?action=list')).catch(() => []);
    const userMap = {};
    if (Array.isArray(users)) users.forEach(u => userMap[u.id] = u);

    tbody.innerHTML = biz.sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).map(b => {
      const owner = userMap[b.user_id] || {};
      const statusLabel = {pending:'Pending', approved:'Approved', rejected:'Rejected'}[b.approval_status] || b.approval_status;
      const badgeClass = {pending:'badge-yellow', approved:'badge-green', rejected:'badge-red'}[b.approval_status] || 'badge-gray';
      return '<tr><td>' + esc(b.name) + '</td>'
        + '<td>' + esc(owner.name || b.user_id || '?') + '</td>'
        + '<td>' + esc(b.category || '-') + '</td>'
        + '<td>' + esc(b.city || '-') + '</td>'
        + '<td>' + formatDate(b.created_at) + '</td>'
        + '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>'
        + '<td><div class="action-btns">'
        + (b.approval_status === 'pending'
          ? '<button class="btn btn-sm btn-success" onclick="approveUserBiz(\'' + b.id + '\',\'approved\')">Approve</button>'
          + '<button class="btn btn-sm btn-danger" onclick="approveUserBiz(\'' + b.id + '\',\'rejected\')">Reject</button>'
          : '<button class="btn btn-sm btn-outline" onclick="viewUserBiz(\'' + b.id + '\')">View</button>')
        + '</div></td></tr>';
    }).join('');
  } catch { if (tbody) tbody.innerHTML = ''; }
}

async function approveUserBiz(id, status) {
  const notes = status === 'rejected' ? prompt('Reason for rejection (optional):') : '';
  try {
    const r = await fetch(API + 'admin-approve.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, status, admin_notes: notes || ''})
    });
    const d = await r.json();
    if (d.success) loadUserBiz();
    else alert(d.error || 'Action failed');
  } catch { alert('Error'); }
}

function viewUserBiz(id) {
  // Show a simple detail modal
  // For now just reload
  loadUserBiz();
}

// === Ad Requests Management ===
async function loadAdRequests() {
  const tbody = document.getElementById('adreq-table-body');
  const empty = document.getElementById('adreq-empty');
  const filter = document.getElementById('adreq-filter')?.value || 'all';
  try {
    const r = await fetch(API + 'ad-requests.php');
    let reqs = await r.json();
    if (!Array.isArray(reqs)) reqs = [];
    if (filter !== 'all') reqs = reqs.filter(r => r.status === filter);
    if (reqs.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = reqs.sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).map(r => {
      const delReq = r.deletion_requested;
      const statusLabel = {pending:'Pending', approved:'Approved', rejected:'Rejected', active:'Active', expired:'Expired', converted:'Converted'}[r.status] || r.status;
      const badgeClass = {pending:'badge-yellow', approved:'badge-blue', rejected:'badge-red', active:'badge-green', expired:'badge-gray', converted:'badge-purple'}[r.status] || 'badge-gray';
      return '<tr>'
        + '<td>' + esc(r.title || '-') + (delReq ? '<br><span style="color:var(--amber);font-size:10px;">⚠️ Deletion requested</span>' : '') + '</td>'
        + '<td>' + esc(r.business_name || '-') + '</td>'
        + '<td>' + esc(r.target_city || '-') + '</td>'
        + '<td>' + esc(r.target_category || '-') + '</td>'
        + '<td>' + formatDate(r.start_date) + ' → ' + formatDate(r.end_date) + '</td>'
        + '<td>' + esc(r.budget || '-') + '</td>'
        + '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>'
        + '<td class="actions-cell"><div class="action-btns">'
        + '<button class="btn btn-sm" onclick="convertRequestToCampaign(\'' + r.id + '\')">Edit</button>'
        + (r.status === 'pending'
          ? '<button class="btn btn-sm btn-success" onclick="updateAdReq(\'' + r.id + '\',\'approved\')">Approve</button>'
          + '<button class="btn btn-sm btn-danger" onclick="updateAdReq(\'' + r.id + '\',\'rejected\')">Reject</button>'
          : r.status === 'approved'
          ? '<button class="btn btn-sm btn-success" onclick="updateAdReq(\'' + r.id + '\',\'active\')">Activate</button>'
          : '')
        + (delReq
          ? '<button class="btn btn-sm btn-danger" onclick="approveAdDeletion(\'' + r.id + '\')">Approve Deletion</button>'
          : '')
        + (r.admin_notes ? '<span style="font-size:11px;color:var(--text-muted);" title="' + esc(r.admin_notes) + '">(i)</span>' : '')
        + '</div></td></tr>';
    }).join('');
  } catch { if (tbody) tbody.innerHTML = ''; }
}

async function updateAdReq(id, status) {
  if (!confirm('Set this request to "' + status + '"?')) return;
  try {
    const r = await secureFetch(API + 'ad-requests.php', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, status})
    });
    const d = await r.json();
    if (d.success) {
      loadAdRequests();
      if (status === 'approved' || status === 'active') loadAdsList();
      // Notification is created server-side in ad-requests.php
    } else alert(d.error || 'Update failed');
  } catch { alert('Error'); }
}

function convertRequestToCampaign(id) {
  fetch(API + 'ad-requests.php').then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function(reqs){
    if (!Array.isArray(reqs)) throw new Error('Response is not an array');
    var req = reqs.find(function(x){ return x.id === id; });
    if (!req) throw new Error('Request not found: ' + id);
    // If already converted, open the existing campaign directly
    if (req.status === 'converted' && Array.isArray(allAds)) {
      var existing = allAds.find(function(a){ return a._adreq_id === id; });
      if (existing) { openAdModal(existing.id); return; }
    }
    // Find linked business ID by matching name
    var bizId = '';
    if (allBiz && Array.isArray(allBiz)) {
      var match = allBiz.find(function(b){ return b.name === req.business_name || b.shop_name === req.business_name; });
      if (match) bizId = match.id;
    }
    // Build temp campaign object with request data mapped to campaign fields
    var cities = req.target_city ? [req.target_city] : [];
    var cats = req.target_category ? [req.target_category] : [];
    var tempId = '_temp_' + id;
    var draftAd = {
      id: tempId,
      business_id: bizId,
      title: req.title || '',
      businessName: req.business_name || '',
      shortDescription: (req.description || '').substring(0, 100),
      description: req.description || '',
      bannerImageUrl: req.banner_image || '',
      companyLogoUrl: '',
      ctaText: '',
      ctaLink: '',
      expirationDate: req.end_date || '',
      targetCities: cities,
      targetCategories: cats,
      targetSubcategories: [],
      startDate: req.start_date || '',
      endDate: req.end_date || '',
      priority: 3,
      isSponsored: true,
      status: 'inactive',
      category: req.target_category || '',
      subcategory: '',
      city: req.target_city || '',
      state: req.target_state || '',
      image: '',
      website: '',
      phone: '',
      color: '#06b6d4',
      created_at: req.created_at || new Date().toISOString(),
      _adreq_id: req.id
    };
    if (!allAds) allAds = [];
    allAds.push(draftAd);
    openAdModal(tempId);
  }).catch(function(e){
    alert('Error loading request: ' + e.message);
  });
}

async function approveAdDeletion(id) {
  if (!confirm('Approve deletion of this ad request? The ad campaign will also be removed.')) return;
  try {
    const r = await secureFetch(API + 'ad-requests.php', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, action: 'approve_deletion'})
    });
    const d = await r.json();
    if (d.success) { loadAdRequests(); loadAdsList(); }
    else alert(d.error || 'Action failed');
  } catch { alert('Error'); }
}
