'use strict';
var editingBizData = null;

// === My Business (single profile) ===
async function loadMyBusinesses() {
  await loadCategoriesOnce();
  $('biz-form-success').style.display = 'none';
  $('biz-form-error').style.display = 'none';
  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    if (Array.isArray(businesses) && businesses.length > 0) {
      fillBusinessForm(businesses[0]);
    } else {
      resetBusinessForm();
    }
  } catch {
    resetBusinessForm();
  }
}

function fillBusinessForm(b) {
  editingBizData = b;
  $('biz-form-id').value = b.id;
  $('biz-form-title').textContent = 'My Business Profile';
  $('biz-submit-btn').textContent = 'Update Business';
  populateBizCategories();
  populateBizStates();
  $('biz-name').value = b.name || '';
  $('biz-category').value = b.category || '';
  populateBizSubcategories(b.subcategory || '');
  $('biz-shop-name').value = b.shop_name || '';
  $('biz-street').value = b.street || '';
  $('biz-house-number').value = b.house_number || '';
  $('biz-postal-code').value = b.postal_code || '';
  $('biz-city').value = b.city || '';
  $('biz-state').value = b.state || '';
  $('biz-desc').value = b.description || '';
  $('biz-website').value = b.website || '';
  $('biz-video').value = b.video_url || '';
  $('biz-halal').value = b.halal_reason || '';
  const legalType = b.business_legal_type || '';
  const legalCustom = b.business_legal_type_custom || '';
  if (legalType && !['Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG (haftungsbeschränkt)','GmbH','GmbH & Co. KG','AG','Verein (e.V.)','Stiftung','NGO / Nonprofit','Mosque / Islamic Center','LLC','Ltd.','Inc.'].includes(legalType)) {
    $('biz-legal-type').value = '__other__';
    $('biz-legal-type-other').value = legalType;
  } else {
    $('biz-legal-type').value = legalType;
    $('biz-legal-type-other').value = legalCustom || '';
  }
  toggleLegalTypeCustom();
  renderUserLicense(b);
  renderUserPhotos(b);
  $('user-photo-section').style.display = 'block';
  renderUserThumbnail(b);
  $('user-thumb-section').style.display = 'block';
  renderUserLogo(b);
  $('user-logo-section').style.display = 'block';
  updateProfileStatus();
}

function viewOnMap(id) {
  window.open('map.html?business=' + id, '_blank');
}

async function deleteBusiness(id) {
  if (!confirm('Delete this business? This action cannot be undone.')) return;
  try {
    const r = await secureFetch(API + 'user-businesses.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyBusinesses();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting business'); }
}

// === Add/Edit Business ===
function resetBusinessForm() {
  $('biz-form-id').value = '';
  $('biz-form-title').textContent = 'Add New Business';
  $('biz-submit-btn').textContent = 'Submit for Review';
  editingBizData = null;
  document.querySelectorAll('#add-biz-form input, #add-biz-form textarea, #add-biz-form select').forEach(el => {
    if (el.type !== 'button' && el.type !== 'submit') el.value = '';
  });
  $('biz-form-success').style.display = 'none';
  $('biz-form-error').style.display = 'none';
  const ps = $('user-photo-section');
  if (ps) ps.style.display = 'none';
  const ts = $('user-thumb-section');
  if (ts) ts.style.display = 'none';
  const ls = $('user-logo-section');
  if (ls) ls.style.display = 'none';
  populateBizCategories();
  populateBizSubcategories();
  updateProfileStatus();
}

function toggleLegalTypeCustom() {
  const sel = $('biz-legal-type');
  const wrap = $('biz-legal-type-other-wrap');
  if (wrap) wrap.style.display = sel && sel.value === '__other__' ? 'block' : 'none';
}

async function loadCategoriesOnce() {
  if (window._cachedCategories) return;
  try {
    const r = await fetch(API + 'categories.php');
    let cats = await r.json();
    if (Array.isArray(cats) && cats.length > 0) {
      cats.forEach(c => { if (c.name && !c.label) c.label = c.name; });
      window._cachedCategories = cats;
    }
  } catch {}
}

function populateBizCategories() {
  const catSelect = $('biz-category');
  if (!catSelect) return;
  const cats = window._cachedCategories || [];
  catSelect.innerHTML = '<option value="">Select category</option>'
    + cats.map(c => '<option value="' + c.id + '">' + esc(c.label) + '</option>').join('');
  populateBizSubcategories();
}

function populateBizSubcategories(selected) {
  const subSelect = $('biz-subcategory');
  if (!subSelect) return;
  const catSelect = $('biz-category');
  const cat = (window._cachedCategories || []).find(c => c.id === (catSelect?.value || ''));
  subSelect.innerHTML = '<option value="">—</option>';
  if (cat && Array.isArray(cat.subcategories)) {
    cat.subcategories.forEach(s => {
      subSelect.innerHTML += '<option value="' + esc(s) + '"' + (selected === s ? ' selected' : '') + '>' + esc(s) + '</option>';
    });
  }
}

document.addEventListener('change', function(e) {
  if (e.target && e.target.id === 'biz-category') {
    populateBizSubcategories();
    updateProfileStatus();
  }
  if (e.target && e.target.id === 'biz-state') {
    updateProfileStatus();
  }
});

document.addEventListener('input', function(e) {
  if (e.target && ['biz-name','biz-street','biz-house-number','biz-postal-code','biz-city'].includes(e.target.id)) {
    updateProfileStatus();
  }
});

function getRequiredFields() {
  return {
    name: $('biz-name')?.value.trim(),
    category: $('biz-category')?.value,
    street: $('biz-street')?.value.trim(),
    house_number: $('biz-house-number')?.value.trim(),
    postal_code: $('biz-postal-code')?.value.trim(),
    city: $('biz-city')?.value.trim(),
    state: $('biz-state')?.value
  };
}

function isProfileComplete() {
  const f = getRequiredFields();
  return !!(f.name && f.category && f.street && f.house_number && f.postal_code && f.city && f.state);
}

function updateProfileStatus() {
  const complete = isProfileComplete();
  [document.getElementById('biz-profile-status'), document.getElementById('biz-profile-status-mb')].forEach(el => {
    if (!el) return;
    if (complete) {
      el.innerHTML =
        '<div class="biz-status biz-status-complete">'
        + '<svg class="biz-status-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
        + '<div><strong>Profile Complete</strong> &mdash; Your business profile is complete and ready for display on the map.</div>'
        + '</div>';
    } else {
      el.innerHTML =
        '<div class="biz-status biz-status-incomplete">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
        + '<div><strong>Profile Incomplete</strong> &mdash; Your business will not appear on the map until you complete all required fields (name, category, street, house number, postal code, city, state).</div>'
        + '</div>';
    }
  });
}

function populateBizStates() {
  const stateSelect = $('biz-state');
  const states = [
    'Baden-Württemberg','Bayern','Berlin','Brandenburg','Bremen','Hamburg','Hessen',
    'Mecklenburg-Vorpommern','Niedersachsen','Nordrhein-Westfalen','Rheinland-Pfalz',
    'Saarland','Sachsen','Sachsen-Anhalt','Schleswig-Holstein','Thüringen'
  ];
  stateSelect.innerHTML = '<option value="">Select state</option>'
    + states.map(s => '<option value="' + s + '">' + s + '</option>').join('');
}


async function handleBusinessSubmit(e) {
  e.preventDefault();
  const errEl = $('biz-form-error');
  const successEl = $('biz-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const data = {
    id: $('biz-form-id').value,
    name: $('biz-name').value.trim(),
    category: $('biz-category').value,
    subcategory: $('biz-subcategory').value.trim(),
    shop_name: $('biz-shop-name').value.trim(),
    street: $('biz-street').value.trim(),
    house_number: $('biz-house-number').value.trim(),
    postal_code: $('biz-postal-code').value.trim(),
    city: $('biz-city').value.trim(),
    state: $('biz-state').value,
    description: $('biz-desc').value.trim(),
    website: $('biz-website').value.trim(),
    video_url: $('biz-video').value.trim(),
    halal_reason: $('biz-halal').value.trim(),
    business_legal_type: $('biz-legal-type').value === '__other__' ? '' : $('biz-legal-type').value,
    business_legal_type_custom: $('biz-legal-type').value === '__other__' ? $('biz-legal-type-other').value.trim() : ''
  };

  if (!data.name) { errEl.textContent = 'Business name is required.'; errEl.style.display = 'block'; return; }
  if (!data.category) { errEl.textContent = 'Please select a category.'; errEl.style.display = 'block'; return; }
  if (!data.street || !data.house_number || !data.postal_code || !data.city || !data.state) {
    errEl.textContent = 'Please complete all required address fields (street, house number, postal code, city, state).';
    errEl.style.display = 'block'; return;
  }

  const isEdit = !!data.id;
  const url = API + 'user-businesses.php';
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const r = await secureFetch(url, {
      method, headers: {'Content-Type':'application/json'},
      body: JSON.stringify(data)
    });
    const d = await r.json();
    if (d.success) {
      successEl.textContent = isEdit ? 'Business updated! It will be reviewed by an admin.' : 'Business submitted! It is pending review by an admin.';
      successEl.style.display = 'block';
      if (!isEdit) document.querySelectorAll('#add-biz-form input, #add-biz-form textarea, #add-biz-form select').forEach(el => {
        if (el.type !== 'button' && el.type !== 'submit') el.value = '';
      });
      loadMyBusinesses();
    } else {
      errEl.textContent = d.error || 'Save failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function editBusiness(id) {
  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    const b = businesses.find(x => x.id === id);
    if (!b) { alert('Business not found'); return; }
    editingBizData = b;

    $('biz-form-id').value = b.id;
    $('biz-form-title').textContent = 'My Business Profile';
    $('biz-submit-btn').textContent = 'Update Business';
    populateBizCategories();
    populateBizStates();
    $('biz-name').value = b.name || '';
    $('biz-category').value = b.category || '';
    populateBizSubcategories(b.subcategory || '');
    $('biz-shop-name').value = b.shop_name || '';
    $('biz-street').value = b.street || '';
    $('biz-house-number').value = b.house_number || '';
    $('biz-postal-code').value = b.postal_code || '';
    $('biz-city').value = b.city || '';
    $('biz-state').value = b.state || '';
    $('biz-desc').value = b.description || '';
    $('biz-website').value = b.website || '';
    $('biz-video').value = b.video_url || '';
    $('biz-halal').value = b.halal_reason || '';
    const legalType = b.business_legal_type || '';
    const legalCustom = b.business_legal_type_custom || '';
    if (legalType && !['Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG (haftungsbeschränkt)','GmbH','GmbH & Co. KG','AG','Verein (e.V.)','Stiftung','NGO / Nonprofit','Mosque / Islamic Center','LLC','Ltd.','Inc.'].includes(legalType)) {
      $('biz-legal-type').value = '__other__';
      $('biz-legal-type-other').value = legalType;
    } else {
      $('biz-legal-type').value = legalType;
      $('biz-legal-type-other').value = legalCustom || '';
    }
    toggleLegalTypeCustom();
    $('biz-form-success').style.display = 'none';
    $('biz-form-error').style.display = 'none';
    renderUserLicense(b);
    renderUserPhotos(b);
    $('user-photo-section').style.display = 'block';
    renderUserThumbnail(b);
    $('user-thumb-section').style.display = 'block';
    renderUserLogo(b);
    $('user-logo-section').style.display = 'block';
    updateProfileStatus();
    switchTab('my-businesses');
    setTimeout(() => document.getElementById('biz-form-wrap').scrollIntoView({behavior:'smooth'}), 100);
  } catch { alert('Error loading business'); }
}

function h(s) { return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function renderUserLogo(b) {
  const preview = $('user-logo-preview');
  const removeBtn = $('user-logo-remove-btn');
  if (!preview) return;
  if (b.logo) {
    preview.innerHTML = '<img src="' + h(b.logo) + '" style="width:64px;height:64px;border-radius:8px;object-fit:cover;border:1px solid var(--border);">';
    if (removeBtn) removeBtn.style.display = 'inline-block';
  } else {
    preview.innerHTML = '';
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

async function uploadUserLogo() {
  const fileInput = $('user-logo-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('logo', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await secureFetch(API + 'upload-logo.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function removeUserLogo() {
  const id = $('biz-form-id').value;
  if (!id || !confirm('Remove this logo?')) return;
  try {
    const r = await fetch(API + 'upload-logo.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, source: 'user', remove: true})
    });
    const d = await r.json();
    if (d.success) editBusiness(id);
    else alert(d.error || 'Remove failed');
  } catch { alert('Error removing logo'); }
}

function renderUserLicense(b) {
  const preview = $('user-license-preview');
  const removeBtn = $('user-license-remove-btn');
  if (!preview) return;
  if (b.trade_license) {
    const ext = (b.trade_license.split('.').pop() || '').toLowerCase();
    if (ext === 'pdf') {
      preview.innerHTML = '<a href="' + h(b.trade_license) + '" target="_blank" style="font-size:12px;">📄 View License PDF</a>';
    } else {
      preview.innerHTML = '<img src="' + h(b.trade_license) + '" style="max-width:160px;max-height:80px;border-radius:6px;border:1px solid var(--border);">';
    }
    if (removeBtn) removeBtn.style.display = 'inline-block';
  } else {
    preview.innerHTML = '';
    if (removeBtn) removeBtn.style.display = 'none';
  }
}

async function uploadUserLicense() {
  const fileInput = $('user-license-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('license', fileInput.files[0]);
  fd.append('business_id', id);
  try {
    const r = await secureFetch(API + 'upload-license.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function removeUserLicense() {
  const id = $('biz-form-id').value;
  if (!id || !confirm('Remove license?')) return;
  try {
    const r = await secureFetch(API + 'upload-license.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, remove: true})
    });
    const d = await r.json();
    if (d.success) editBusiness(id);
    else alert(d.error || 'Remove failed');
  } catch { alert('Error removing license'); }
}

function renderUserPhotos(b) {
  const list = $('user-photos-list');
  if (!list) return;
  const photos = b.photos || [];
  if (!photos.length) {
    list.innerHTML = '<div style="font-size:12px;color:var(--text-muted);">No photos yet</div>';
    return;
  }
  list.innerHTML = photos.map(p =>
    '<div style="position:relative;width:60px;height:60px;border-radius:6px;overflow:hidden;border:1px solid var(--border);flex-shrink:0;">'
    + '<img src="' + h(p) + '" style="width:100%;height:100%;object-fit:cover;display:block;" />'
    + '<button class="btn btn-sm" style="position:absolute;top:2px;right:2px;width:18px;height:18px;padding:0;font-size:9px;border-radius:50%;background:rgba(239,68,68,0.85);color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;" onclick="deleteUserPhoto(\'' + h(b.id) + '\',\'' + h(p) + '\')">✕</button>'
    + '</div>'
  ).join('');
}

async function uploadUserPhoto() {
  const fileInput = $('user-photo-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('photo', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await secureFetch(API + 'upload-photo.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function deleteUserPhoto(bizId, url) {
  if (!confirm('Remove this photo?')) return;
  try {
    const r = await secureFetch(API + 'delete-photo.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: bizId, photo_url: url, source: 'user'})
    });
    const d = await r.json();
    if (d.success) {
      editBusiness(bizId);
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Delete error'); }
}

function renderUserThumbnail(b) {
  const preview = $('user-thumb-preview');
  if (!preview) return;
  if (b.thumbnail_image_url) {
    preview.innerHTML = '<div style="position:relative;display:inline-block;">'
      + '<img src="' + h(b.thumbnail_image_url) + '" style="width:100%;max-width:320px;border-radius:8px;border:1px solid var(--border);aspect-ratio:16/9;object-fit:cover;display:block;" />'
      + '<button class="btn btn-sm" style="position:absolute;top:6px;right:6px;width:24px;height:24px;padding:0;font-size:10px;border-radius:50%;background:rgba(239,68,68,0.85);color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;" onclick="deleteUserThumbnail(\'' + h(b.id) + '\')">✕</button>'
      + '</div>';
  } else {
    preview.innerHTML = '<div style="width:100%;max-width:320px;border-radius:8px;border:1px dashed var(--border);aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--text-muted);">No thumbnail</div>';
  }
}

async function uploadUserThumbnail() {
  const fileInput = $('user-thumb-upload');
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  const id = $('biz-form-id').value;
  if (!id) return;
  const fd = new FormData();
  fd.append('thumbnail', fileInput.files[0]);
  fd.append('business_id', id);
  fd.append('source', 'user');
  try {
    const r = await secureFetch(API + 'upload-thumbnail.php', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      fileInput.value = '';
      editBusiness(id);
    } else {
      alert(d.error || 'Upload failed');
    }
  } catch { alert('Upload error'); }
}

async function deleteUserThumbnail(id) {
  if (!confirm('Remove this thumbnail?')) return;
  try {
    const r = await secureFetch(API + 'delete-thumbnail.php', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({business_id: id, source: 'user'})
    });
    const d = await r.json();
    if (d.success) {
      editBusiness(id);
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Delete error'); }
}
