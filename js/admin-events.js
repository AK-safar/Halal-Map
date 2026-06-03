'use strict';

// ====== Admin Events ======
var allAdminEvents = [];
var _evtPendingPhotos = [];
var _evtRemovedPhotos = [];

async function loadAdminEvents() {
  try {
    const r = await fetch(API + 'events.php');
    const data = await r.json();
    if (Array.isArray(data)) allAdminEvents = data;
    else if (data.success && Array.isArray(data.events)) allAdminEvents = data.events;
    else allAdminEvents = [];
  } catch (e) { console.warn('loadAdminEvents error:', e); allAdminEvents = []; }
  renderAdminEvents();
}

function renderAdminEvents() {
  const body = document.getElementById('events-table-body');
  const empty = document.getElementById('events-empty');
  if (!body) return;

  const filter = document.getElementById('events-filter')?.value || 'all';
  let filtered = allAdminEvents;
  if (filter !== 'all') filtered = allAdminEvents.filter(function(e) { return e.status === filter; });
  const catFilter = document.getElementById('events-cat-filter')?.value || 'all';
  if (catFilter !== 'all') filtered = filtered.filter(function(e) { return e.category === catFilter; });

  if (!filtered.length) {
    body.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }
  if (empty) empty.style.display = 'none';

  body.innerHTML = filtered.map(function(evt) {
    var start = evt.startDate ? new Date(evt.startDate).toLocaleDateString('de-DE', {day:'numeric', month:'short', year:'numeric'}) : '—';
    var featuredIcon = evt.featured
      ? '<span style="color:#f59e0b;">★</span>'
      : '<span style="color:var(--text-secondary);opacity:0.3;">★</span>';
    var statusClass = evt.status === 'active' ? 'status-active'
      : evt.status === 'expired' ? 'status-inactive'
      : evt.status === 'draft' || evt.status === 'pending' ? 'status-pending'
      : 'status-inactive';
    var statusLabel = evt.status || 'draft';
    var isApproved = evt.status === 'active';
    var accessLabel = evt.event_access_type === 'free' ? 'Free'
      : evt.event_access_type === 'paid' ? 'Paid'
      : '—';
    return '<tr>'
      + '<td><strong>' + esc(evt.title) + '</strong>' + (evt.deletion_requested ? '<br><span style="color:var(--amber);font-size:10px;">⚠️ Deletion requested</span>' : '') + '</td>'
      + '<td>' + esc(evt.organizer || '') + '</td>'
      + '<td>' + esc(evt.city || '') + '</td>'
      + '<td>' + start + '</td>'
      + '<td>' + accessLabel + '</td>'
      + '<td><span class="status-badge ' + statusClass + '">' + statusLabel + '</span></td>'
      + '<td style="text-align:center;font-size:16px;cursor:pointer;" onclick="adminEventToggleFeatured(\'' + evt.id + '\')" title="Toggle featured">' + featuredIcon + '</td>'
      + '<td class="action-cell"><div class="action-btns">'
      + '<button class="btn btn-sm" onclick="openEventModal(\'' + evt.id + '\')">Edit</button>'
      + (evt.status === 'pending'
        ? '<button class="btn btn-sm btn-success" onclick="toggleEventApproval(\'' + evt.id + '\')">Approve</button>'
          + '<button class="btn btn-sm btn-danger" onclick="rejectEvent(\'' + evt.id + '\')">Reject</button>'
        : '<button class="btn btn-sm ' + (isApproved ? 'btn-warning' : 'btn-success') + '" onclick="toggleEventApproval(\'' + evt.id + '\')">' + (isApproved ? 'Unapprove' : 'Approve') + '</button>')
      + (evt.deletion_requested ? '<button class="btn btn-sm btn-danger" onclick="approveEventDeletion(\'' + evt.id + '\')">Approve Deletion</button>' : '<button class="btn btn-sm btn-danger" onclick="adminDeleteEvent(\'' + evt.id + '\')">Delete</button>')
      + '</div></td>'
      + '</tr>';
  }).join('');
}

async function adminEventToggleFeatured(id) {
  var evt = allAdminEvents.find(function(e) { return e.id === id; });
  if (!evt) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, featured: !evt.featured })
    });
    var d = await r.json();
    if (d.success) {
      evt.featured = !evt.featured;
      renderAdminEvents();
    } else alert(d.error || 'Toggle failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function rejectEvent(id) {
  if (!confirm('Reject this event?')) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, status: 'rejected' })
    });
    var d = await r.json();
    if (d.success) loadAdminEvents();
    else alert(d.error || 'Failed to reject');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function toggleEventApproval(id) {
  var evt = allAdminEvents.find(function(e) { return e.id === id; });
  if (!evt) return;
  var approve = evt.status !== 'active';
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, status: approve ? 'active' : 'cancelled' })
    });
    var d = await r.json();
    if (d.success) loadAdminEvents();
    else alert(d.error || 'Failed to update');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function geocodeAddress(address) {
  if (!address) return { latitude: null, longitude: null };
  try {
    var url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(address) + '&format=json&limit=1';
    var r = await fetch(url, { headers: { 'Accept-Language': 'de' } });
    var data = await r.json();
    if (Array.isArray(data) && data.length > 0) {
      return { latitude: parseFloat(data[0].lat), longitude: parseFloat(data[0].lon) };
    }
  } catch (e) { console.warn('Geocoding failed:', e); }
  return { latitude: null, longitude: null };
}

function openEventModal(id) {
  _evtPendingPhotos = [];
  var evt = id ? allAdminEvents.find(function(e) { return e.id === id; }) : null;
  var isEdit = !!evt;

  var catOptions = getActiveCategories().map(function(c) {
    var sel = evt && evt.category === c.id ? ' selected' : '';
    return '<option value="' + esc(c.id) + '"' + sel + '>' + esc(c.label) + '</option>';
  }).join('');

  var subcatOptions = '';
  if (evt && evt.category) {
    var activeCat = getActiveCategories().find(function(c) { return c.id === evt.category; });
    if (activeCat && activeCat.subcategories && activeCat.subcategories.length) {
      subcatOptions = activeCat.subcategories.map(function(s) {
        var sel = evt.subcategory === s ? ' selected' : '';
        return '<option value="' + esc(s) + '"' + sel + '>' + esc(s) + '</option>';
      }).join('');
    }
  }

  var coverPreview = evt && evt.thumbnail_image_url
    ? '<img src="' + esc(evt.thumbnail_image_url) + '" style="max-width:200px;max-height:120px;border-radius:6px;object-fit:cover;margin-top:4px;" />'
    : '';

  var logoPreview = evt && evt.logo
    ? '<img src="' + esc(evt.logo) + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:4px;" />'
    : '';

  // State options
  var evtStateInList = evt && GERMAN_STATES.some(function(s) { return s.name === evt.state; });
  var stateOptions = GERMAN_STATES.map(function(s) {
    var sel = evt && evt.state === s.name ? ' selected' : '';
    return '<option value="' + esc(s.name) + '"' + sel + '>' + esc(s.name) + '</option>';
  }).join('');
  var showOtherState = evt && evt.state && !evtStateInList;

  // City options — only populated when editing with a known state
  var cityOptions = '';
  var showOtherCity = false;
  if (evtStateInList) {
    var stateObj = GERMAN_STATES.find(function(s) { return s.name === evt.state; });
    cityOptions = '<option value="">-- Select --</option>'
      + stateObj.cities.map(function(c) {
        var sel = evt && evt.city === c ? ' selected' : '';
        return '<option value="' + esc(c) + '"' + sel + '>' + esc(c) + '</option>';
      }).join('');
    showOtherCity = evt && evt.city && !stateObj.cities.some(function(c) { return c === evt.city; });
  } else {
    cityOptions = '<option value="">-- Select state first --</option>';
  }

  var photosHtml = '';
  if (evt && evt.photos && evt.photos.length) {
    photosHtml = evt.photos.map(function(p) {
      return '<img src="' + esc(p) + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />';
    }).join(' ');
  }

  var html = '<div class="modal-form" style="max-width:700px;">'
    + '<h3 style="margin:0 0 12px;">' + (isEdit ? 'Edit Event' : 'New Event') + '</h3>'

    // Title + Organizer
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Title *</label><input id="evt-title" class="modal-input" value="' + esc(evt ? evt.title : '') + '" /></div>'
    + '<div style="flex:1;"><label>Organizer</label><input id="evt-organizer" class="modal-input" value="' + esc(evt ? evt.organizer || '' : '') + '" /></div>'
    + '</div>'

    // State + City (connected dropdowns)
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>State</label>'
    + '<select id="evt-state" class="modal-input" onchange="updateEventCityOptions()">'
    + '<option value="">-- Select --</option>'
    + '<option value="__other__"' + (showOtherState ? ' selected' : '') + '>Other (not listed)</option>'
    + stateOptions
    + '</select></div>'
    + '<div style="flex:1;">'
    + '<label>City</label>'
    + '<select id="evt-city" class="modal-input"' + (showOtherCity ? ' style="display:none;"' : '') + '>' + cityOptions + '</select>'
    + '<input id="evt-city-other" class="modal-input" placeholder="Enter city name"' + (showOtherCity ? '' : ' style="display:none;"') + ' value="' + esc(showOtherCity ? evt.city : '') + '" />'
    + '</div>'
    + '</div>'

    // Address + Postal Code
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Address</label><input id="evt-address" class="modal-input" placeholder="Street, number" value="' + esc(evt ? evt.address || '' : '') + '" /></div>'
    + '<div style="flex:1;"><label>Postal Code</label><input id="evt-postal-code" class="modal-input" value="' + esc(evt ? evt.postal_code || '' : '') + '" /></div>'
    + '</div>'

    // Description
    + '<label>Description</label><textarea id="evt-desc" class="modal-input" rows="3">' + esc(evt ? evt.description || '' : '') + '</textarea>'

    // Date / Time
    + '<div class="form-row">'
    + '<div><label>Start Date</label><input id="evt-startDate" type="date" class="modal-input" value="' + (evt ? evt.startDate || '' : '') + '" /></div>'
    + '<div><label>End Date</label><input id="evt-endDate" type="date" class="modal-input" value="' + (evt ? evt.endDate || '' : '') + '" /></div>'
    + '<div><label>Start Time</label><input id="evt-startTime" type="time" class="modal-input" value="' + (evt ? evt.startTime || '' : '') + '" /></div>'
    + '<div><label>End Time</label><input id="evt-endTime" type="time" class="modal-input" value="' + (evt ? evt.endTime || '' : '') + '" /></div>'
    + '</div>'

    // Cover + Logo
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Cover Image</label><input id="evt-cover-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewEventCover(event)" />'
    + '<div id="evt-cover-preview">' + coverPreview + '</div>'
    + '<input id="evt-thumbnail_image_url" type="hidden" value="' + esc(evt ? evt.thumbnail_image_url || '' : '') + '" />'
    + '</div>'
    + '<div style="flex:1;"><label>Logo</label><input id="evt-logo-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewEventLogo(event)" />'
    + '<div id="evt-logo-preview">' + logoPreview + '</div>'
    + '<input id="evt-logo-hidden" type="hidden" value="' + esc(evt ? evt.logo || '' : '') + '" />'
    + '</div>'
    + '</div>'

    // Video URL
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Video URL</label><input id="evt-video_url" class="modal-input" value="' + esc(evt ? evt.video_url || '' : '') + '" placeholder="https://..." /></div>'
    + '</div>'

    // Gallery Photos
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Gallery Photos</label>'
    + '<input id="evt-photos-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple onchange="addPendingPhotos(event)" />'
    + '<div style="font-size:11px;color:var(--text-muted);margin:2px 0 4px;">Select multiple times to add more photos</div>'
    + '<div id="evt-photos-preview" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">' + photosHtml + '</div>'
    + '<input id="evt-photos-hidden" type="hidden" value="' + esc(evt && evt.photos ? evt.photos.join(',') : '') + '" />'
    + '</div>'
    + '</div>'

    // Category + Subcategory
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Category</label><select id="evt-category" class="modal-input" onchange="updateEventSubcategories()"><option value="">-- Select --</option>' + catOptions + '</select></div>'
    + '<div style="flex:1;"><label>Subcategory</label>'
    + '<select id="evt-subcategory" class="modal-input"' + (evt && evt.category && subcatOptions ? '' : ' disabled') + '>'
    + '<option value="">' + (evt && evt.category ? '-- Select --' : '-- Select category first --') + '</option>'
    + (subcatOptions || '')
    + '</select></div>'
    + '</div>'

    // Website + Phone
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Website</label><input id="evt-website" class="modal-input" placeholder="example.com" value="' + esc(evt ? evt.website || '' : '') + '" /></div>'
    + '<div style="flex:1;"><label>Phone</label><input id="evt-phone" class="modal-input" value="' + esc(evt ? evt.phone || '' : '') + '" /></div>'
    + '</div>'

    // Contact Email + Event Access Type
    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Contact Email</label><input id="evt-contactEmail" type="email" class="modal-input" value="' + esc(evt ? evt.contactEmail || '' : '') + '" /></div>'
    + '<div style="flex:1;"><label>Event Access Type</label><select id="evt-access-type" class="modal-input">'
    + '<option value="">-- Select --</option>'
    + '<option value="free"' + (evt && evt.event_access_type === 'free' ? ' selected' : '') + '>Free Event</option>'
    + '<option value="paid"' + (evt && evt.event_access_type === 'paid' ? ' selected' : '') + '>Paid Event</option>'
    + '</select></div>'
    + '</div>'

    + '<div class="form-row">'
    + '<div style="flex:1;"><label>Status</label><select id="evt-status" class="modal-input">'
    + '<option value="active"' + (evt && evt.status === 'active' ? ' selected' : '') + '>Active</option>'
    + '<option value="draft"' + (evt && evt.status === 'draft' ? ' selected' : '') + '>Draft</option>'
    + '<option value="expired"' + (evt && evt.status === 'expired' ? ' selected' : '') + '>Expired</option>'
    + '<option value="cancelled"' + (evt && evt.status === 'cancelled' ? ' selected' : '') + '>Cancelled</option>'
    + '<option value="rejected"' + (evt && evt.status === 'rejected' ? ' selected' : '') + '>Rejected</option>'
    + '</select></div>'
    + '</div>'

    // Qualified / Featured checkboxes — left-aligned
    + '<div class="form-row" style="margin-top:8px;justify-items:start;">'
    + '<label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input id="evt-qualified" type="checkbox" ' + (evt && evt.qualified ? 'checked' : '') + ' /> Qualified</label>'
    + '<label style="display:flex;align-items:center;gap:6px;font-size:13px;"><input id="evt-featured" type="checkbox" ' + (evt && evt.featured ? 'checked' : '') + ' /> Featured</label>'
    + '</div>'

    + '<div class="modal-actions" style="margin-top:12px;">'
    + '<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>'
    + '<button class="btn btn-primary" onclick="' + (isEdit ? 'saveEvent(\'' + id + '\')' : 'saveEvent()') + '">' + (isEdit ? 'Save Changes' : 'Create Event') + '</button>'
    + '</div>'
    + '</div>';
  showModal(html);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function updateEventCityOptions() {
  var stateSelect = document.getElementById('evt-state');
  var citySelect = document.getElementById('evt-city');
  var otherInput = document.getElementById('evt-city-other');
  if (!stateSelect || !citySelect || !otherInput) return;

  var selected = stateSelect.value;

  if (selected === '__other__') {
    citySelect.style.display = 'none';
    otherInput.style.display = 'block';
    otherInput.value = '';
    return;
  }

  citySelect.style.display = 'block';
  otherInput.style.display = 'none';
  otherInput.value = '';

  var stateObj = GERMAN_STATES.find(function(s) { return s.name === selected; });
  if (!stateObj) {
    citySelect.innerHTML = '<option value="">-- Select state first --</option>';
    return;
  }

  citySelect.innerHTML = '<option value="">-- Select --</option>'
    + stateObj.cities.map(function(c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
}

function updateEventSubcategories() {
  var catSelect = document.getElementById('evt-category');
  var subSelect = document.getElementById('evt-subcategory');
  if (!catSelect || !subSelect) return;
  var catId = catSelect.value;
  if (!catId) {
    subSelect.innerHTML = '<option value="">-- Select category first --</option>';
    subSelect.disabled = true;
    return;
  }
  var cat = getActiveCategories().find(function(c) { return c.id === catId; });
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

function previewEventCover(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var preview = document.getElementById('evt-cover-preview');
    if (preview) preview.innerHTML = '<img src="' + ev.target.result + '" style="max-width:200px;max-height:120px;border-radius:6px;object-fit:cover;margin-top:4px;" />';
  };
  reader.readAsDataURL(file);
}

function previewEventLogo(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var preview = document.getElementById('evt-logo-preview');
    if (preview) preview.innerHTML = '<img src="' + ev.target.result + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:4px;" />';
  };
  reader.readAsDataURL(file);
}

function addPendingPhotos(e) {
  var files = Array.from(e.target.files);
  if (!files.length) return;
  files.forEach(function(f) { _evtPendingPhotos.push(f); });
  renderPhotoPreview();
  e.target.value = '';
}

function renderPhotoPreview() {
  var preview = document.getElementById('evt-photos-preview');
  if (!preview) return;
  var hidden = document.getElementById('evt-photos-hidden');
  var existingUrls = hidden ? hidden.value.split(',').map(function(s) { return s.trim(); }).filter(Boolean) : [];
  var html = existingUrls.map(function(url, i) {
    var removed = _evtRemovedPhotos.indexOf(url) !== -1;
    if (removed) return '';
    return '<div style="position:relative;display:inline-block;">'
      + '<img src="' + esc(url) + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />'
      + '<span onclick="removeEventPhoto(\'' + esc(url) + '\')" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;cursor:pointer;">&times;</span>'
      + '</div>';
  }).join('');
  _evtPendingPhotos.forEach(function(file, i) {
    var url = URL.createObjectURL(file);
    html += '<div style="position:relative;display:inline-block;">'
      + '<img src="' + url + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />'
      + '<span onclick="removeEventPendingPhoto(' + i + ')" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;cursor:pointer;">&times;</span>'
      + '</div>';
  });
  preview.innerHTML = html;
}

function removeEventPhoto(url) {
  _evtRemovedPhotos.push(url);
  renderPhotoPreview();
}

function removeEventPendingPhoto(index) {
  _evtPendingPhotos.splice(index, 1);
  renderPhotoPreview();
}

async function uploadEventImage(file) {
  var fd = new FormData();
  fd.append('image', file);
  var r = await secureFetch(API + 'upload-event-image.php', {
    method: 'POST',
    body: fd
  });
  var d = await r.json();
  if (!d.success) throw new Error(d.error || 'Upload failed');
  return d.path;
}

async function saveEvent(id) {
  var title = document.getElementById('evt-title').value.trim();
  if (!title) { alert('Title is required'); return; }

  var address = document.getElementById('evt-address').value.trim();
  var postalCode = document.getElementById('evt-postal-code')?.value.trim() || '';
  var stateSelect = document.getElementById('evt-state');
  var state = stateSelect.value;
  var city;
  if (state === '__other__') {
    state = '';
    city = document.getElementById('evt-city-other').value.trim();
  } else {
    city = document.getElementById('evt-city').value;
  }
  if (!city) { alert('City is required'); return; }

  // Validate state/city combination
  if (state) {
    var stateObj = GERMAN_STATES.find(function(s) { return s.name === state; });
    if (stateObj && !stateObj.cities.some(function(c) { return c === city; })) {
      alert('"' + city + '" is not a valid city for ' + state + '. Select a city from the list or use "Other" for custom entries.');
      return;
    }
  }

  // Upload cover image if file selected
  var coverFile = document.getElementById('evt-cover-file')?.files?.[0];
  var thumbnail_image_url = document.getElementById('evt-thumbnail_image_url')?.value || null;
  if (coverFile) {
    try {
      thumbnail_image_url = await uploadEventImage(coverFile);
    } catch (e) {
      alert('Cover upload failed: ' + e.message);
      return;
    }
  }

  // Upload logo if file selected
  var logoFile = document.getElementById('evt-logo-file')?.files?.[0];
  var logo = document.getElementById('evt-logo-hidden')?.value || null;
  if (logoFile) {
    try {
      logo = await uploadEventImage(logoFile);
    } catch (e) {
      alert('Logo upload failed: ' + e.message);
      return;
    }
  }

  // Upload pending gallery photos (accumulated across multiple file selections)
  var existingPhotos = document.getElementById('evt-photos-hidden')?.value || '';
  var photos = existingPhotos ? existingPhotos.split(',').map(function(s) { return s.trim(); }).filter(Boolean) : [];
  photos = photos.filter(function(url) { return _evtRemovedPhotos.indexOf(url) === -1; });
  for (var i = 0; i < _evtPendingPhotos.length; i++) {
    try {
      var path = await uploadEventImage(_evtPendingPhotos[i]);
      photos.push(path);
    } catch (e) {
      console.warn('Photo upload failed:', e);
    }
  }
  _evtPendingPhotos = [];
  _evtRemovedPhotos = [];

  // Auto-normalize website
  var website = document.getElementById('evt-website').value.trim();
  if (website && !website.startsWith('http://') && !website.startsWith('https://')) {
    website = 'https://' + website;
  }

  // Geocode after all uploads succeed (so coords are always sent to the API)
  var fullAddress = [address, postalCode, city, state].filter(Boolean).join(', ');
  var coords = await geocodeAddress(fullAddress || city || state);
  if (coords.latitude === null && fullAddress) {
    console.warn('Geocoding returned no results for:', fullAddress);
  }

  var data = {
    title: title,
    organizer: document.getElementById('evt-organizer').value.trim(),
    startDate: document.getElementById('evt-startDate').value || null,
    endDate: document.getElementById('evt-endDate').value || null,
    startTime: document.getElementById('evt-startTime').value || null,
    endTime: document.getElementById('evt-endTime').value || null,
    city: city,
    state: state,
    address: address,
    postal_code: postalCode,
    latitude: coords.latitude,
    longitude: coords.longitude,
    description: document.getElementById('evt-desc').value.trim(),
    thumbnail_image_url: thumbnail_image_url,
    logo: logo,
    video_url: document.getElementById('evt-video_url').value.trim() || null,
    photos: photos,
    category: document.getElementById('evt-category').value,
    subcategory: document.getElementById('evt-subcategory').value || null,
    website: website || null,
    phone: document.getElementById('evt-phone').value.trim() || null,
    contactEmail: document.getElementById('evt-contactEmail').value.trim() || null,
    qualified: document.getElementById('evt-qualified').checked,
    featured: document.getElementById('evt-featured').checked,
    status: document.getElementById('evt-status').value,
    event_access_type: document.getElementById('evt-access-type').value
  };

  try {
    var r = await secureFetch(API + 'events.php', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? Object.assign(data, { id: id }) : data)
    });
    var d = await r.json();
    if (d.success) {
      closeModal();
      loadAdminEvents();
    } else {
      alert(d.error || 'Save failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function adminDeleteEvent(id) {
  if (!confirm('Delete this event?')) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id })
    });
    var d = await r.json();
    if (d.success) {
      loadAdminEvents();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function approveEventDeletion(id) {
  if (!confirm('Approve deletion of this event? The event will be permanently removed.')) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, action: 'approve_deletion' })
    });
    var d = await r.json();
    if (d.success) loadAdminEvents();
    else alert(d.error || 'Action failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}
