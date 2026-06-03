'use strict';

// ====== Jobs Drawer ======
var allJobs = [];
let jobsDrawerOpen = false;
let jobsLoaded = false;

async function loadJobs() {
  try {
    const r = await fetch('api/jobs.php?_t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw new Error('API failed');
    allJobs = await r.json();
    if (!Array.isArray(allJobs)) allJobs = [];
  } catch (e) {
    console.warn('loadJobs API error:', e);
    try {
      const r = await fetch('data/jobs.json?_t=' + Date.now(), {cache: 'no-store'});
      allJobs = await r.json();
      if (!Array.isArray(allJobs)) allJobs = [];
    } catch (fallbackErr) { console.warn('loadJobs fallback error:', fallbackErr); allJobs = []; }
  }
  jobsLoaded = true;
  populateJobsFilters();
  renderJobs();
}

function toggleJobsDrawer() {
  const drawer = document.getElementById('jobs-drawer');
  if (!drawer) return;
  const wasOpen = drawer.classList.contains('jd-open');
  if (wasOpen) {
    drawer.classList.remove('jd-open');
    jobsDrawerOpen = false;
  } else {
    if (!hasLocationSelected()) {
      _pendingDrawerAction = toggleJobsDrawer;
      showLocationPopup();
      return;
    }
    closeAllDrawers();
    drawer.classList.remove('jd-hidden');
    drawer.classList.add('jd-open');
    jobsDrawerOpen = true;
    // Always fetch fresh data when opening the drawer
    loadJobs();
  }
}

function closeJobsDrawer() {
  const drawer = document.getElementById('jobs-drawer');
  if (drawer) { drawer.classList.remove('jd-open'); }
  jobsDrawerOpen = false;
}

function filterJobs() {
  renderJobs();
}

// Preload jobs on page load
document.addEventListener('DOMContentLoaded', loadJobs);

function renderJobs() {
  const body = document.getElementById('jd-body');
  if (!body) { console.warn('renderJobs: jd-body not found'); return; }

  const q = (document.getElementById('jd-search')?.value || '').toLowerCase().trim();
  const typeFilter = document.getElementById('jd-type-filter')?.value || 'all';
  const timeFilter = document.getElementById('jd-sort-filter')?.value || 'all';
  const catF = document.getElementById('jd-cat-filter');
  const selCat = catF ? catF.value : 'all';
  const subF = document.getElementById('jd-subcat-filter');
  const selSub = subF ? subF.value : 'all';
  const stateF = document.getElementById('jd-state-filter');
  const selState = stateF ? stateF.value : 'all';
  const cityF = document.getElementById('jd-city-filter');
  const selCity = cityF ? cityF.value : 'all';

  if (!allJobs || !Array.isArray(allJobs) || allJobs.length === 0) {
    body.innerHTML = '<div class="jd-empty">' + (LANG === 'de' ? 'Keine Jobs verfügbar' : 'No jobs available') + '</div>';
    return;
  }

  const now = Date.now();
  const timeLimits = { day: 86400000, week: 604800000, month: 2592000000 };

  let filtered = allJobs.filter(j => {
    if (j.status !== 'active') return false;
    if (q) {
      const searchStr = [j.title, j.businessName, j.location, j.category, j.description, j.city, j.state].filter(Boolean).join(' ').toLowerCase();
      if (!searchStr.includes(q)) return false;
    }
    if (selCat !== 'all' && (j.category || '') !== selCat) return false;
    if (selSub !== 'all' && (j.subcategory || '') !== selSub) return false;
    if (selState !== 'all' && (j.state || '') !== selState) return false;
    if (selCity !== 'all' && (j.city || '') !== selCity && (j.location || '') !== selCity) return false;
    if (typeFilter !== 'all' && j.employmentType !== typeFilter) return false;
    if (timeFilter !== 'all') {
      const age = now - new Date(j.createdAt || 0).getTime();
      if (age > (timeLimits[timeFilter] || 0)) return false;
    }
    // City/location filter
    let cf = document.getElementById('city-filter');
    let mainCity = cf ? cf.value : 'all';
    let selCoords = getSelectedCoords();
    if (mainCity && mainCity !== 'all') {
      if (j.location === mainCity || j.city === mainCity || (j.location && j.location.toLowerCase() === mainCity.toLowerCase()) || (j.city && j.city.toLowerCase() === mainCity.toLowerCase())) {
        return true;
      }
      // Try radius-based via businessId
      var biz = allBusinesses.find(function(b) { return b.id === j.businessId; });
      if (biz && biz.latitude && biz.longitude && selCoords) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz.latitude), parseFloat(biz.longitude));
        if (d <= RADIUS_KM) return true;
      }
      return false;
    }
    if (selCoords) {
      var biz2 = allBusinesses.find(function(b) { return b.id === j.businessId; });
      if (biz2 && biz2.latitude && biz2.longitude) {
        var d2 = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz2.latitude), parseFloat(biz2.longitude));
        if (d2 <= RADIUS_KM) return true;
      }
      var locForCoords = j.location || j.city;
      if (locForCoords) {
        var cityCoords = CITY_COORDS[locForCoords] || CITY_COORDS[Object.keys(CITY_COORDS).find(function(k) { return k.toLowerCase() === locForCoords.toLowerCase(); })];
        if (cityCoords) {
          var d3 = getDistance(selCoords.lat, selCoords.lng, cityCoords[1], cityCoords[0]);
          if (d3 <= RADIUS_KM) return true;
        }
      }
      return false;
    }
    return true;
  });

  // Sort newest first
  filtered.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  if (filtered.length === 0) {
    body.innerHTML = '<div class="jd-empty">' + (LANG === 'de' ? 'Keine Jobs gefunden' : 'No jobs found') + '</div>';
    return;
  }

  const typeLabels = {
    'full-time': LANG === 'de' ? 'Vollzeit' : 'Full-Time',
    'part-time': LANG === 'de' ? 'Teilzeit' : 'Part-Time',
    'internship': LANG === 'de' ? 'Praktikum' : 'Internship',
    'minijob': 'Minijob',
    'freelance': 'Freelance',
    'volunteer': LANG === 'de' ? 'Ehrenamt' : 'Volunteer'
  };

  body.innerHTML = filtered.map(j => {
    const catRaw = j.category || '';
    const catInfo = getCategoryInfo(catRaw);
    const cat = catInfo ? catInfo.label : catRaw;

    const jBiz = allBusinesses.find(b => b.id === j.businessId);
    const jThumb = jBiz?.thumbnail_image_url || jBiz?.image || '';
    const jCatInfo = jBiz ? getCategoryInfo(jBiz.category) : null;
    const jCatIcon = jCatInfo?.icon || '💼';
    const jCardTop = jThumb
      ? '<div class="jd-card-top" style="background-image:url(' + jThumb + ');background-size:cover;background-position:center;"></div>'
      : '<div class="jd-card-top" style="font-size:28px;">' + jCatIcon + '</div>';
      var locStr = j.location || j.city || '';
      if (j.state && locStr) locStr += ', ' + j.state;
      else if (j.state) locStr = j.state;
      return '<div class="jd-card" onclick="openJobDetails(\'' + j.id + '\')">'
      + jCardTop
      + '<div class="jd-card-body">'
      + '<div class="jd-card-cat" style="color:' + (catInfo?.color || '#a855f7') + ';display:flex;align-items:center;justify-content:space-between;">' + '<span>' + (catInfo?.icon ? catInfo.icon.replace(/color:[^;]+;/, 'color:#a855f7;') : '') + ' ' + escHtml(cat) + '</span>' + (j.featured ? '<span class="jd-featured-badge" style="font-size:10px;flex-shrink:0;">⭐ Featured</span>' : '') + '</div>'
      + '<div class="jd-card-title">' + escHtml(j.title) + '</div>'
      + '<div class="jd-card-company">' + escHtml(j.businessName) + '</div>'
      + '<div class="jd-card-meta">'
      + '<span>📍 ' + escHtml(locStr) + '</span>'
      + (j.subcategory ? '<span> | 📂 ' + escHtml(j.subcategory) + '</span>' : '')
      + '<span> | 💼 ' + (typeLabels[j.employmentType] || j.employmentType) + '</span>'
      + '</div>'
      + (j.description ? '<div class="jd-card-desc">' + escHtml(j.description) + '</div>' : '')
      + '<div class="jd-card-actions">'
      + '<button class="jd-card-btn jd-apply-btn" onclick="event.stopPropagation();applyToJob(\'' + j.id + '\')">' + (LANG === 'de' ? 'Bewerben' : 'Apply') + '</button>'
      + '<button class="jd-card-btn" onclick="event.stopPropagation();openJobDetails(\'' + j.id + '\')">' + (LANG === 'de' ? 'Details' : 'Details') + '</button>'
      + '</div>'
      + '</div>'
      + '</div>';
  }).join('');
}

function openJobDetails(jobId) {
  console.log('openJobDetails called with:', jobId);
  try {
  const job = allJobs.find(j => j.id === jobId);
  if (!job) { console.warn('Job not found:', jobId, 'allJobs length:', allJobs ? allJobs.length : 'undefined'); return; }
  closeJobsDrawer();
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay) { console.warn('video-popup-overlay not found'); return; }
  if (!content) { console.warn('video-popup-content not found'); return; }

  const typeLabels = {
    'full-time': LANG === 'de' ? 'Vollzeit' : 'Full-Time',
    'part-time': LANG === 'de' ? 'Teilzeit' : 'Part-Time',
    'internship': LANG === 'de' ? 'Praktikum' : 'Internship',
    'minijob': 'Minijob',
    'freelance': 'Freelance',
    'volunteer': LANG === 'de' ? 'Ehrenamt' : 'Volunteer'
  };

  const jBiz2 = Array.isArray(allBusinesses) ? allBusinesses.find(b => b.id === job.businessId) : null;
  const bizLogo = jBiz2?.logo || '';
  const bizName = jBiz2?.name || job.businessName || '';
  const jCatInfo2 = jBiz2 ? (typeof getCategoryInfo === 'function' ? getCategoryInfo(jBiz2.category) : null) : null;
  const jCatIcon2 = jCatInfo2?.icon || '💼';
  const jCatRaw = job.category || '';
  const jCatInfo3 = typeof getCategoryInfo === 'function' ? getCategoryInfo(jCatRaw) : null;
  const jCatLabel = jCatInfo3 ? jCatInfo3.label : jCatRaw;
  const logoHtml = bizLogo
    ? '<img src="' + bizLogo + '" style="width:48px;height:48px;border-radius:10px;object-fit:contain;border:1px solid var(--glass-border);background:var(--input-bg);flex-shrink:0;" />'
    : '<div style="width:48px;height:48px;border-radius:10px;background:var(--input-bg);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">' + jCatIcon2 + '</div>';
  content.innerHTML = ''
    + '<button class="halal-sb-close" onclick="document.getElementById(\'video-popup-overlay\').classList.remove(\'show\')" style="position:absolute;top:18px;right:20px;"><i data-lucide="x" style="width:18px;height:18px;"></i></button>'
    + '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">'
    + logoHtml
    + '<div style="flex:1;min-width:0;">'
    + '<div class="vp-cat" style="color:var(--accent);">' + escHtml(jCatLabel) + (job.featured ? ' <span class="jd-featured-badge" style="font-size:10px;">⭐ Featured</span>' : '') + '</div>'
    + '<div class="vp-name" style="font-size:18px;">' + escHtml(job.title) + '</div>'
    + '<div style="font-size:13px;color:var(--accent);font-weight:600;margin-top:1px;">' + escHtml(bizName) + '</div>'
    + '</div>'
    + '</div>'
    + '<div class="jd-card-meta" style="margin-bottom:14px;">'
    + '<span>📍 ' + escHtml(job.location || job.city || '') + (job.state ? ', ' + escHtml(job.state) : '') + '</span>'
    + '<span> | 💼 ' + (typeLabels[job.employmentType] || job.employmentType) + '</span>'
    + (job.subcategory ? '<span> | 📂 ' + escHtml(job.subcategory) + '</span>' : '')
    + '</div>'
    + (job.description ? '<div class="vp-desc" style="white-space:pre-line;">' + escHtml(job.description) + '</div>' : '')
    + '<div style="border-top:1px solid var(--glass-border);margin:14px 0;"></div>'
    + '<div style="display:flex;gap:12px;flex-wrap:wrap;">'
    + '<button class="vp-route-btn" onclick="applyToJob(\'' + job.id + '\')">'
    + '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg> '
    + (LANG === 'de' ? 'Bewerben' : 'Apply')
    + '</button>'
    + '</div>';

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');
  console.log('openJobDetails: popup shown for', jobId);
  } catch (e) { console.error('openJobDetails error:', e); }
}

function applyToJob(jobId) {
  const job = allJobs.find(j => j.id === jobId);
  if (!job) return;
  showApplicationForm(job);
}

function closeApplicationForm() {
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (overlay) overlay.classList.remove('show');
  if (content) content.innerHTML = '';
}

function showApplicationForm(job) {
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay || !content) return;

  const isDe = LANG === 'de';

  content.innerHTML = '<div style="max-width:540px;margin:0 auto;">'
    + '<div style="font-size:18px;font-weight:700;margin-bottom:4px;display:flex;align-items:center;gap:8px;">'
    + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>'
    + escHtml(isDe ? 'Bewerbung' : 'Application') + '</div>'
    + '<div style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">'
    + escHtml(job.title) + ' — ' + escHtml(job.businessName) + '</div>'
    + '<form id="application-form" style="display:flex;flex-direction:column;gap:10px;" onsubmit="submitApplication(event)">'
    + '<input type="hidden" name="jobId" value="' + escHtml(job.id) + '">'
    + '<input type="hidden" name="jobTitle" value="' + escHtml(job.title) + '">'
    + '<input type="hidden" name="businessId" value="' + escHtml(job.businessId || '') + '">'
    + '<input type="hidden" name="businessOwnerEmail" value="' + escHtml(job.businessOwnerEmail || '') + '">'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Vollständiger Name *' : 'Full Name *') + '</label><input type="text" name="applicantName" class="af-input" required placeholder="' + escHtml(isDe ? 'Max Mustermann' : 'John Doe') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'E-Mail *' : 'Email *') + '</label><input type="email" name="applicantEmail" class="af-input" required placeholder="max@example.com"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Telefon' : 'Phone') + '</label><input type="tel" name="applicantPhone" class="af-input" placeholder="+49 123 456789"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Stadt / Ort' : 'City / Location') + '</label><input type="text" name="applicantCity" class="af-input" placeholder="' + escHtml(isDe ? 'Hannover' : 'Berlin') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Berufsbezeichnung' : 'Job Title / Profession') + '</label><input type="text" name="applicantJobTitle" class="af-input" placeholder="' + escHtml(isDe ? 'Koch, Verkäufer, ...' : 'Chef, Salesperson, ...') + '"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Berufserfahrung (Jahre)' : 'Years of Experience') + '</label><input type="text" name="yearsExperience" class="af-input" placeholder="2"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Fähigkeiten' : 'Skills') + '</label><textarea name="skills" class="af-input af-ta" rows="2" placeholder="' + escHtml(isDe ? 'Teamarbeit, Kundenservice, ...' : 'Teamwork, Customer Service, ...') + '"></textarea></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Kurze Nachricht' : 'Short Cover Message') + '</label><textarea name="coverMessage" class="af-input af-ta" rows="3" placeholder="' + escHtml(isDe ? 'Warum möchtest du dich bewerben?' : 'Why do you want to apply?') + '"></textarea></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Lebenslauf (PDF, DOC, PNG, JPG)' : 'CV / Resume (PDF, DOC, PNG, JPG)') + ' <span style="color:var(--text-secondary);font-size:11px;">' + escHtml(isDe ? '(optional)' : '(optional)') + '</span></label><input type="file" name="cvFile" class="af-input" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"></div></div>'
    + '<div class="af-row"><div class="af-field"><label class="af-label">' + escHtml(isDe ? 'Portfolio / Webseite' : 'Portfolio / Website Link') + ' <span style="color:var(--text-secondary);font-size:11px;">' + escHtml(isDe ? '(optional)' : '(optional)') + '</span></label><input type="text" name="portfolioUrl" class="af-input" placeholder="www.example.com"></div></div>'
    + '<div style="display:flex;gap:8px;margin-top:6px;">'
    + '<button type="submit" id="app-submit-btn" style="flex:1;padding:12px;background:var(--accent);color:#000;border:none;border-radius:12px;font-weight:700;font-size:14px;cursor:pointer;">' + escHtml(isDe ? 'Bewerbung absenden' : 'Submit Application') + '</button>'
    + '</div>'
    + '<div id="app-status" style="font-size:12px;text-align:center;color:var(--text-secondary);"></div>'
    + '</form></div>';

  closeJobsDrawer();
  overlay.classList.add('show');
}

async function submitApplication(e) {
  e.preventDefault();
  const form = document.getElementById('application-form');
  const submitBtn = document.getElementById('app-submit-btn');
  const statusEl = document.getElementById('app-status');
  if (!form || !submitBtn) return;

  const isDe = LANG === 'de';
  submitBtn.disabled = true;
  submitBtn.textContent = isDe ? 'Wird gesendet...' : 'Sending...';
  statusEl.textContent = '';

  try {
    // Upload CV first if selected
    const fileInput = form.querySelector('input[name="cvFile"]');
    let cvPath = '';
    if (fileInput && fileInput.files && fileInput.files[0]) {
      const fd = new FormData();
      fd.append('cv', fileInput.files[0]);
      const uploadR = await fetch('api/upload-cv.php', { method: 'POST', body: fd });
      if (!uploadR.ok) {
        const txt = await uploadR.text();
        throw new Error('CV upload failed: HTTP ' + uploadR.status + ' ' + txt.slice(0, 200));
      }
      const uploadData = await uploadR.json();
      if (uploadData.success) {
        cvPath = uploadData.path;
      } else {
        statusEl.textContent = isDe ? 'CV Upload fehlgeschlagen' : 'CV upload failed';
        submitBtn.disabled = false;
        submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
        return;
      }
    }

    // Gather form data
    const data = {
      jobId: form.querySelector('input[name="jobId"]').value,
      jobTitle: form.querySelector('input[name="jobTitle"]').value,
      businessId: form.querySelector('input[name="businessId"]').value,
      businessOwnerEmail: form.querySelector('input[name="businessOwnerEmail"]').value,
      applicantName: form.querySelector('input[name="applicantName"]').value.trim(),
      applicantEmail: form.querySelector('input[name="applicantEmail"]').value.trim(),
      applicantPhone: form.querySelector('input[name="applicantPhone"]').value.trim(),
      applicantCity: form.querySelector('input[name="applicantCity"]').value.trim(),
      applicantJobTitle: form.querySelector('input[name="applicantJobTitle"]').value.trim(),
      yearsExperience: form.querySelector('input[name="yearsExperience"]').value.trim(),
      skills: form.querySelector('textarea[name="skills"]').value.trim(),
      coverMessage: form.querySelector('textarea[name="coverMessage"]').value.trim(),
      portfolioUrl: form.querySelector('input[name="portfolioUrl"]').value.trim(),
      cvFilePath: cvPath
    };

    const csrfRes = await fetch('api/auth.php?action=csrf');
    const csrfData = await csrfRes.json();
    const csrfToken = csrfData.csrf_token || '';

    const r = await fetch('api/applications.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify(data)
    });

    if (!r.ok) {
      const text = await r.text();
      let msg;
      try { const j = JSON.parse(text); msg = j.error || text; } catch { msg = text; }
      statusEl.innerHTML = '<span style="color:#ef4444;font-weight:600;">' + escHtml(msg) + '</span>';
      submitBtn.disabled = false;
      submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
      return;
    }
    const result = await r.json();

    if (result.success) {
      statusEl.innerHTML = '<span style="color:#22c55e;font-weight:600;">' + (isDe ? '✓ Bewerbung erfolgreich gesendet!' : '✓ Application submitted successfully!') + '</span>';
      submitBtn.textContent = isDe ? 'Gesendet ✓' : 'Sent ✓';
      setTimeout(() => closeApplicationForm(), 2500);
    } else {
      statusEl.textContent = result.error || (isDe ? 'Fehler beim Senden' : 'Error submitting');
      submitBtn.disabled = false;
      submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
    }
  } catch (err) {
    console.error('Application submit error:', err);
    statusEl.textContent = (isDe ? 'Fehler: ' : 'Error: ') + (err.message || err);
    submitBtn.disabled = false;
    submitBtn.textContent = isDe ? 'Bewerbung absenden' : 'Submit Application';
  }
}

function populateJobsFilters() {
  var catFilter = document.getElementById('jd-cat-filter');
  if (!catFilter) return;
  var cats = (Array.isArray(window._customCategories) && window._customCategories.length > 0)
    ? window._customCategories
    : (typeof CATEGORIES !== 'undefined' ? CATEGORIES : null);
  if (!cats) return;
  catFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('cat_all') : 'All Categories') + '</option>';
  cats.forEach(function(c) {
    var opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = (typeof CAT_LABELS !== 'undefined' && CAT_LABELS[c.id]) ? CAT_LABELS[c.id] : (c.label || c.id);
    catFilter.appendChild(opt);
  });
}

// Wire subcategory filter for jobs drawer
function wireJobsSubcategoryFilter() {
  var catFilter = document.getElementById('jd-cat-filter');
  var subFilter = document.getElementById('jd-subcat-filter');
  if (!catFilter || !subFilter) return;
  catFilter.addEventListener('change', function() {
    var catId = catFilter.value;
    if (catId === 'all') {
      subFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('subcat_all') : 'Subcategory') + '</option>';
      subFilter.disabled = true;
      filterJobs();
      return;
    }
    var catInfo = typeof getCategoryInfo === 'function' ? getCategoryInfo(catId) : null;
    var subs = catInfo ? catInfo.subcategories || [] : [];
    if (!subs.length) {
      subFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('subcat_all') : 'Subcategory') + '</option>';
      subFilter.disabled = true;
    } else {
      subFilter.disabled = false;
      subFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('subcat_all') : 'Subcategory') + '</option>'
        + subs.map(function(s) { return '<option value="' + escHtml(s) + '">' + escHtml(s) + '</option>'; }).join('');
    }
    filterJobs();
  });
  subFilter.addEventListener('change', filterJobs);
}

// Init jobs drawer filters on DOMContentLoaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() {
    wireJobsSubcategoryFilter();
  });
} else {
  wireJobsSubcategoryFilter();
}
