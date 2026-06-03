'use strict';

async function loadAdminJobs() {
  const tbody = document.getElementById('jobs-table-body');
  const empty = document.getElementById('jobs-empty');
  const filter = document.getElementById('jobs-filter')?.value || 'all';
  try {
    const r = await fetch(API + 'jobs.php?_t=' + Date.now(), {cache: 'no-store'});
    let jobs = await r.json();
    if (!Array.isArray(jobs)) jobs = [];
    allJobsList = jobs;
  } catch (e) { console.warn('loadAdminJobs fetch error:', e); }
  renderAdminJobs(filter);
}

function renderAdminJobs(filter) {
  const tbody = document.getElementById('jobs-table-body');
  const empty = document.getElementById('jobs-empty');
  if (!tbody) return;
  filter = filter || document.getElementById('jobs-filter')?.value || 'all';
  let jobs = allJobsList;
  if (filter !== 'all') jobs = jobs.filter(j => j.status === filter);
  if (jobs.length === 0) {
    tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  // Category filter
  const catFilter = document.getElementById('jobs-cat-filter')?.value || 'all';
  if (catFilter !== 'all') jobs = jobs.filter(j => j.category === catFilter);

  tbody.innerHTML = jobs.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(j => {
    const statusClass = {active:'status-approved', inactive:'status-rejected', pending:'status-pending'}[j.status] || 'status-pending';
    const typeLabels = {'full-time':'FT','part-time':'PT','internship':'IN','minijob':'MJ','freelance':'FL','volunteer':'VL'};
    return '<tr><td><strong>' + esc(j.title) + '</strong></td>'
      + '<td>' + esc(j.businessName || '-') + '</td>'
      + '<td><span style="font-size:11px;">' + esc(typeLabels[j.employmentType] || j.employmentType) + '</span></td>'
      + '<td>' + esc(j.city || j.location || '') + (j.state ? ', ' + esc(j.state) : '') + '</td>'
      + '<td>' + formatDate(j.createdAt) + '</td>'
      + '<td><span class="status-badge ' + statusClass + '">' + j.status + '</span></td>'
      + '<td style="text-align:center;">' + (j.featured ? '⭐' : '—') + '</td>'
      + '<td class="actions-cell"><div class="action-btns">'
      + (j.status === 'pending'
        ? '<button class="btn btn-sm btn-success" onclick="adminJobAction(\'' + j.id + '\',\'active\')">Approve</button>'
        + '<button class="btn btn-sm btn-danger" onclick="adminJobAction(\'' + j.id + '\',\'inactive\')">Reject</button>'
        : '')
      + (j.status === 'active'
        ? '<button class="btn btn-sm ' + (j.featured ? 'btn-danger' : 'btn-success') + '" style="min-width:52px;text-align:center;justify-content:center;" onclick="adminJobToggleFeatured(\'' + j.id + '\')">' + (j.featured ? 'Unpin' : 'Pin') + '</button>'
        : '')
      + '<button class="btn btn-sm" onclick="adminEditJob(\'' + j.id + '\')">Edit</button>'
      + '<button class="btn btn-sm btn-danger" onclick="adminDeleteJob(\'' + j.id + '\')">Delete</button>'
      + '</div></td></tr>';
  }).join('');
}

async function adminJobAction(id, status) {
  try {
    const r = await secureFetch(API + 'jobs.php?_t=' + Date.now(), {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, status}), cache: 'no-store'
    });
    const d = await r.json();
    if (d.success) loadAdminJobs();
    else alert(d.error || 'Action failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function adminJobToggleFeatured(id) {
  const job = allJobsList.find(j => j.id === id);
  if (!job) return;
  try {
    const r = await secureFetch(API + 'jobs.php?_t=' + Date.now(), {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id, featured: !job.featured}), cache: 'no-store'
    });
    const d = await r.json();
    if (d.success) loadAdminJobs();
    else alert(d.error || 'Failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

function adminEditJob(id) {
  const job = allJobsList.find(j => j.id === id);
  if (!job) return;

  const cats = getActiveCategories();
  const bizOpts = Array.isArray(allBiz) && allBiz.length
    ? allBiz.map(b => '<option value="' + esc(b.id) + '" ' + (b.id === job.businessId ? 'selected' : '') + '>' + esc(b.name) + (b.city ? ' (' + esc(b.city) + ')' : '') + '</option>').join('')
    : '<option value="" disabled>No businesses loaded</option>';

  const catOpts = cats.map(c => '<option value="' + c.id + '" ' + ((c.id === job.category || c.label === job.category) ? 'selected' : '') + '>' + esc(c.label) + '</option>').join('');

  // Subcategory options
  var activeCat = cats.find(function(c) { return c.id === job.category; });
  var subcatOpts = '';
  if (activeCat && activeCat.subcategories && activeCat.subcategories.length) {
    subcatOpts = activeCat.subcategories.map(function(s) {
      var sel = job.subcategory === s ? ' selected' : '';
      return '<option value="' + esc(s) + '"' + sel + '>' + esc(s) + '</option>';
    }).join('');
  }

  // State options
  var stateOptions = (typeof GERMAN_STATES !== 'undefined' ? GERMAN_STATES : []).map(function(s) {
    var sel = job.state === s.name ? ' selected' : '';
    return '<option value="' + esc(s.name) + '"' + sel + '>' + esc(s.name) + '</option>';
  }).join('');
  var jobStateInList = job.state && (typeof GERMAN_STATES !== 'undefined') && GERMAN_STATES.some(function(s) { return s.name === job.state; });
  var showOtherState = job.state && !jobStateInList;

  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');

  content.innerHTML = '<h2>Edit Job Posting</h2>'
    + '<label>Business</label><select id="aj-business">' + bizOpts + '</select>'
    + '<label>Job Title</label><input id="aj-title" value="' + esc(job.title) + '" />'
    + '<label>Description</label><textarea id="aj-desc" rows="4">' + esc(job.description) + '</textarea>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>State</label>'
    + '<select id="aj-state"><option value="">-- Select --</option>'
    + '<option value="__other__"' + (showOtherState ? ' selected' : '') + '>Other (not listed)</option>'
    + stateOptions + '</select></div>'
    + '<div style="flex:1;"><label>Location</label>'
    + '<input id="aj-location" class="modal-input" placeholder="e.g. Hannover" value="' + esc(job.location || job.city || '') + '" />'
    + '</div>'
    + '</div>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>Category</label><select id="aj-category" onchange="updateAdminJobSubcategories()"><option value="">-- Select Category --</option>' + catOpts + '</select></div>'
    + '<div style="flex:1;"><label>Subcategory</label>'
    + '<select id="aj-subcategory"' + (job.category && subcatOpts ? '' : ' disabled') + '>'
    + '<option value="">' + (job.category ? '-- Select --' : '-- Select category first --') + '</option>'
    + (subcatOpts || '')
    + '</select></div>'
    + '</div>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>Employment Type</label><select id="aj-type">'
    + ['full-time','part-time','internship','minijob','freelance','volunteer'].map(t => '<option value="' + t + '"' + (job.employmentType === t ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>'
    + '<div style="flex:1;"><label>Status</label><select id="aj-status">'
    + '<option value="active"' + (job.status === 'active' ? ' selected' : '') + '>Active</option>'
    + '<option value="inactive"' + (job.status === 'inactive' ? ' selected' : '') + '>Inactive</option>'
    + '<option value="pending"' + (job.status === 'pending' ? ' selected' : '') + '>Pending</option>'
    + '</select></div>'
    + '</div>'
    + '<div class="modal-actions">'
    + '<button class="btn" onclick="closeModal()">Cancel</button>'
    + '<button class="btn btn-primary" onclick="adminSaveJob(\'' + id + '\')">Save</button>'
    + '</div>';
  overlay.classList.add('open');
}

async function adminSaveJob(id) {
  const bizId = document.getElementById('aj-business').value;
  const biz = allBiz.find(b => b.id === bizId);
  if (!bizId || !biz) { alert('Please select a business'); return; }

  var stateSelect = document.getElementById('aj-state');
  var state = stateSelect.value;
  if (state === '__other__') state = '';

  const data = {
    id,
    businessId: bizId,
    businessName: biz.name,
    title: document.getElementById('aj-title').value.trim(),
    description: document.getElementById('aj-desc').value.trim(),
    category: document.getElementById('aj-category').value,
    subcategory: document.getElementById('aj-subcategory').value || null,
    employmentType: document.getElementById('aj-type').value,
    location: document.getElementById('aj-location').value.trim(),
    state: state,
    status: document.getElementById('aj-status').value
  };
  if (!data.title) { alert('Job title is required'); return; }
  if (!data.category) { alert('Please select a category'); return; }

  try {
    const r = await secureFetch(API + 'jobs.php?_t=' + Date.now(), {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data), cache: 'no-store'
    });
    const d = await r.json();
    if (d.success) {
      const idx = allJobsList.findIndex(j => j.id === id);
      if (idx !== -1) Object.assign(allJobsList[idx], data);
      closeModal();
      renderAdminJobs();
      setTimeout(() => loadAdminJobs(), 200);
    } else {
      alert(d.error || 'Save failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function adminDeleteJob(id) {
  if (!confirm('Delete this job posting?')) return;
  try {
    const r = await secureFetch(API + 'jobs.php?_t=' + Date.now(), {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id}), cache: 'no-store'
    });
    const d = await r.json();
    if (d.success) {
      allJobsList = allJobsList.filter(j => j.id !== id);
      renderAdminJobs();
      setTimeout(() => loadAdminJobs(), 200);
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

// === HELPERS ===
function adminCreateJob() {
  const cats = getActiveCategories();
  const bizOpts = Array.isArray(allBiz) && allBiz.length
    ? allBiz.map(b => '<option value="' + esc(b.id) + '">' + esc(b.name) + (b.city ? ' (' + esc(b.city) + ')' : '') + '</option>').join('')
    : '<option value="" disabled>No businesses loaded</option>';

  const catOpts = cats.map(c => '<option value="' + c.id + '">' + esc(c.label) + '</option>').join('');

  var stateOptions = (typeof GERMAN_STATES !== 'undefined' ? GERMAN_STATES : []).map(function(s) {
    return '<option value="' + esc(s.name) + '">' + esc(s.name) + '</option>';
  }).join('');

  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = '<h2>Create New Job</h2>'
    + '<label>Business</label><select id="aj-business"><option value="">-- Select Business --</option>' + bizOpts + '</select>'
    + '<label>Job Title</label><input id="aj-title" placeholder="e.g. Chef / Küchenhilfe" />'
    + '<label>Description</label><textarea id="aj-desc" rows="4" placeholder="Job description..."></textarea>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>State</label>'
    + '<select id="aj-state"><option value="">-- Select --</option>'
    + '<option value="__other__">Other (not listed)</option>'
    + stateOptions + '</select></div>'
    + '<div style="flex:1;"><label>Location</label>'
    + '<input id="aj-location" class="modal-input" placeholder="e.g. Hannover" />'
    + '</div>'
    + '</div>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>Category</label><select id="aj-category" onchange="updateAdminJobSubcategories()"><option value="">-- Select Category --</option>' + catOpts + '</select></div>'
    + '<div style="flex:1;"><label>Subcategory</label>'
    + '<select id="aj-subcategory" disabled><option value="">-- Select category first --</option></select></div>'
    + '</div>'
    + '<div class="form-row" style="display:flex;gap:8px;">'
    + '<div style="flex:1;"><label>Employment Type</label><select id="aj-type">'
    + ['full-time','part-time','internship','minijob','freelance','volunteer'].map(t => '<option value="' + t + '"' + (t === 'full-time' ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>'
    + '<div style="flex:1;"><label>Status</label><select id="aj-status">'
    + '<option value="active" selected>Active</option>'
    + '<option value="inactive">Inactive</option>'
    + '<option value="pending">Pending</option>'
    + '</select></div>'
    + '</div>'
    + '<div class="modal-actions">'
    + '<button class="btn" onclick="closeModal()">Cancel</button>'
    + '<button class="btn btn-primary" onclick="adminCreateJobSave()">Create</button>'
    + '</div>';
  overlay.classList.add('open');
}

async function adminCreateJobSave() {
  const bizId = document.getElementById('aj-business').value;
  const biz = allBiz.find(b => b.id === bizId);
  if (!bizId || !biz) { alert('Please select a business'); return; }

  var stateSelect = document.getElementById('aj-state');
  var state = stateSelect.value;
  if (state === '__other__') state = '';

  const data = {
    businessId: bizId,
    businessName: biz.name,
    title: document.getElementById('aj-title').value.trim(),
    description: document.getElementById('aj-desc').value.trim(),
    category: document.getElementById('aj-category').value,
    subcategory: document.getElementById('aj-subcategory').value || null,
    employmentType: document.getElementById('aj-type').value,
    location: document.getElementById('aj-location').value.trim(),
    state: state,
    status: document.getElementById('aj-status').value
  };
  if (!data.title) { alert('Job title is required'); return; }
  if (!data.category) { alert('Please select a category'); return; }

  try {
    const r = await secureFetch(API + 'jobs.php?_t=' + Date.now(), {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data), cache: 'no-store'
    });
    const d = await r.json();
    if (d.success) {
      closeModal();
      if (d.job) {
        const idx = allJobsList.findIndex(j => j.id === d.job.id);
        if (idx === -1) allJobsList.push(d.job);
      }
      renderAdminJobs();
      setTimeout(() => loadAdminJobs(), 200);
    } else {
      alert(d.error || 'Create failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

function updateAdminJobSubcategories() {
  var catSelect = document.getElementById('aj-category');
  var subSelect = document.getElementById('aj-subcategory');
  if (!catSelect || !subSelect) return;
  var catId = catSelect.value;
  if (!catId) {
    subSelect.innerHTML = '<option value="">-- Select category first --</option>';
    subSelect.disabled = true;
    return;
  }
  var cats = getActiveCategories();
  var cat = cats.find(function(c) { return c.id === catId; });
  var subs = cat ? cat.subcategories || [] : [];
  if (!subs.length) {
    subSelect.innerHTML = '<option value="">No subcategories</option>';
    subSelect.disabled = true;
    return;
  }
  subSelect.disabled = false;
  subSelect.innerHTML = '<option value="">-- Select --</option>'
    + subs.map(function(s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('');
}
