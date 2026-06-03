'use strict';

var AD_STATES = [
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

function populateAdState() {
  var sel = $('ad-target-state');
  if (!sel) return;
  sel.innerHTML = '<option value="">Select state...</option>'
    + AD_STATES.map(function(s) { return '<option value="' + esc(s.name) + '">' + esc(s.name) + '</option>'; }).join('');
}

function populateAdCities() {
  var stateSel = $('ad-target-state');
  var citySel = $('ad-target-city');
  if (!stateSel || !citySel) return;
  var selectedState = stateSel.value;
  citySel.innerHTML = '<option value="">Select city...</option>';
  if (!selectedState) return;
  var state = AD_STATES.find(function(s) { return s.name === selectedState; });
  if (state) {
    state.cities.forEach(function(c) {
      citySel.innerHTML += '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    });
  }
}

// === Ad Requests ===
function populateAdCategories() {
  const sel = $('ad-target-category');
  if (!sel) return;
  const cats = window._cachedCategories || [];
  sel.innerHTML = '<option value="">All categories</option>'
    + cats.map(c => '<option value="' + c.id + '">' + esc(c.label) + '</option>').join('');
}

async function loadAdCategoriesOnce() {
  if (window._cachedCategories) return;
  await loadCategoriesOnce();
}

var editingAdReqId = null;

async function loadAdRequests() {
  await loadAdCategoriesOnce();
  populateAdCategories();
  populateAdState();
  const tbody = $('ad-table-body');
  const empty = $('ad-empty');
  try {
    const r = await fetch(API + 'ad-requests.php');
    const requests = await r.json();
    if (!requests.length) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    tbody.innerHTML = requests.sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).map(r => {
      const statusLabel = {pending:'Pending', approved:'Approved', rejected:'Rejected', active:'Active', expired:'Expired'}[r.status] || r.status;
      const badgeClass = {pending:'badge-yellow', approved:'badge-blue', rejected:'badge-red', active:'badge-green', expired:'badge-gray'}[r.status] || 'badge-gray';
      var editBtn = r.status === 'pending'
        ? '<button class="btn btn-sm" onclick="editAdRequest(\'' + r.id + '\')">Edit</button>'
        : '';
      var deleteBtn = r.status === 'rejected'
        ? '<button class="btn btn-sm btn-danger" onclick="deleteAdRequest(\'' + r.id + '\')">Delete</button>'
        : (r.status === 'approved' || r.status === 'active')
        ? (r.deletion_requested
          ? '<span style="font-size:11px;color:var(--amber);">Deletion requested</span>'
          : '<button class="btn btn-sm btn-warning" onclick="requestAdDeletion(\'' + r.id + '\')">Request Deletion</button>')
        : '';
      return '<tr><td>' + esc(r.title || '-') + '</td>'
        + '<td>' + esc(r.business_name || '-') + '</td>'
        + '<td>' + esc(r.target_city || '-') + '</td>'
        + '<td>' + esc(r.target_category || '-') + '</td>'
        + '<td>' + formatDate(r.start_date) + '</td>'
        + '<td>' + formatDate(r.end_date) + '</td>'
        + '<td><span class="badge ' + badgeClass + '">' + statusLabel + '</span></td>'
        + '<td>' + formatDate(r.created_at) + '</td>'
        + '<td>' + editBtn + ' ' + deleteBtn + '</td></tr>';
    }).join('');
  } catch {
    tbody.innerHTML = '';
    empty.style.display = 'block';
  }
}

function editAdRequest(id) {
  fetch(API + 'ad-requests.php').then(function(r){ return r.json(); }).then(function(requests){
    var req = requests.find(function(x){ return x.id === id; });
    if (!req) return;
    editingAdReqId = id;
    $('ad-business-name').value = req.business_name || '';
    $('ad-campaign-title').value = req.title || '';
    $('ad-campaign-desc').value = req.description || '';
    $('ad-target-state').value = req.target_state || '';
    populateAdCities();
    $('ad-target-city').value = req.target_city || '';
    $('ad-target-category').value = req.target_category || '';
    $('ad-start-date').value = req.start_date || '';
    $('ad-end-date').value = req.end_date || '';
    $('ad-budget').value = req.budget || '';
    $('ad-notes').value = req.notes || '';
    $('ad-submit-btn').textContent = 'Update Request';
    $('ad-request-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function cancelAdEdit() {
  editingAdReqId = null;
  $('ad-request-form').reset();
  $('ad-submit-btn').textContent = 'Submit Request';
}

async function handleAdRequestSubmit(e) {
  e.preventDefault();
  const errEl = $('ad-form-error');
  const successEl = $('ad-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const title = $('ad-campaign-title').value.trim();
  if (!title) { errEl.textContent = 'Campaign title is required.'; errEl.style.display = 'block'; return; }

  var dataObj = {
    business_name: $('ad-business-name').value.trim(),
    title: title,
    description: $('ad-campaign-desc').value.trim(),
    target_state: $('ad-target-state').value,
    target_city: $('ad-target-city').value,
    target_category: $('ad-target-category').value,
    start_date: $('ad-start-date').value,
    end_date: $('ad-end-date').value,
    budget: $('ad-budget').value.trim(),
    notes: $('ad-notes').value.trim()
  };

  var method = 'POST';
  if (editingAdReqId) {
    dataObj.id = editingAdReqId;
    method = 'PUT';
  }

  var fd = new FormData();
  fd.append('data', JSON.stringify(dataObj));
  var fileInput = $('ad-banner-file');
  if (fileInput && fileInput.files && fileInput.files[0]) {
    fd.append('banner_image', fileInput.files[0]);
  }

  try {
    var r = await secureFetch(API + 'ad-requests.php', {
      method: method, body: fd
    });
    var d = await r.json();
    if (d.success) {
      successEl.textContent = editingAdReqId ? 'Ad request updated!' : 'Ad request submitted! It is pending review by an admin.';
      successEl.style.display = 'block';
      cancelAdEdit();
      $('ad-request-form').reset();
      loadAdRequests();
    } else {
      errEl.textContent = d.error || 'Submit failed';
      errEl.style.display = 'block';
    }
  } catch { errEl.textContent = 'Connection error'; errEl.style.display = 'block'; }
}

async function deleteAdRequest(id) {
  if (!confirm('Delete this rejected ad request?')) return;
  try {
    const r = await fetch(API + 'ad-requests.php', {
      method: 'DELETE',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) {
      loadAdRequests();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch { alert('Connection error'); }
}

async function requestAdDeletion(id) {
  if (!confirm('Request deletion of this ad campaign? An admin will review your request.')) return;
  try {
    const r = await secureFetch(API + 'ad-requests.php', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id, deletion_requested: true})
    });
    const d = await r.json();
    if (d.success) loadAdRequests();
    else alert(d.error || 'Request failed');
  } catch { alert('Connection error'); }
}
