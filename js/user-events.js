'use strict';

var _usrEvtPendingPhotos = [];
var _usrEvtRemovedPhotos = [];
var editingUserEventId = null;

var USER_EVT_STATES = [
  { name: 'Niedersachsen', cities: ['Hannover', 'Braunschweig', 'Wolfsburg', 'Osnabrück', 'Oldenburg', 'Göttingen', 'Hildesheim', 'Salzgitter', 'Celle', 'Lüneburg'] },
  { name: 'Nordrhein-Westfalen', cities: ['Köln', 'Düsseldorf', 'Dortmund', 'Essen', 'Bonn', 'Bielefeld', 'Münster', 'Bochum', 'Wuppertal', 'Aachen'] },
  { name: 'Bayern', cities: ['München', 'Nürnberg', 'Augsburg', 'Regensburg', 'Würzburg', 'Ingolstadt', 'Fürth', 'Erlangen'] },
  { name: 'Baden-Württemberg', cities: ['Stuttgart', 'Karlsruhe', 'Mannheim', 'Freiburg', 'Heidelberg', 'Ulm', 'Heilbronn', 'Pforzheim'] },
  { name: 'Berlin', cities: ['Berlin'] },
  { name: 'Hamburg', cities: ['Hamburg'] },
  { name: 'Hessen', cities: ['Frankfurt am Main', 'Wiesbaden', 'Kassel', 'Darmstadt', 'Offenbach'] },
  { name: 'Schleswig-Holstein', cities: ['Kiel', 'Lübeck', 'Flensburg', 'Neumünster'] },
  { name: 'Brandenburg', cities: ['Potsdam', 'Cottbus', 'Brandenburg an der Havel', 'Frankfurt (Oder)'] },
  { name: 'Mecklenburg-Vorpommern', cities: ['Rostock', 'Schwerin', 'Neubrandenburg', 'Stralsund'] },
  { name: 'Sachsen', cities: ['Leipzig', 'Dresden', 'Chemnitz', 'Zwickau'] },
  { name: 'Sachsen-Anhalt', cities: ['Magdeburg', 'Halle (Saale)', 'Dessau-Roßlau'] },
  { name: 'Thüringen', cities: ['Erfurt', 'Jena', 'Gera', 'Weimar'] },
  { name: 'Rheinland-Pfalz', cities: ['Mainz', 'Ludwigshafen', 'Koblenz', 'Trier', 'Kaiserslautern'] },
  { name: 'Saarland', cities: ['Saarbrücken', 'Saarlouis', 'Homburg'] },
  { name: 'Bremen', cities: ['Bremen', 'Bremerhaven'] }
];
if (typeof window !== 'undefined' && !window.GERMAN_STATES) window.GERMAN_STATES = USER_EVT_STATES;

function getEventBusinessId() {
  var sel = document.getElementById('evt-business-id');
  return sel ? sel.value : '';
}

async function loadUserEvents() {
  var empty = document.getElementById('user-events-empty');
  var tbody = document.getElementById('user-events-table-body');
  if (!tbody) return;
  try {
    var bizRes = await fetch(API + 'user-businesses.php');
    var businesses = await bizRes.json();
    if (!Array.isArray(businesses) || !businesses.length) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    var bizIds = businesses.map(function(b) { return b.id; });
    var evtRes = await fetch(API + 'events.php');
    var allEvents = await evtRes.json();
    if (!Array.isArray(allEvents)) allEvents = [];
    var myEvents = allEvents.filter(function(e) {
      return e.created_by_user_id === (currentUser ? currentUser.id : null) || bizIds.indexOf(e.business_id) !== -1;
    });
    if (!myEvents.length) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    myEvents.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    tbody.innerHTML = myEvents.map(function(e) {
      var start = e.startDate ? new Date(e.startDate).toLocaleDateString('de-DE', {day:'numeric', month:'short', year:'numeric'}) : '—';
      var statusLabel = e.status || 'draft';
      var badgeClass = e.status === 'active' ? 'badge-green'
        : e.status === 'pending' ? 'badge-yellow'
        : e.status === 'rejected' ? 'badge-red'
        : 'badge-gray';
      var editBtn = (e.status === 'pending' || e.status === 'draft')
        ? '<button class="btn btn-sm" onclick="openUserEventForm(\'' + e.id + '\')">Edit</button>'
        : '';
      var isActive = e.status === 'active' || e.status === 'approved';
      var deleteBtn = (e.status === 'pending' || e.status === 'rejected' || e.status === 'draft')
        ? '<button class="btn btn-sm btn-danger" onclick="deleteUserEvent(\'' + e.id + '\')">Delete</button>'
        : isActive
        ? (e.deletion_requested
          ? '<span style="font-size:11px;color:var(--amber);">Deletion requested</span>'
          : '<button class="btn btn-sm btn-warning" onclick="requestEventDeletion(\'' + e.id + '\')">Request Deletion</button>')
        : '';
      return '<tr>'
        + '<td>' + esc(e.title || '-') + '</td>'
        + '<td>' + esc(e.city || '-') + '</td>'
        + '<td>' + start + '</td>'
        + '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>'
        + '<td>' + formatDate(e.created_at) + '</td>'
        + '<td>' + editBtn + ' ' + deleteBtn + '</td>'
        + '</tr>';
    }).join('');
  } catch (e) {
    console.warn('loadUserEvents error:', e);
    if (empty) empty.style.display = 'block';
  }
}

function openUserEventForm(id) {
  _usrEvtPendingPhotos = [];
  editingUserEventId = id || null;
  loadCategoriesOnce();
  if (id) {
    fetch(API + 'events.php').then(function(r){ return r.json(); }).then(function(events) {
      var evt = events.find(function(e) { return e.id === id; });
      if (evt) renderUserEventModal(evt);
    });
  } else {
    renderUserEventModal(null);
  }
}

function renderUserEventModal(evt) {
  var isEdit = !!evt;
  var catOptions = (window._cachedCategories || []).map(function(c) {
    var sel = evt && evt.category === c.id ? ' selected' : '';
    return '<option value="' + esc(c.id) + '"' + sel + '>' + esc(c.label) + '</option>';
  }).join('');

  var subcatOptions = '';
  if (evt && evt.category) {
    var activeCat = (window._cachedCategories || []).find(function(c) { return c.id === evt.category; });
    if (activeCat && activeCat.subcategories && activeCat.subcategories.length) {
      subcatOptions = activeCat.subcategories.map(function(s) {
        var sel = evt.subcategory === s ? ' selected' : '';
        return '<option value="' + esc(s) + '"' + sel + '>' + esc(s) + '</option>';
      }).join('');
    }
  }

  var coverPreview = evt && evt.thumbnail_image_url
    ? '<img src="' + esc(evt.thumbnail_image_url) + '" style="max-width:200px;max-height:120px;border-radius:6px;object-fit:cover;margin-top:4px;" />' : '';
  var logoPreview = evt && evt.logo
    ? '<img src="' + esc(evt.logo) + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:4px;" />' : '';

  var stateOptions = (window.GERMAN_STATES || []).map(function(s) {
    var sel = evt && evt.state === s.name ? ' selected' : '';
    return '<option value="' + esc(s.name) + '"' + sel + '>' + esc(s.name) + '</option>';
  }).join('');

  var evtStateInList = evt && (window.GERMAN_STATES || []).some(function(s) { return s.name === evt.state; });
  var showOtherState = evt && evt.state && !evtStateInList;
  var cityOptions = '';
  var showOtherCity = false;
  if (evtStateInList) {
    var stateObj = (window.GERMAN_STATES || []).find(function(s) { return s.name === evt.state; });
    cityOptions = '<option value="">-- Select --</option>'
      + stateObj.cities.map(function(c) {
        return '<option value="' + esc(c) + '"' + (evt && evt.city === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('');
    showOtherCity = evt && evt.city && !stateObj.cities.some(function(c) { return c === evt.city; });
  }

  var photosHtml = '';
  if (evt && evt.photos && evt.photos.length) {
    photosHtml = evt.photos.map(function(p) {
      return '<img src="' + esc(p) + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />';
    }).join(' ');
  }

  // Build business selector from user's businesses
  fetch(API + 'user-businesses.php').then(function(r){ return r.json(); }).then(function(bizList) {
    var bizOptions = '<option value="">-- Select business --</option>';
    if (Array.isArray(bizList)) {
      bizOptions += bizList.map(function(b) {
        var sel = evt && evt.business_id === b.id ? ' selected' : '';
        return '<option value="' + esc(b.id) + '"' + sel + '>' + esc(b.name || b.id) + '</option>';
      }).join('');
    }

    var accessTypeOptions = '<option value="">-- Select --</option>'
      + '<option value="free"' + (evt && evt.event_access_type === 'free' ? ' selected' : '') + '>Free Event</option>'
      + '<option value="paid"' + (evt && evt.event_access_type === 'paid' ? ' selected' : '') + '>Paid Event</option>';

    var html = '<div class="modal-form" style="max-width:700px;">'
      + '<h3 style="margin:0 0 12px;">' + (isEdit ? 'Edit Event Request' : 'New Event Request') + '</h3>'

      + '<div class="form-row"><div style="flex:1;"><label>Business *</label><select id="evt-business-id" class="modal-input">' + bizOptions + '</select></div></div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Title *</label><input id="evt-title" class="modal-input" value="' + esc(evt ? evt.title : '') + '" /></div>'
      + '<div style="flex:1;"><label>Organizer</label><input id="evt-organizer" class="modal-input" value="' + esc(evt ? evt.organizer || '' : '') + '" /></div>'
      + '</div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>State</label>'
      + '<select id="evt-state" class="modal-input" onchange="userEvtUpdateCities()">'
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

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Address</label><input id="evt-address" class="modal-input" placeholder="Street, number" value="' + esc(evt ? evt.address || '' : '') + '" /></div>'
      + '<div style="flex:1;"><label>Postal Code</label><input id="evt-postal-code" class="modal-input" value="' + esc(evt ? evt.postal_code || '' : '') + '" /></div>'
      + '</div>'

      + '<label>Description</label><textarea id="evt-desc" class="modal-input" rows="3">' + esc(evt ? evt.description || '' : '') + '</textarea>'

      + '<div class="form-row">'
      + '<div><label>Start Date</label><input id="evt-startDate" type="date" class="modal-input" value="' + (evt ? evt.startDate || '' : '') + '" /></div>'
      + '<div><label>End Date</label><input id="evt-endDate" type="date" class="modal-input" value="' + (evt ? evt.endDate || '' : '') + '" /></div>'
      + '<div><label>Start Time</label><input id="evt-startTime" type="time" class="modal-input" value="' + (evt ? evt.startTime || '' : '') + '" /></div>'
      + '<div><label>End Time</label><input id="evt-endTime" type="time" class="modal-input" value="' + (evt ? evt.endTime || '' : '') + '" /></div>'
      + '</div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Cover Image</label><input id="evt-cover-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="userEvtPreviewCover(event)" />'
      + '<div id="evt-cover-preview">' + coverPreview + '</div>'
      + '<input id="evt-thumbnail_image_url" type="hidden" value="' + esc(evt ? evt.thumbnail_image_url || '' : '') + '" />'
      + '</div>'
      + '<div style="flex:1;"><label>Logo</label><input id="evt-logo-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="userEvtPreviewLogo(event)" />'
      + '<div id="evt-logo-preview">' + logoPreview + '</div>'
      + '<input id="evt-logo-hidden" type="hidden" value="' + esc(evt ? evt.logo || '' : '') + '" />'
      + '</div>'
      + '</div>'

      + '<div class="form-row"><div style="flex:1;"><label>Video URL</label><input id="evt-video_url" class="modal-input" value="' + esc(evt ? evt.video_url || '' : '') + '" placeholder="https://..." /></div></div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Gallery Photos</label>'
      + '<input id="evt-photos-file" type="file" class="modal-input" accept="image/png,image/jpeg,image/webp,image/gif" multiple onchange="userEvtAddPhotos(event)" />'
      + '<div style="font-size:11px;color:var(--text-muted);margin:2px 0 4px;">Select multiple times to add more photos</div>'
      + '<div id="evt-photos-preview" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">' + photosHtml + '</div>'
      + '<input id="evt-photos-hidden" type="hidden" value="' + esc(evt && evt.photos ? evt.photos.join(',') : '') + '" />'
      + '</div>'
      + '</div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Category</label><select id="evt-category" class="modal-input" onchange="userEvtUpdateSubcategories()"><option value="">-- Select --</option>' + catOptions + '</select></div>'
      + '<div style="flex:1;"><label>Subcategory</label>'
      + '<select id="evt-subcategory" class="modal-input"' + (evt && evt.category && subcatOptions ? '' : ' disabled') + '>'
      + '<option value="">' + (evt && evt.category ? '-- Select --' : '-- Select category first --') + '</option>'
      + (subcatOptions || '')
      + '</select></div>'
      + '</div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Website</label><input id="evt-website" class="modal-input" placeholder="example.com" value="' + esc(evt ? evt.website || '' : '') + '" /></div>'
      + '<div style="flex:1;"><label>Phone</label><input id="evt-phone" class="modal-input" value="' + esc(evt ? evt.phone || '' : '') + '" /></div>'
      + '</div>'

      + '<div class="form-row">'
      + '<div style="flex:1;"><label>Contact Email</label><input id="evt-contactEmail" type="email" class="modal-input" value="' + esc(evt ? evt.contactEmail || '' : '') + '" /></div>'
      + '<div style="flex:1;"><label>Event Access Type</label><select id="evt-access-type" class="modal-input">' + accessTypeOptions + '</select></div>'
      + '</div>'

      + '<div class="modal-actions" style="margin-top:12px;">'
      + '<button class="btn btn-secondary" onclick="closeModal()">Cancel</button>'
      + '<button class="btn btn-primary" onclick="saveUserEvent()">' + (isEdit ? 'Save Changes' : 'Submit for Review') + '</button>'
      + '</div>'
      + '</div>';

    showModal(html);
    if (typeof lucide !== 'undefined') lucide.createIcons();
  });
}

function userEvtUpdateCities() {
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
  var states = window.GERMAN_STATES || [];
  var stateObj = states.find(function(s) { return s.name === selected; });
  if (!stateObj) {
    citySelect.innerHTML = '<option value="">-- Select state first --</option>';
    return;
  }
  citySelect.innerHTML = '<option value="">-- Select --</option>'
    + stateObj.cities.map(function(c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
}

function userEvtUpdateSubcategories() {
  var catSelect = document.getElementById('evt-category');
  var subSelect = document.getElementById('evt-subcategory');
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

function userEvtPreviewCover(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var preview = document.getElementById('evt-cover-preview');
    if (preview) preview.innerHTML = '<img src="' + ev.target.result + '" style="max-width:200px;max-height:120px;border-radius:6px;object-fit:cover;margin-top:4px;" />';
  };
  reader.readAsDataURL(file);
}

function userEvtPreviewLogo(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(ev) {
    var preview = document.getElementById('evt-logo-preview');
    if (preview) preview.innerHTML = '<img src="' + ev.target.result + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:4px;" />';
  };
  reader.readAsDataURL(file);
}

function userEvtAddPhotos(e) {
  var files = Array.from(e.target.files);
  if (!files.length) return;
  files.forEach(function(f) { _usrEvtPendingPhotos.push(f); });
  userEvtRenderPhotoPreview();
  e.target.value = '';
}

function userEvtRenderPhotoPreview() {
  var preview = document.getElementById('evt-photos-preview');
  if (!preview) return;
  var hidden = document.getElementById('evt-photos-hidden');
  var existingUrls = hidden ? hidden.value.split(',').map(function(s) { return s.trim(); }).filter(Boolean) : [];
  var html = existingUrls.map(function(url) {
    var removed = _usrEvtRemovedPhotos.indexOf(url) !== -1;
    if (removed) return '';
    return '<div style="position:relative;display:inline-block;">'
      + '<img src="' + esc(url) + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />'
      + '<span onclick="userEvtRemovePhoto(\'' + esc(url) + '\')" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;cursor:pointer;">&times;</span>'
      + '</div>';
  }).join('');
  _usrEvtPendingPhotos.forEach(function(file, i) {
    var url = URL.createObjectURL(file);
    html += '<div style="position:relative;display:inline-block;">'
      + '<img src="' + url + '" style="width:60px;height:60px;border-radius:4px;object-fit:cover;" />'
      + '<span onclick="userEvtRemovePendingPhoto(' + i + ')" style="position:absolute;top:-4px;right:-4px;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;text-align:center;cursor:pointer;">&times;</span>'
      + '</div>';
  });
  preview.innerHTML = html;
}

function userEvtRemovePhoto(url) {
  _usrEvtRemovedPhotos.push(url);
  userEvtRenderPhotoPreview();
}

function userEvtRemovePendingPhoto(index) {
  _usrEvtPendingPhotos.splice(index, 1);
  userEvtRenderPhotoPreview();
}

// Modal helpers (available via admin-core on admin.php, defined here for dashboard)
function showModal(html) {
  var existing = document.getElementById('modal-overlay');
  if (existing) existing.remove();
  var overlay = document.createElement('div');
  overlay.id = 'modal-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:10000;padding:16px;';
  var box = document.createElement('div');
  box.style.cssText = 'background:var(--surface,#1e1e26);border:1px solid var(--border,#2a2a38);border-radius:16px;max-width:740px;width:100%;max-height:90vh;overflow-y:auto;padding:24px;';
  box.innerHTML = html;
  overlay.appendChild(box);
  overlay.addEventListener('click', function(e) { if (e.target === overlay) closeModal(); });
  document.body.appendChild(overlay);
}
function closeModal() {
  var el = document.getElementById('modal-overlay');
  if (el) el.remove();
}

async function geocodeAddress(address) {
  if (!address) return { latitude: null, longitude: null };
  try {
    var url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(address) + '&format=json&limit=1';
    var r = await fetch(url, { headers: { 'Accept-Language': 'de', 'User-Agent': 'HalalMap/1.0' } });
    var data = await r.json();
    if (Array.isArray(data) && data.length > 0) {
      return { latitude: parseFloat(data[0].lat), longitude: parseFloat(data[0].lon) };
    }
  } catch (e) { console.warn('Geocoding failed:', e); }
  return { latitude: null, longitude: null };
}

async function userEvtUploadImage(file) {
  var fd = new FormData();
  fd.append('image', file);
  var r = await secureFetch(API + 'upload-event-image.php', { method: 'POST', body: fd });
  var d = await r.json();
  if (!d.success) throw new Error(d.error || 'Upload failed');
  return d.path;
}

async function saveUserEvent() {
  var bizId = getEventBusinessId();
  if (!bizId) { alert('Please select a business.'); return; }
  var title = document.getElementById('evt-title').value.trim();
  if (!title) { alert('Event title is required.'); return; }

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
  if (!city) { alert('City is required.'); return; }

  if (state) {
    var stateObj = (window.GERMAN_STATES || []).find(function(s) { return s.name === state; });
    if (stateObj && !stateObj.cities.some(function(c) { return c === city; })) {
      alert('"' + city + '" is not a valid city for ' + state + '.');
      return;
    }
  }

  // Upload cover
  var coverFile = document.getElementById('evt-cover-file')?.files?.[0];
  var thumbnail_image_url = document.getElementById('evt-thumbnail_image_url')?.value || null;
  if (coverFile) {
    try { thumbnail_image_url = await userEvtUploadImage(coverFile); }
    catch (e) { alert('Cover upload failed: ' + e.message); return; }
  }

  // Upload logo
  var logoFile = document.getElementById('evt-logo-file')?.files?.[0];
  var logo = document.getElementById('evt-logo-hidden')?.value || null;
  if (logoFile) {
    try { logo = await userEvtUploadImage(logoFile); }
    catch (e) { alert('Logo upload failed: ' + e.message); return; }
  }

  // Upload photos
  var existingPhotos = document.getElementById('evt-photos-hidden')?.value || '';
  var photos = existingPhotos ? existingPhotos.split(',').map(function(s) { return s.trim(); }).filter(Boolean) : [];
  photos = photos.filter(function(url) { return _usrEvtRemovedPhotos.indexOf(url) === -1; });
  for (var i = 0; i < _usrEvtPendingPhotos.length; i++) {
    try {
      var path = await userEvtUploadImage(_usrEvtPendingPhotos[i]);
      photos.push(path);
    } catch (e) { console.warn('Photo upload failed:', e); }
  }
  _usrEvtPendingPhotos = [];
  _usrEvtRemovedPhotos = [];

  var website = document.getElementById('evt-website').value.trim();
  if (website && !website.startsWith('http://') && !website.startsWith('https://')) website = 'https://' + website;

  // Geocode after all uploads succeed (so coords are always sent to the API)
  var fullAddress = [address, postalCode, city, state].filter(Boolean).join(', ');
  var coords = await geocodeAddress(fullAddress || city || state);

  var data = {
    business_id: bizId,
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
    event_access_type: document.getElementById('evt-access-type').value
  };

  try {
    var r = await secureFetch(API + 'events.php', {
      method: editingUserEventId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingUserEventId ? Object.assign(data, { id: editingUserEventId }) : data)
    });
    var d = await r.json();
    if (d.success) {
      editingUserEventId = null;
      closeModal();
      loadUserEvents();
    } else {
      alert(d.error || 'Submit failed');
    }
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function deleteUserEvent(id) {
  if (!confirm('Delete this event request?')) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id })
    });
    var d = await r.json();
    if (d.success) loadUserEvents();
    else alert(d.error || 'Delete failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}

async function requestEventDeletion(id) {
  if (!confirm('Request deletion of this event? An admin will review your request.')) return;
  try {
    var r = await secureFetch(API + 'events.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, deletion_requested: true })
    });
    var d = await r.json();
    if (d.success) loadUserEvents();
    else alert(d.error || 'Request failed');
  } catch (e) { alert('Error: ' + (e.message || 'unknown')); }
}
