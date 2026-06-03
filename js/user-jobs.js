'use strict';

// === Job Postings ===
let _cachedBizName = '';

async function autoFillBusiness() {
  const nameInput = $('job-business');
  if (!nameInput || nameInput.value) return;
  try {
    const r = await fetch(API + 'user-businesses.php');
    const biz = await r.json();
    if (Array.isArray(biz) && biz.length > 0) {
      const approved = biz.find(b => b.approval_status === 'approved') || biz[0];
      if (approved && approved.name) {
        nameInput.value = approved.name;
        _cachedBizName = approved.name;
      }
    }
  } catch {}
}

async function loadMyJobs() {
  const tbody = $('job-table-body');
  const empty = $('job-empty');
  try {
    populateUserJobCategorySelect();
    populateUserJobStateSelect();
    const filter = $('job-list-status-filter').value;
    const r = await fetch(API + 'jobs.php');
    let all = await r.json();
    if (!Array.isArray(all)) all = [];
    const email = currentUser?.email;
    let jobs = email ? all.filter(j => j.submittedBy === email || j.businessOwnerEmail === email) : [];
    if (filter !== 'all') jobs = jobs.filter(j => j.status === filter);
    if (!jobs.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      autoFillBusiness();
      return;
    }
    empty.style.display = 'none';
    tbody.innerHTML = jobs.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(j => {
      const labels = {pending:'Pending', active:'Active', inactive:'Inactive'};
      const cls = {pending:'badge-yellow', active:'badge-green', inactive:'badge-red'};
      return '<tr><td><span style="font-weight:600;">' + esc(j.title) + '</span></td>'
        + '<td>' + esc(j.employmentType || '-') + '</td>'
        + '<td>' + esc(j.location || '-') + '</td>'
        + '<td><span class="badge ' + (cls[j.status] || 'badge-gray') + '">' + (labels[j.status] || j.status) + '</span></td>'
        + '<td>' + formatDate(j.createdAt) + '</td>'
        + '<td><div class="action-btns">'
        + '<button class="btn btn-sm btn-outline" onclick="editJob(\'' + j.id + '\')">Edit</button>'
        + '<button class="btn btn-sm btn-danger" onclick="deleteJob(\'' + j.id + '\')">Delete</button>'
        + '</div></td></tr>';
    }).join('');
    autoFillBusiness();
  } catch {
    tbody.innerHTML = '';
    empty.style.display = 'block';
  }
}

function resetJobForm() {
  $('job-form-id').value = '';
  $('job-form').reset();
  $('job-form-success').style.display = 'none';
  $('job-form-error').style.display = 'none';
  $('job-cancel-btn').style.display = 'none';
}

async function handleJobSubmit(e) {
  e.preventDefault();
  const errEl = $('job-form-error');
  const successEl = $('job-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const isEdit = !!$('job-form-id').value;

  var stateSelect = document.getElementById('job-state');
  var jobState = stateSelect ? stateSelect.value : '';
  if (jobState === '__other__') jobState = '';

  const data = {
    id: isEdit ? $('job-form-id').value : undefined,
    businessName: $('job-business').value.trim(),
    title: $('job-title').value.trim(),
    employmentType: $('job-type').value,
    description: $('job-description').value.trim(),
    location: $('job-location').value.trim(),
    category: $('job-category').value.trim(),
    subcategory: document.getElementById('job-subcategory') ? (document.getElementById('job-subcategory').value || null) : '',
    state: jobState,
    submittedBy: currentUser?.email,
    businessOwnerEmail: currentUser?.email
  };

  if (!data.title) { errEl.textContent = 'Job title is required.'; errEl.style.display = 'block'; return; }
  if (!data.businessName) { errEl.textContent = 'Business name is required.'; errEl.style.display = 'block'; return; }
  if (!data.employmentType) { errEl.textContent = 'Employment type is required.'; errEl.style.display = 'block'; return; }
  if (!data.description) { errEl.textContent = 'Description is required.'; errEl.style.display = 'block'; return; }

  const method = isEdit ? 'PUT' : 'POST';

  try {
    const r = await secureFetch(API + 'jobs.php', {
      method, headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const d = await r.json();
    if (d.success) {
      successEl.textContent = isEdit ? 'Job posting updated!' : 'Job submitted for review!';
      successEl.style.display = 'block';
      if (!isEdit) resetJobForm();
      loadMyJobs();
    } else {
      errEl.textContent = d.error || 'Save failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function editJob(id) {
  try {
    const r = await fetch(API + 'jobs.php');
    let all = await r.json();
    if (!Array.isArray(all)) all = [];
    const j = all.find(x => x.id === id);
    if (!j) { alert('Job not found'); return; }

    $('job-form-id').value = j.id;
    $('job-business').value = j.businessName || '';
    $('job-title').value = j.title || '';
    $('job-type').value = j.employmentType || '';
    $('job-description').value = j.description || '';
    $('job-category').value = j.category || '';
    $('job-form-success').style.display = 'none';
    $('job-form-error').style.display = 'none';
    $('job-cancel-btn').style.display = 'inline-block';

    // Restore subcategory, state, location
    if (document.getElementById('job-subcategory')) {
      document.getElementById('job-subcategory').value = j.subcategory || '';
    }
    var stateSel = document.getElementById('job-state');
    if (stateSel && j.state) stateSel.value = j.state;
    $('job-location').value = j.location || j.city || '';

    switchTab('my-jobs');
    $('my-jobs-tab').querySelector('.form-section').scrollIntoView({behavior:'smooth'});
  } catch { alert('Error loading job'); }
}

async function deleteJob(id) {
  if (!confirm('Delete this job posting? This action cannot be undone.')) return;
  try {
    const r = await secureFetch(API + 'jobs.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyJobs();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting job'); }
}

function userJobUpdateSubcategories() {
  var catSelect = document.getElementById('job-category');
  var subSelect = document.getElementById('job-subcategory');
  if (!catSelect || !subSelect) return;
  var catId = catSelect.value;
  if (!catId) {
    subSelect.innerHTML = '<option value="">-- Select category first --</option>';
    subSelect.disabled = true;
    return;
  }
  var cats = window._cachedCategories || [];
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

function populateUserJobCategorySelect() {
  var sel = document.getElementById('job-category');
  if (!sel) return;
  var cats = window._cachedCategories || (typeof getActiveCategories === 'function' ? getActiveCategories() : []);
  if (!cats.length) cats = typeof CATEGORIES !== 'undefined' ? CATEGORIES : [];
  sel.innerHTML = '<option value="">' + (LANG === 'de' ? 'Kategorie auswählen...' : 'Select a category...') + '</option>';
  cats.forEach(function(c) {
    var opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.label || c.id;
    sel.appendChild(opt);
  });
}

function populateUserJobStateSelect() {
  var sel = document.getElementById('job-state');
  if (!sel) return;
  var states = window.GERMAN_STATES || [];
  sel.innerHTML = '<option value="">-- Select --</option>'
    + '<option value="__other__">Other (not listed)</option>'
    + states.map(function(s) { return '<option value="' + esc(s.name) + '">' + esc(s.name) + '</option>'; }).join('');
}
