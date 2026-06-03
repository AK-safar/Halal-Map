'use strict';
let reviewCsrfToken = '';
(async () => {
  try { const r = await fetch('api/auth.php?action=csrf'); const d = await r.json(); reviewCsrfToken = d.csrf_token || ''; } catch {}
})();
function renderRewardIcons(count) {
  count = Math.min(Math.max(parseInt(count) || 0, 0), 5);
  if (count === 0) return '';
  const icon = '<div class="icon-award"><svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="6" r="4.5" fill="#fbbf24"/><path d="M5.5 9.5l1 3.2 1.5-1.3 1.5 1.3 1-3.2" fill="#fbbf24"/></svg></div>';
  let html = '';
  for (let i = 0; i < count; i++) html += icon;
  return html;
}

function renderHalalBadge(score, badge) {
  var key, label;
  if (badge && badge.key) { key = badge.key; label = badge.label; }
  else if (score !== undefined && score !== null) { key = halalScoreKey(score); label = score >= 5.0 ? 'Fully Halal Certified' : score >= 3.5 ? 'Mostly Halal Compliant' : score >= 1.0 ? 'Partial Compliance' : 'Non-Compliant'; }
  else return '';
  return '<span class="hc-badge hc-badge-sm hc-badge-' + key + '" style="font-size:11px;">' + label + ' <span style="opacity:0.85;">\u2022 ' + score.toFixed(1).replace(/\.0$/, '') + '/5</span></span>';
}

function halalScoreKey(score) {
  return score >= 5.0 ? 'fully_halal' : score >= 3.5 ? 'mostly_halal' : score >= 1.0 ? 'partial' : 'non_compliant';
}

function renderAdOffer(business) {
  const ad = adData.find(a => a.business_id === business.id && a.status === 'active');
  if (!ad) return '';
  const valid = !ad.endDate || new Date(ad.endDate) >= new Date(new Date().toISOString().slice(0, 10));
  if (!valid) return '';
  const headerLabel = LANG === 'de' ? 'Angebot' : 'Offer';
  const ctaLink = ad.ctaLink || '';
  const safeCta = ctaLink && !/^https?:\/\//i.test(ctaLink) ? 'https://' + ctaLink : ctaLink;
  const ctaBtn = ad.ctaText && safeCta
    ? `<a href="${safeCta}" target="_blank" class="dd-card-btn" style="text-decoration:none;">${escHtml(ad.ctaText)}</a>`
    : '';
  const websiteUrl = ad.website || ad.ctaLink || '';
  const safeUrl = websiteUrl && !/^https?:\/\//i.test(websiteUrl) ? 'https://' + websiteUrl : websiteUrl;
  const websiteBtn = safeUrl
    ? `<a href="${safeUrl}" target="_blank" class="dd-card-btn" style="text-decoration:none;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> ${LANG === 'de' ? 'Webseite' : 'Website'}</a>`
    : '';
  return `<div class="halal-sb-section halal-sb-section-offer">
    <div class="halal-sb-offer-title">${headerLabel} · ${escHtml(ad.title)}</div>
    <div class="halal-sb-offer-card">
      ${ad.bannerImageUrl ? `<img src="${ad.bannerImageUrl}" class="halal-sb-offer-banner" style="width:100%;max-height:120px;object-fit:cover;border-radius:6px;margin-bottom:8px;" />` : ''}
      ${ad.shortDescription ? `<div style="font-size:12px;margin-bottom:6px;">${escHtml(ad.shortDescription)}</div>` : ''}
      ${ad.description ? `<div style="font-size:12px;margin-bottom:6px;">${escHtml(ad.description)}</div>` : ''}
      ${ad.startDate && ad.endDate ? `<div style="font-size:11px;margin-top:6px;opacity:0.85;">${LANG === 'de' ? 'Frist' : 'Date'}: ${ad.startDate} - ${ad.endDate}</div>` : ad.endDate ? `<div style="font-size:11px;margin-top:6px;opacity:0.85;">${LANG === 'de' ? 'Frist' : 'Deadline'}: ${ad.endDate}</div>` : ''}
      ${ctaBtn || websiteBtn ? `<div style="display:flex;gap:6px;margin-top:8px;">${ctaBtn}${websiteBtn}</div>` : ''}
    </div>
  </div>`;
}

async function loadBusinesses() {
  try {
    const res = await fetch('api/businesses.php');
    if (!res.ok) throw new Error('API failed');
    allBusinesses = await res.json();
  } catch {
    try {
      const res = await fetch('data/businesses.json');
      allBusinesses = await res.json();
    } catch (err) { console.error('Failed to load businesses:', err); }
  }
  if (!Array.isArray(allBusinesses)) allBusinesses = [];
  allBusinesses = allBusinesses.filter(b => b.approved !== false);
  allBusinesses.forEach(b => {
    if (!b.address && (b.street || b.city)) b.address = formatAddress(b);
  });
  // Fetch compliance reward counts
  try {
    const cr = await fetch('api/compliance.php?action=all-scores');
    const scores = await cr.json();
    if (Array.isArray(scores)) {
      const scoreMap = {};
      scores.forEach(s => {
        scoreMap[s.business_id] = {
          reward_count: s.reward_count || 0,
          total_score: s.total_score || 0,
          halal_badge: s.halal_badge || { key: 'non_compliant', label: 'Non-Compliant', color: 'red' },
        };
      });
      allBusinesses.forEach(b => {
        const d = scoreMap[b.id];
        if (d) {
          b.reward_count = d.reward_count || 0;
          b.halal_score = d.total_score;
          b.halal_badge = d.halal_badge || null;
        } else {
          b.reward_count = 0;
        }
      });
    }
  } catch {}
  addMarkers(allBusinesses);
  populateCategoryFilter();
  populateSubcategoryFilter();
  populateStateFilter();
  populateCityFilter();
  wireStateCityFilters();
  wireSubcategoryFilters();
  if (typeof populateListFilters === 'function') populateListFilters();
  renderSponsoredCards();
  renderBusinessList();
  fetchWeather();
}

async function loadMosques() {
  try {
    const res = await fetch('api/mosques.php');
    if (!res.ok) throw new Error('Failed to load mosques');
    mosqueData = await res.json();
  } catch {
    try {
      const res = await fetch('data/mosques.json');
      mosqueData = await res.json();
    } catch (err) { console.error('Failed to load mosques:', err); }
  }
  if (!Array.isArray(mosqueData)) mosqueData = [];
}

async function loadAds() {
  try {
    const res = await fetch('api/ads.php');
    if (!res.ok) throw new Error('API failed');
    adData = await res.json();
    if (!Array.isArray(adData)) adData = [];
  } catch {
    try {
      const res = await fetch('data/ads.json');
      adData = await res.json();
    } catch (err) { console.error('Failed to load ads:', err); }
  }
  if (!Array.isArray(adData)) adData = [];
  adData = adData.filter(a => a.status === 'active');
  if (typeof populateAdsFilters === 'function') populateAdsFilters();
  if (typeof populateListFilters === 'function') populateListFilters();
  renderSponsoredCards();
  renderBusinessList();
}

async function loadActiveStories() {
  try {
    const res = await fetch('api/stories.php?type=business');
    const stories = await res.json();
    if (Array.isArray(stories)) {
      businessStories = {};
      stories.forEach(s => {
        if (s.is_active && s.business_id && !businessStories[s.business_id]) {
          businessStories[s.business_id] = s;
        }
      });
    }
  } catch (err) { console.warn('Failed to load business stories:', err); }
  // Re-render markers with story indicators
  if (markers.length > 0) addMarkers(allBusinesses);
  if (eventsLoaded) refreshEventMarkers();
}

function createMosqueMarker(mosque) {
  const el = document.createElement('div');
  el.className = 'mosque-marker';
  el.dataset.mosqueId = mosque.id;
  el.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M18.5 2.5a5.2 5.2 0 010 10.4 5.2 5.2 0 01-5-3.4A5.2 5.2 0 0018.5 2.5z" fill="#22d3ee"/><circle cx="8" cy="5" r="0.8" fill="#22d3ee" opacity="0.45"/><circle cx="11" cy="2.5" r="0.5" fill="#22d3ee" opacity="0.3"/><path d="M13 11l-3.5 3.5h7L13 11z" fill="#22d3ee"/><rect x="4" y="14.5" width="18" height="9" rx="1.5" fill="#22d3ee"/><path d="M11.5 23.5v-3.8a1.5 1.5 0 013 0v3.8" fill="#06b6d4"/><rect x="6.5" y="11.5" width="1.8" height="12" rx="0.7" fill="#22d3ee"/><circle cx="7.4" cy="11" r="1.4" fill="#22d3ee"/><rect x="17.7" y="11.5" width="1.8" height="12" rx="0.7" fill="#22d3ee"/><circle cx="18.6" cy="11" r="1.4" fill="#22d3ee"/><path d="M8 17.5a5 5 0 0110 0" stroke="#06b6d4" stroke-width="0.6" fill="none" opacity="0.35"/></svg>';
  el.title = mosque.name;
  el.addEventListener('click', () => {
    endJourney();
    closeSidebar();
    closeVideoPopup();
    clearRouteLine();
    document.querySelectorAll('.mosque-marker.active').forEach(m => m.classList.remove('active'));
    el.classList.add('active');
    openMosqueSidebar(mosque);
  });
  return el;
}

function addMosqueMarkers() {
  removeMosqueMarkers();
  mosqueData.forEach(m => {
    if (!m.longitude || !m.latitude) return;
    const el = createMosqueMarker(m);
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([m.longitude, m.latitude])
      .addTo(map);
    marker._mosqueId = m.id;
    mosqueMarkers.push(marker);
  });
}

function removeMosqueMarkers() {
  mosqueMarkers.forEach(m => m.remove());
  mosqueMarkers = [];
}

function toggleMosques() {
  mosqueToggleActive = !mosqueToggleActive;
  const btn = document.getElementById('mosque-toggle');
  if (btn) btn.classList.toggle('active', mosqueToggleActive);
  if (mosqueToggleActive) {
    markers.forEach(m => {
      const biz = allBusinesses.find(b => b.id === m._businessId);
      if (biz) m.getElement().style.display = biz.category === 'islamic_orgs' ? '' : 'none';
    });
  } else {
    filterMarkers();
  }
}

function renderMosquePromotions(mosque) {
  const promotions = mosque.promotions || [];
  if (promotions.length === 0) return '';

  const promoIcons = {
    charity: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
    volunteer: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>',
    community: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 00-4-4H9a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    educational: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>'
  };

  const promoLabels = {
    charity: LANG === 'de' ? 'Spendenaktion' : 'Charity',
    volunteer: LANG === 'de' ? 'Freiwilligenarbeit' : 'Volunteer',
    community: LANG === 'de' ? 'Gemeinschaft' : 'Community',
    educational: LANG === 'de' ? 'Bildung' : 'Educational'
  };

  const promoColors = {
    charity: '#f59e0b',
    volunteer: '#22c55e',
    community: '#3b82f6',
    educational: '#a855f7'
  };

  let html = '<div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>';
  html += `<div class="halal-sb-section-title">${LANG === 'de' ? 'Ankündigungen' : 'Announcements'}</div>`;

  promotions.forEach(p => {
    const icon = promoIcons[p.type] || '';
    const label = promoLabels[p.type] || p.type;
    const color = promoColors[p.type] || 'var(--accent)';
    html += `<div style="padding:12px;background:var(--input-bg);border-radius:12px;margin-bottom:10px;border:1px solid var(--glass-border);">`;
    html += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;"><span style="color:${color};">${icon}</span><span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:${color};">${label}</span></div>`;
    html += `<div style="font-weight:600;font-size:13px;color:var(--text-primary);">${escHtml(p.title)}</div>`;
    if (p.description) html += `<div style="font-size:12px;color:var(--text-secondary);margin-top:4px;line-height:1.5;">${escHtml(p.description)}</div>`;
    if (p.url) html += `<a href="${escHtml(p.url)}" target="_blank" style="font-size:12px;color:var(--accent);display:inline-block;margin-top:6px;">${LANG === 'de' ? 'Mehr erfahren' : 'Learn more'} →</a>`;
    html += `</div>`;
  });

  return html;
}

function openMosqueSidebar(mosque) {
  const sidebar = document.getElementById('sidebar');
  const content = document.getElementById('sidebar-content');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !content) return;

  currentDestName = mosque.name;
  const addrHtml = mosque.address || '';

  content.innerHTML = `
    <button id="sidebar-close-btn" class="halal-sb-close" aria-label="Close"><i data-lucide="x" style="width:18px;height:18px;"></i></button>
    <div class="halal-sb-category" style="color:var(--accent);">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="14" height="14" style="margin-right:4px;"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('mosque_category')}
    </div>
    <h2 class="halal-sb-name">${escHtml(mosque.name)}</h2>
    <div class="halal-sb-address">${escHtml(addrHtml)}</div>
    ${mosque.description ? `<p class="halal-sb-desc">${escHtml(mosque.description)}</p>` : ''}
    ${mosque.website ? `<a href="${mosque.website}" target="_blank" class="halal-sb-link">${mosque.website}</a>` : ''}
    ${renderMosquePromotions(mosque)}
    <div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>
    <div class="mosque-prayer-title">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="16" height="16"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('prayer_times')}
    </div>
    <div id="mosque-prayer-times" class="mosque-prayer-times"></div>
    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('origin_title')}</div>
      <div class="halal-sb-origin">
        <div class="halal-sb-origin-row">
          <input type="text" id="origin-input" class="halal-sb-origin-input" placeholder="${__('origin_placeholder')}" />
          <button id="origin-set-btn" class="halal-sb-origin-btn">${__('origin_set')}</button>
          <button id="origin-locate-btn" class="halal-sb-origin-btn icon-btn" title="${__('origin_mine')}"><i data-lucide="map-pin" style="width:14px;height:14px;"></i></button>
        </div>
        <div id="origin-current" class="halal-sb-origin-current"><span class="halal-sb-origin-dot"></span>${__('origin_detecting')}</div>
      </div>
    </div>
    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('directions_title')}</div>
      <div class="halal-sb-modes">
        ${MODES.map(m => `
          <button class="halal-mode-btn" data-mode="${m.id}">
            <i data-lucide="${m.icon}" class="mode-icon" style="width:16px;height:16px;"></i>
            ${m.label}
          </button>
        `).join('')}
      </div>
      <div id="distance-result"></div>
    </div>
  `;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  const closeBtn = document.getElementById('sidebar-close-btn');
  if (closeBtn) closeBtn.onclick = closeSidebar;

  wireOriginInputs(mosque.latitude, mosque.longitude);
  wireModeButtons(mosque.latitude, mosque.longitude);
  renderMosquePrayerTimes();

  sidebar.classList.add('open');
  document.body.classList.add('sidebar-open');
  if (backdrop) backdrop.classList.add('show');

  const searchBar = document.getElementById('search-bar');
  if (searchBar && window.innerWidth <= 640) searchBar.style.zIndex = '1';

  if (map) map.flyTo({ center: [mosque.longitude, mosque.latitude], zoom: 15, duration: 1200 });
}

function setupMosqueToggle() {
  const btn = document.getElementById('mosque-toggle');
  if (!btn) return;
  btn.addEventListener('click', toggleMosques);
}

function getMosquePromotions() {
  return mosqueData.filter(m => m.promotion && m.promotion.type);
}

function getContextualMosqueAds() {
  const promotions = getMosquePromotions();
  if (promotions.length === 0) return [];
  const stateFilter = document.getElementById('state-filter')?.value || 'all';
  const cityFilter = document.getElementById('city-filter')?.value || 'all';
  return promotions.filter(m => {
    if (cityFilter !== 'all' && m.city !== cityFilter) return false;
    if (stateFilter !== 'all') {
      const state = GERMAN_STATES.find(s => s.cities.includes(m.city));
      if (state && state.name !== stateFilter) return false;
    }
    return true;
  });
}

function createMarkerElement(business) {
  const el = document.createElement('div');
  el.className = 'biz-marker';
  el.dataset.businessId = business.id;
  const hasStory = businessStories[business.id] && businessStories[business.id].is_active;
  const isIslamicOrg = business.category === 'islamic_orgs';

  const logoUrl = business.logo || '';
  const hasLogo = !!logoUrl;
  let bodyContent;
  if (isIslamicOrg) {
    el.classList.add('islamic-org');
    const decoSvg = '<svg class="islamic-marker-deco" viewBox="0 0 32 16" width="32" height="16"><path d="M8 14 Q16 2 24 14" fill="none" stroke="#22c55e" stroke-width="1.5" opacity="0.7"/><path d="M22.5 2 Q25.5 0 28.5 3 Q26.5 4 24.5 7 Q23 4 22.5 2Z" fill="#22c55e" opacity="0.85"/></svg>';
    if (hasLogo) {
      bodyContent = decoSvg + `<img src="${escHtml(logoUrl)}" alt="${escHtml(business.name)}" class="biz-marker-img" />`;
    } else {
      bodyContent = decoSvg + '<div class="islamic-marker-default"><svg viewBox="0 0 42 42" width="42" height="42"><path d="M12 36 Q21 8 30 36" fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="1.5"/><rect x="9" y="15" width="3.5" height="23" rx="1" fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="1"/><circle cx="10.75" cy="13" r="2.5" fill="none" stroke="#22c55e" stroke-width="1.2"/><rect x="29.5" y="15" width="3.5" height="23" rx="1" fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="1"/><circle cx="31.25" cy="13" r="2.5" fill="none" stroke="#22c55e" stroke-width="1.2"/><path d="M28 5 Q31.5 2 35 6 Q32.5 7 30.5 10.5 Q29 7 28 5Z" fill="#22c55e" opacity="0.85"/><rect x="6" y="36" width="30" height="3.5" rx="1" fill="rgba(34,197,94,0.25)" stroke="#22c55e" stroke-width="1"/></svg></div>';
    }
  } else {
    bodyContent = hasLogo
      ? `<img src="${escHtml(logoUrl)}" alt="${escHtml(business.name)}" class="biz-marker-img" />`
      : '';
  }

  const badgeHtml = ''; // H+ shown only in popup/sidebar

  const storyRingHtml = hasStory
    ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
    : '';

  el.innerHTML = `
    <div class="biz-marker-label"><span class="biz-marker-name">${escHtml(business.name)}</span>${badgeHtml}</div>
    <div class="biz-marker-body${hasStory ? ' story-active' : ''}">${storyRingHtml}${bodyContent}</div>
  `;
  if (!hasLogo) el.classList.add('no-logo');

  el.title = business.name;

  let longPressTimer = null;
  el.addEventListener('touchstart', () => {
    longPressTimer = setTimeout(() => {
      el.classList.add('long-press');
      longPressTimer = null;
    }, 500);
  }, { passive: true });
  el.addEventListener('touchmove', () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    el.classList.remove('long-press');
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    } else {
      e.preventDefault();
      setTimeout(() => el.classList.remove('long-press'), 2000);
    }
  });

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    endJourney();
    closeSidebar();
    closeVideoPopup();
    clearRouteLine();
    document.querySelectorAll('.biz-marker.active, .flip-marker.active').forEach(m => m.classList.remove('active'));
    el.classList.add('active');
    const story = hasStory ? businessStories[business.id] : null;
    if (story && Array.isArray(story.media_urls) && story.media_urls.length > 0) {
      openStoryViewer(business.id, 'business');
    } else {
      openVideoPopup(business);
    }
  });

  return el;
}

function renderEventInfo(biz) {
  var start = biz.startDate ? new Date(biz.startDate) : null;
  var end = biz.endDate ? new Date(biz.endDate) : null;
  var dateStr = '';
  if (start) {
    dateStr = start.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
    if (end && end.toDateString() !== start.toDateString()) {
      dateStr += ' - ' + end.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
    }
  }
  var timeStr = biz.startTime || '';
  if (timeStr && biz.endTime) timeStr += ' - ' + biz.endTime;
  var html = '<div class="vp-event-info">';
  if (biz.organizer) {
    html += '<div class="vp-event-info-row"><span class="vp-event-info-label">' + (LANG === 'de' ? 'Veranstalter' : 'Organizer') + ':</span><span>' + escHtml(biz.organizer) + '</span></div>';
  }
  if (dateStr) {
    html += '<div class="vp-event-info-row"><span class="vp-event-info-label">' + (LANG === 'de' ? 'Datum' : 'Date') + ':</span><span>\uD83D\uDCC5 ' + escHtml(dateStr) + '</span></div>';
  }
  if (timeStr) {
    html += '<div class="vp-event-info-row"><span class="vp-event-info-label">' + (LANG === 'de' ? 'Zeit' : 'Time') + ':</span><span>\uD83D\uDD50 ' + escHtml(timeStr) + '</span></div>';
  }
  if (biz.website) {
    html += '<div class="vp-event-info-row"><span class="vp-event-info-label">' + (LANG === 'de' ? 'Webseite' : 'Website') + ':</span><span><a href="' + escHtml(biz.website) + '" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:none;">' + escHtml(biz.website) + '</a></span></div>';
  }
  if (biz.event_access_type) {
    var accessLabel = biz.event_access_type === 'free' ? (LANG === 'de' ? 'Kostenlos' : 'Free') : (LANG === 'de' ? 'Bezahlt' : 'Paid');
    html += '<div class="vp-event-info-row"><span class="vp-event-info-label">' + (LANG === 'de' ? 'Zugang' : 'Access') + ':</span><span class="vp-access-badge vp-access-' + biz.event_access_type + '">' + accessLabel + '</span></div>';
  }
  html += '</div>';
  return html;
}

function openVideoPopup(business) {
  if (window.innerWidth <= 640) {
    const bar = document.getElementById('search-bar');
    if (bar) { bar.classList.remove('sb-expanded'); bar.classList.add('sb-collapsed'); bar.style.transform = ''; bar.style.transition = ''; }
  }
  const overlay = document.getElementById('video-popup-overlay');
  const content = document.getElementById('video-popup-content');
  if (!overlay || !content) return;

  const catInfo = getCategoryInfo(business.category);
  const color = catInfo?.color || '#6366f1';
  const label = CAT_LABELS[business.category] || business.category;

  const videoId = getYouTubeId(business.video_url);

  let videoHtml = '';
  if (videoId) {
    videoHtml = `<div class="vp-video-wrap"><iframe src="https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0" allow="autoplay; encrypted-media" allowfullscreen></iframe></div>`;
  } else {
    videoHtml = `<div class="vp-video-placeholder">${__('video_none')}</div>`;
  }

  const hasStory = (businessStories[business.id] && businessStories[business.id].is_active) || (window.eventStories && window.eventStories[business.id]);
  const storyType = businessStories[business.id] && businessStories[business.id].is_active ? 'business' : 'event';
  const logoUrl = business.logo || '';
  const storyRingHtml = hasStory
    ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
    : '';
  const headerHtml = logoUrl
    ? '<div class="vp-header" style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">'
      + '<div class="vp-logo-wrap" style="position:relative;width:64px;height:64px;flex-shrink:0;">'
      + storyRingHtml
      + '<img src="' + escHtml(logoUrl) + '" alt="' + escHtml(business.name) + '" style="width:64px;height:64px;border-radius:50%;object-fit:contain;padding:10px;box-sizing:border-box;border:2px solid var(--glass-border);background:var(--input-bg);position:absolute;top:0;left:0;" />'
      + '</div>'
      + '<div style="flex:1;min-width:0;">'
      + '<div class="vp-cat" style="color:' + color + ';display:flex;align-items:center;gap:4px;">' + (catInfo?.icon || '') + ' ' + label + '</div>'
      + '<div class="vp-name" style="font-size:16px;"><span class="ls-dot' + (businessStories[business.id] ? ' ls-live' : '') + '"></span> ' + business.name + '</div>'
      + '<div class="vp-address" style="font-size:12px;">' + displayAddress(business) + '</div>'
      + '</div>'
      + '</div>'
    : '<div class="vp-cat" style="color:' + color + ';display:flex;align-items:center;gap:4px;">' + (catInfo?.icon || '') + ' ' + label + '</div>'
      + '<div class="vp-name"><span class="ls-dot' + (businessStories[business.id] ? ' ls-live' : '') + '"></span> ' + business.name + '</div>'
      + '<div class="vp-address">' + displayAddress(business) + '</div>';

  content.innerHTML = `
    ${headerHtml}
    ${videoHtml}
    <div id="vp-photo-section" class="vp-photo-section"></div>
    ${business.description ? `<div class="vp-desc">${business.description}</div>` : ''}
    ${business.startDate ? renderEventInfo(business) : ''}
    ${business.halal_reason ? `<div class="vp-halal-reason"><span class="vp-halal-label">${LANG === 'de' ? 'Warum wir Halal sind?' : 'Why We Are Halal?'}</span><p>${escHtml(business.halal_reason)}</p></div>` : ''}
    ${renderAdOffer(business)}
    <div id="vp-meta" class="vp-meta"></div>
    <div style="border-top:1px solid var(--glass-border);margin:12px 0;"></div>
    <button class="vp-route-btn" id="popup-route-btn">
      <i data-lucide="map-pin" style="width:16px;height:16px;"></i>
      ${__('route_show')}
    </button>
  `;

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');
  loadPopupRating(business);
  renderPopupPhotos(business);

  // Logo click → story viewer
  if (hasStory) {
    const logoWrap = content.querySelector('.vp-logo-wrap');
    if (logoWrap) {
      if (storyType === 'event') {
        logoWrap.style.setProperty('--ring-color', '#a855f7');
        logoWrap.style.setProperty('--ring-glow', 'rgba(168,85,247,0.35)');
      }
      logoWrap.style.cursor = 'pointer';
      logoWrap.addEventListener('click', (e) => {
        e.stopPropagation();
        closeVideoPopup();
        openStoryViewer(business.id, storyType);
      });
    }
  }

  const routeBtn = document.getElementById('popup-route-btn');
  if (routeBtn) {
    routeBtn.onclick = () => {
      closeVideoPopup();
      openSidebar(business);
    };
  }
}

function closeVideoPopup() {
  const overlay = document.getElementById('video-popup-overlay');
  if (overlay) overlay.classList.remove('show');
  const content = document.getElementById('video-popup-content');
  if (content) content.innerHTML = '';
  document.querySelectorAll('.halal-marker.active').forEach(m => m.classList.remove('active'));
}

async function loadPopupRating(business) {
  const metaEl = document.getElementById('vp-meta');
  if (!metaEl) return;
  try {
    const [fbRes, revRes] = await Promise.all([
      fetch(`api/business-feedback.php?business_id=${business.id}`),
      fetch(`api/reviews.php?business_id=${business.id}`)
    ]);
    const fbData = await fbRes.json();
    const revData = await revRes.json();
    const fbItems = Array.isArray(fbData) ? fbData : [];
    const revItems = Array.isArray(revData) ? revData : [];
    const all = [...fbItems, ...revItems];

    let starsHtml = '';
    if (all.length > 0) {
      const avg = all.reduce((s, f) => s + (f.rating || 0), 0) / all.length;
      const reviewLabel = LANG === 'de' ? 'Bewertungen' : 'Reviews';
      starsHtml = '<span class="vp-star filled" style="margin-right:2px;">★</span><span style="font-size:11px;font-weight:700;vertical-align:middle;">' + avg.toFixed(1) + '</span><span style="font-size:10px;color:var(--text-muted);margin-left:3px;vertical-align:middle;">' + reviewLabel + '</span>';
    }
    const badgeHtml = business.halal_score > 0
      ? (function(s, badge) {
          var key, label;
          if (badge && badge.key) { key = badge.key; label = badge.label; }
          else { key = halalScoreKey(s); label = s >= 5.0 ? 'Fully Halal Certified' : s >= 3.5 ? 'Mostly Halal Compliant' : s >= 1.0 ? 'Partial Compliance' : 'Non-Compliant'; }
          return '<span class="hc-badge hc-badge-sm hc-badge-' + key + '" style="font-size:11px;">' + label + ' <span style="opacity:0.85;">• ' + s.toFixed(1).replace(/\.0$/, '') + '/5</span></span>';
        })(business.halal_score, business.halal_badge)
      : '';
    const legalHtml = business.business_legal_type
      ? `<span class="vp-legal-type" style="font-size:11px;">${escHtml(business.business_legal_type)}${business.business_legal_type_custom ? ' (' + escHtml(business.business_legal_type_custom) + ')' : ''}</span>`
      : '';
    metaEl.innerHTML = [legalHtml, badgeHtml, starsHtml].filter(Boolean).join(' <span style="color:var(--text-muted);opacity:0.4;">|</span> ');
  } catch {}
}

function renderPopupPhotos(business) {
  const section = document.getElementById('vp-photo-section');
  if (!section) return;
  const photos = business.photos;
  if (!photos || photos.length === 0) { section.innerHTML = ''; return; }
  const items = photos.map((p, i) => {
    const src = p.startsWith('http') ? p : p;
    const escapedSrc = src.replace(/'/g, "\\'");
    return `<div class="vp-photo-item" onclick="handlePhotoClick('${escapedSrc}')" onmouseenter="showPhotoTooltip(this,'${escapedSrc}')" onmouseleave="hidePhotoTooltip()"><img src="${src}" alt="" loading="lazy" /></div>`;
  }).join('');
  section.innerHTML = `
    <div class="vp-photo-label">${LANG === 'de' ? 'Fotogalerie' : 'Photo Gallery'}</div>
    <div class="vp-photo-carousel">${items}</div>
  `;
}

function addMarkers(businesses) {
  markers.forEach(m => m.remove());
  markers = [];

  businesses.forEach(b => {
    if (!b.longitude || !b.latitude) return;
    const el = createMarkerElement(b);
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat([b.longitude, b.latitude])
      .addTo(map);
    marker._businessId = b.id;
    markers.push(marker);
  });
}

function setupSearch() {
  const input = document.getElementById('search-input');
  const filter = document.getElementById('category-filter');
  const subFilter = document.getElementById('subcategory-filter');
  const stateFilter = document.getElementById('state-filter');
  const cityFilter = document.getElementById('city-filter');
  if (input) {
    input.placeholder = __('search_placeholder');
    input.addEventListener('input', filterMarkers);
  }
  if (filter) {
    if (filter.options[0]) filter.options[0].textContent = __('search_all');
    filter.addEventListener('change', () => {
      populateSubcategoryFilter();
      filterMarkers();
    });
  }
  if (subFilter) {
    subFilter.addEventListener('change', filterMarkers);
  }
  if (stateFilter) {
    stateFilter.addEventListener('change', () => {
      populateCityFilter();
      filterMarkers();
    });
  }
  if (cityFilter) {
    cityFilter.addEventListener('change', () => {
      var cfVal = cityFilter.value;
      if (cfVal && cfVal !== 'all' && CITY_COORDS[cfVal]) {
        selectedLocation = { lat: CITY_COORDS[cfVal][1], lng: CITY_COORDS[cfVal][0], city: cfVal, source: 'manual' };
      } else if (!cfVal || cfVal === 'all') {
        selectedLocation = null;
      }
      filterMarkers();
      fetchWeather();
      flyToSelectedCity();
      if (cfVal && cfVal !== 'all') openListDrawer();
      if (eventsLoaded) {
        refreshEventMarkers();
        if (eventsDrawerOpen) renderEvents();
      }
    });
  }
}

function flyToSelectedCity() {
  const cityFilter = document.getElementById('city-filter');
  const city = cityFilter?.value;
  if (!city || city === 'all') return;
  const coords = CITY_COORDS[city];
  if (coords && map) {
    map.flyTo({ center: coords, zoom: 11, duration: 1500 });
  } else if (!coords) {
    console.warn('flyToSelectedCity: no coordinates found for city "' + city + '"');
  }
}

function populateStateFilter() {
  var ids = ['state-filter', 'ed-state-filter', 'dd-state-filter', 'ld-state-filter', 'jd-state-filter'];
  ids.forEach(function(id) {
    var sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = '<option value="all">Bundesland</option>';
    GERMAN_STATES.forEach(function(s) {
      var opt = document.createElement('option');
      opt.value = s.name; opt.textContent = s.name;
      sel.appendChild(opt);
    });
  });
}

function populateCityFilterFor(stateId, cityId) {
  var stateSel = document.getElementById(stateId);
  var citySel = document.getElementById(cityId);
  if (!citySel) return;
  var stateName = stateSel ? stateSel.value : 'all';
  citySel.innerHTML = '<option value="all">Stadt</option>';
  if (stateName === 'all') { citySel.disabled = true; return; }
  var found = GERMAN_STATES.find(function(s) { return s.name === stateName; });
  if (!found) { citySel.disabled = true; return; }
  citySel.disabled = false;
  found.cities.forEach(function(c) {
    var opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    citySel.appendChild(opt);
  });
}

function populateCityFilter() {
  populateCityFilterFor('state-filter', 'city-filter');
  populateCityFilterFor('ed-state-filter', 'ed-city-filter');
  populateCityFilterFor('dd-state-filter', 'dd-city-filter');
  populateCityFilterFor('ld-state-filter', 'ld-city-filter');
  populateCityFilterFor('jd-state-filter', 'jd-city-filter');
}

function wireStateCityFilters() {
  var pairs = [
    ['state-filter', 'city-filter', 'filterList'],
    ['ed-state-filter', 'ed-city-filter', 'filterEvents'],
    ['dd-state-filter', 'dd-city-filter', 'filterAds'],
    ['ld-state-filter', 'ld-city-filter', 'filterList'],
    ['jd-state-filter', 'jd-city-filter', 'filterJobs']
  ];
  pairs.forEach(function(pair) {
    var stateEl = document.getElementById(pair[0]);
    var cityEl = document.getElementById(pair[1]);
    var filterFn = window[pair[2]];
    if (stateEl) {
      stateEl.addEventListener('change', function() {
        populateCityFilterFor(pair[0], pair[1]);
        if (typeof filterFn === 'function') filterFn();
        if (pair[0] === 'state-filter') {
          // sync drawer state filters to global
          ['ed-state-filter', 'dd-state-filter', 'ld-state-filter', 'jd-state-filter'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) { el.value = stateEl.value; populateCityFilterFor(id, id.replace('state', 'city')); }
          });
        }
      });
    }
    if (cityEl) {
      cityEl.addEventListener('change', function() {
        if (typeof filterFn === 'function') filterFn();
      });
    }
  });
}

function populateCategoryFilter() {
  const filter = document.getElementById('category-filter');
  if (!filter) return;
  CATEGORIES.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = CAT_LABELS[c.id] || c.id;
    filter.appendChild(opt);
  });
}

function populateSubcategoryFilterFor(catFilterId, subFilterId) {
  const filter = document.getElementById(catFilterId);
  const subFilter = document.getElementById(subFilterId);
  if (!subFilter) return;
  const catId = filter?.value || 'all';
  subFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('subcat_all') : 'All') + '</option>';
  if (catId === 'all') { subFilter.disabled = true; return; }
  var catInfo = getCategoryInfo(catId);
  const subs = (catInfo && catInfo.subcategories) || CAT_SUBCATS[catId] || [];
  if (subs.length === 0) { subFilter.disabled = true; return; }
  subFilter.disabled = false;
  subs.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    subFilter.appendChild(opt);
  });
}

function populateSubcategoryFilter() {
  populateSubcategoryFilterFor('category-filter', 'subcategory-filter');
  populateSubcategoryFilterFor('ed-cat-filter', 'ed-subcat-filter');
  populateSubcategoryFilterFor('dd-cat-filter', 'dd-subcat-filter');
  populateSubcategoryFilterFor('ld-cat-filter', 'ld-subcat-filter');
}

function wireSubcategoryFilters() {
  var pairs = [
    ['category-filter', 'subcategory-filter', 'filterMarkers'],
    ['ed-cat-filter', 'ed-subcat-filter', 'filterEvents'],
    ['dd-cat-filter', 'dd-subcat-filter', 'filterAds'],
    ['ld-cat-filter', 'ld-subcat-filter', 'filterList']
  ];
  pairs.forEach(function(pair) {
    var catEl = document.getElementById(pair[0]);
    var subEl = document.getElementById(pair[1]);
    if (catEl) {
      catEl.addEventListener('change', function() {
        populateSubcategoryFilterFor(pair[0], pair[1]);
        var filterFn = window[pair[2]];
        if (typeof filterFn === 'function') filterFn();
      });
    }
    if (subEl) {
      subEl.addEventListener('change', function() {
        var filterFn = window[pair[2]];
        if (typeof filterFn === 'function') filterFn();
      });
    }
  });
}

function filterMarkers() {
  drawerDismissed = false;
  const input = document.getElementById('search-input');
  const filter = document.getElementById('category-filter');
  const subFilter = document.getElementById('subcategory-filter');
  const stateFilter = document.getElementById('state-filter');
  const cityFilter = document.getElementById('city-filter');
  const q = (input?.value || '').toLowerCase().trim();
  const cat = filter?.value || 'all';
  const sub = subFilter?.value || 'all';
  const state = stateFilter?.value || 'all';
  const city = cityFilter?.value || 'all';

  const selCoords = getSelectedCoords();

  markers.forEach(m => {
    const biz = allBusinesses.find(b => b.id === m._businessId);
    if (!biz) { m.getElement().style.display = 'none'; return; }

    const searchStr = [
      biz.name, biz.street, biz.house_number, biz.postal_code,
      biz.city, biz.address, biz.shop_name, biz.description, biz.subcategory
    ].filter(Boolean).join(' ').toLowerCase();

    const matchSearch = !q || searchStr.includes(q);
    const matchCat = cat === 'all' || biz.category === cat;
    const matchSub = sub === 'all' || biz.subcategory === sub;
    const bizState = biz.state || GERMAN_STATES.find(s => s.cities.includes(biz.city))?.name || '';
    const matchState = state === 'all' || bizState === state;
    var matchCity = city === 'all';
    if (!matchCity) {
      // Exact city name match
      if ((biz.city || '') === city) matchCity = true;
      // Radius-based fallback
      else if (selCoords && biz.latitude && biz.longitude) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(biz.latitude), parseFloat(biz.longitude));
        if (d <= RADIUS_KM) matchCity = true;
      }
    }
    var islamicOk = !mosqueToggleActive || biz.category === 'islamic_orgs';
    m.getElement().style.display = (matchSearch && matchCat && matchSub && matchState && matchCity && islamicOk) ? '' : 'none';
  });
  if (eventsLoaded) refreshEventMarkers();
  renderSponsoredCards();
  renderBusinessList();
}

function setupBackdrop() {
  const backdrop = document.getElementById('sidebar-backdrop');
  if (backdrop) {
    backdrop.addEventListener('click', closeSidebar);
  }
}

function setupThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const current = getAutoTheme();
  btn.innerHTML = current === 'dark' ? '<i data-lucide="sun" style="width:16px;height:16px;"></i>' : '<i data-lucide="moon" style="width:16px;height:16px;"></i>';
  if (typeof lucide !== 'undefined') lucide.createIcons();
  btn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('halal_theme', newTheme);
    btn.innerHTML = newTheme === 'dark' ? '<i data-lucide="sun" style="width:16px;height:16px;"></i>' : '<i data-lucide="moon" style="width:16px;height:16px;"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    if (typeof setMapTheme === 'function') {
      setMapTheme(newTheme);
    }
  });
}

function setupVideoPopup() {
  const overlay = document.getElementById('video-popup-overlay');
  const closeBtn = document.getElementById('video-popup-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closeVideoPopup);
  }
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeVideoPopup();
    });
  }
}

function displayAddress(business) {
  const parts = [];
  if (business.shop_name && business.shop_name !== business.name) parts.push(business.shop_name);
  const addr = formatAddress(business);
  if (addr) parts.push(addr);
  return parts.join('<br>') || (business.address || '');
}

async function geocodeAddress(query) {
  if (!query.trim()) return null;
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&countrycodes=de`;
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'de', 'User-Agent': 'HalalMap/1.0' } });
    const data = await res.json();
    if (data && data[0]) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        label: data[0].display_name.split(',')[0]
      };
    }
  } catch {}
  return null;
}

async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`;
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'de', 'User-Agent': 'HalalMap/1.0' } });
    const data = await res.json();
    if (data && data.display_name) {
      const parts = data.display_name.split(',');
      const street = [parts[0], parts[1]].filter(Boolean).map(s => s.trim()).join(', ');
      return street || data.display_name;
    }
  } catch {}
  return null;
}

function openSidebar(business) {
  endJourney();
  activeBusinessId = business.id;
  lastActiveBusiness = business;
  currentDestName = business.name;
  const sidebar = document.getElementById('sidebar');
  const content = document.getElementById('sidebar-content');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !content) return;

  const isMosque = business.subcategory === 'Mosques';
  const catInfo = getCategoryInfo(business.category);
  const color = catInfo?.color || '#6366f1';
  const catLabel = CAT_LABELS[business.category] || business.category;
  const subLabel = business.subcategory ? `<span class="halal-sb-subcategory">${business.subcategory}</span>` : '';
  const addrHtml = displayAddress(business);

  if (!originLocation) originLocation = { coords: CONFIG.center, label: __('origin_detecting') };
  const originLabel = originLocation.label;

  const catIconHtml = isMosque
    ? '<svg class="moon-icon-svg" viewBox="0 0 20 20" width="14" height="14" style="margin-right:4px;"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>'
    : (catInfo?.icon || '');
  const catDisplay = isMosque ? __('mosque_category') : `${catLabel}${subLabel}`;

  const prayerSection = isMosque ? `
    <div style="border-top:1px solid var(--glass-border);margin:16px 0 14px;"></div>
    <div class="mosque-prayer-title">
      <svg class="moon-icon-svg" viewBox="0 0 20 20" width="16" height="16"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
      ${__('prayer_times')}
    </div>
    <div id="mosque-prayer-times" class="mosque-prayer-times"></div>
  ` : '';

  content.innerHTML = `
    <button id="sidebar-close-btn" class="halal-sb-close" aria-label="Close"><i data-lucide="x" style="width:18px;height:18px;"></i></button>
    <div class="halal-sb-cover${!business.thumbnail_image_url ? ' halal-sb-cover-placeholder' : ''}">
      ${business.thumbnail_image_url
        ? `<img src="${business.thumbnail_image_url}" alt="" class="halal-sb-cover-img" />`
        : '<div class="halal-sb-cover-placeholder-icon"><svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="var(--text-muted)" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>'}
      ${business.logo
        ? `<div class="halal-sb-cover-logo${businessStories[business.id] ? ' has-story' : ''}" id="sb-cover-logo">
            ${businessStories[business.id] ? '<div class="story-ring-static" style="border-radius:10px;"></div>' : ''}
            <img src="${business.logo}" alt="" class="halal-sb-cover-logo-img" />
          </div>`
        : ''}
    </div>
    <div class="halal-sb-category" style="color:${isMosque ? 'var(--accent)' : color};display:flex;align-items:center;gap:4px;">${catIconHtml}${catDisplay}</div>
    <h2 class="halal-sb-name"><span class="ls-dot${businessStories[business.id] ? ' ls-live' : ''}"></span>${business.name}</h2>
    <div class="halal-sb-address">${addrHtml}</div>
    ${business.halal_score > 0 ? '<div style="margin:0 0 8px;">' + renderHalalBadge(business.halal_score, business.halal_badge) + '</div>' : ''}
    ${business.description ? `<p class="halal-sb-desc">${business.description}</p>` : ''}
    ${business.website ? `<a href="${business.website}" target="_blank" class="halal-sb-link">${business.website}</a>` : ''}

    <div class="halal-sb-section">
      <div id="halal-photo-section" class="halal-photo-section"></div>
    </div>

    ${business.halal_reason ? `<div class="halal-sb-halal"><span class="halal-sb-halal-label">${LANG === 'de' ? 'Warum wir Halal sind?' : 'Why We Are Halal?'}</span><p>${escHtml(business.halal_reason)}</p></div>` : ''}

    ${renderAdOffer(business)}

    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('origin_title')}</div>
      <div class="halal-sb-origin">
        <div class="halal-sb-origin-row">
          <input type="text" id="origin-input" class="halal-sb-origin-input" placeholder="${__('origin_placeholder')}" value="${originLabel !== __('origin_mine') ? originLabel : ''}" />
          <button id="origin-set-btn" class="halal-sb-origin-btn">${__('origin_set')}</button>
          <button id="origin-locate-btn" class="halal-sb-origin-btn icon-btn" title="${__('origin_mine')}"><i data-lucide="map-pin" style="width:14px;height:14px;"></i></button>
        </div>
        <div id="origin-current" class="halal-sb-origin-current"><span class="halal-sb-origin-dot"></span>${originLabel}</div>
      </div>
    </div>

    <div class="halal-sb-section">
      <div class="halal-sb-section-title">${__('directions_title')}</div>
      <div class="halal-sb-modes">
        ${MODES.map(m => `
          <button class="halal-mode-btn" data-mode="${m.id}">
            <i data-lucide="${m.icon}" class="mode-icon" style="width:16px;height:16px;"></i>
            ${m.label}
          </button>
        `).join('')}
      </div>
      <div id="distance-result"></div>
    </div>

    <div class="halal-sb-section">
      <div id="halal-feedback-section" class="halal-feedback-section"></div>
    </div>
  `;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  const closeBtn = document.getElementById('sidebar-close-btn');
  if (closeBtn) closeBtn.onclick = closeSidebar;

  // Sidebar logo click → story viewer
  if (businessStories[business.id]) {
    const coverLogo = document.getElementById('sb-cover-logo');
    if (coverLogo) {
      coverLogo.addEventListener('click', (e) => {
        e.stopPropagation();
        closeSidebar();
        setListState('collapsed');
        openStoryViewer(business.id, 'business');
      });
    }
  }

  wireOriginInputs(business.latitude, business.longitude);
  wireModeButtons(business.latitude, business.longitude);

  if (isMosque) renderMosquePrayerTimes();

  if (!originLocation) {
    const dr = document.getElementById('distance-result');
    if (dr) dr.innerHTML = `<div class="halal-sb-loading">${__('origin_detecting')}</div>`;
  } else {
    const invalidLabels = [__('origin_unknown'), __('origin_detecting'), __('geo_unsupported'), __('geo_failed')];
    if (!invalidLabels.includes(originLocation.label)) {
      const firstMode = document.querySelector('.halal-mode-btn');
      if (firstMode) {
        firstMode.classList.add('active');
        calculateDistance(firstMode.dataset.mode, business.latitude, business.longitude);
      }
    }
  }

  sidebar.classList.add('open');
  document.body.classList.add('sidebar-open');
  if (backdrop) backdrop.classList.add('show');

  const searchBar = document.getElementById('search-bar');
  if (searchBar && window.innerWidth <= 640) searchBar.style.zIndex = '1';

  map.flyTo({ center: [business.longitude, business.latitude], zoom: 15, duration: 1200 });

  renderPhotoCarousel(business);
  renderFeedbackSection(business);
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) { sidebar.classList.remove('open'); }
  document.body.classList.remove('sidebar-open');
  if (backdrop) backdrop.classList.remove('show');
  document.querySelectorAll('.halal-marker.active').forEach(m => m.classList.remove('active'));
  document.querySelectorAll('.mosque-marker.active').forEach(m => m.classList.remove('active'));

  const searchBar = document.getElementById('search-bar');
  if (searchBar) searchBar.style.zIndex = '30';
}

function renderMosquePrayerTimes() {
  const container = document.getElementById('mosque-prayer-times');
  if (!container) return;
  if (!prayerData) {
    container.innerHTML = `<div style="color:var(--text-secondary);font-size:12px;">${LANG === 'de' ? 'Wird geladen...' : 'Loading...'}</div>`;
    return;
  }
  const labels = [
    { key: 'Fajr', label: 'Fajr' },
    { key: 'Sunrise', label: LANG === 'de' ? 'Sonnenaufgang' : 'Sunrise' },
    { key: 'Dhuhr', label: 'Dhuhr' },
    { key: 'Asr', label: 'Asr' },
    { key: 'Maghrib', label: 'Maghrib' },
    { key: 'Isha', label: 'Isha' },
  ];
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  let nextIdx = -1;
  labels.forEach((p, i) => {
    if (nextIdx >= 0) return;
    const timeStr = prayerData[p.key];
    if (!timeStr) return;
    const [h, m] = timeStr.split(':').map(Number);
    const d = new Date(today);
    d.setHours(h, m, 0, 0);
    if (d > now) nextIdx = i;
  });

  let html = '';
  labels.forEach((p, i) => {
    const time = prayerData[p.key] ? prayerData[p.key].slice(0, 5) : '--:--';
    const cls = i === nextIdx ? 'prayer-row current-prayer' : 'prayer-row';
    html += `<div class="${cls}"><span>${p.label}</span><span>${time}</span></div>`;
  });
  container.innerHTML = html;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSidebar();
    closeVideoPopup();
    closePhotoViewer();
    document.getElementById('nav-redirect-overlay')?.classList.remove('show');
  }
});

/* ====== Mobile Search Bar Top Drawer ====== */
let isSbDragging = false;
let sbStartY = 0;
let sbDragDistance = 0;

function setupMobileSearchBar() {
  const handle = document.getElementById('sb-handle');
  const bar = document.getElementById('search-bar');
  if (!handle || !bar) return;
  if (window.innerWidth > 640) return;

  handle.addEventListener('pointerdown', onSbPointerDown);
  handle.addEventListener('click', onSbClick);
}

function onSbPointerDown(e) {
  if (e.button !== 0) return;
  isSbDragging = true;
  sbStartY = e.clientY;
  sbDragDistance = 0;
  const handle = document.getElementById('sb-handle');
  handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function getSbCollapsedOffset() {
  const bar = document.getElementById('search-bar');
  return -(bar.offsetHeight - 54);
}

function onSbPointerMove(e) {
  if (!isSbDragging) return;
  const delta = e.clientY - sbStartY;
  sbDragDistance = Math.abs(delta);
  const bar = document.getElementById('search-bar');
  const isCollapsed = bar.classList.contains('sb-collapsed');
  const base = isCollapsed ? getSbCollapsedOffset() : 0;
  const clamped = Math.min(0, Math.max(getSbCollapsedOffset(), base + delta));
  bar.style.transform = 'translateY(' + clamped + 'px)';
  bar.style.transition = 'none';
}

function onSbPointerUp(e) {
  if (!isSbDragging) return;
  isSbDragging = false;
  const bar = document.getElementById('search-bar');
  bar.style.transition = '';
  bar.style.transform = '';
  const delta = e.clientY - sbStartY;
  const threshold = 60;
  const isCollapsed = bar.classList.contains('sb-collapsed');

  if (isCollapsed && delta > threshold) {
    bar.classList.remove('sb-collapsed');
    bar.classList.add('sb-expanded');
  } else if (!isCollapsed && delta < -threshold) {
    bar.classList.remove('sb-expanded');
    bar.classList.add('sb-collapsed');
  }
}

function onSbClick() {
  if (sbDragDistance > 10) return;
  const bar = document.getElementById('search-bar');
  const isCollapsed = bar.classList.contains('sb-collapsed');
  bar.classList.remove('sb-collapsed', 'sb-expanded');
  bar.classList.add(isCollapsed ? 'sb-expanded' : 'sb-collapsed');
}

/* ====== Photo Carousel ====== */

function renderPhotoCarousel(business) {
  const section = document.getElementById('halal-photo-section');
  if (!section) return;
  const photos = business.photos;
  if (!photos || photos.length === 0) {
    section.innerHTML = `
      <div class="halal-photo-label">${LANG === 'de' ? 'Fotogalerie' : 'Photo Gallery'}</div>
      <div class="halal-photo-empty">${LANG === 'de' ? 'Keine Fotos vorhanden' : 'No photos yet'}</div>
    `;
    return;
  }
  let items = photos.map(p => {
    const src = p.startsWith('http') ? p : p;
    const escapedSrc = src.replace(/'/g, "\\'");
    return `<div class="halal-photo-item" onclick="handlePhotoClick('${escapedSrc}')" onmouseenter="showPhotoTooltip(this,'${escapedSrc}')" onmouseleave="hidePhotoTooltip()"><img src="${src}" alt="" loading="lazy" /></div>`;
  }).join('');
  section.innerHTML = `
    <div class="halal-photo-label">${LANG === 'de' ? 'Fotogalerie' : 'Photo Gallery'}</div>
    <div class="halal-photo-carousel">${items}</div>
  `;
}

window.openPhotoViewer = function(src) {
  let viewer = document.getElementById('photo-viewer');
  if (!viewer) {
    viewer = document.createElement('div');
    viewer.id = 'photo-viewer';
    viewer.className = 'halal-photo-viewer';
    viewer.innerHTML = `
      <button class="halal-photo-viewer-close" onclick="closePhotoViewer()"><i data-lucide="x" style="width:20px;height:20px;"></i></button>
      <img src="" alt="" />
    `;
    document.body.appendChild(viewer);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    viewer.addEventListener('click', (e) => { if (e.target === viewer) closePhotoViewer(); });
  }
  viewer.querySelector('img').src = src;
  viewer.classList.add('show');
};

window.closePhotoViewer = function() {
  const viewer = document.getElementById('photo-viewer');
  if (viewer) viewer.classList.remove('show');
};

window.handlePhotoClick = function(src) {
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  if (isTouch) { showPhotoPreview(src); } else { openPhotoViewer(src); }
};

window.showPhotoPreview = function(src) {
  let el = document.getElementById('photo-touch-preview');
  if (el) { el.remove(); openPhotoViewer(src); return; }
  el = document.createElement('div');
  el.id = 'photo-touch-preview';
  el.className = 'photo-touch-preview';
  el.onclick = function() { this.remove(); openPhotoViewer(src); };
  el.innerHTML = '<img src="' + src.replace(/"/g, '&quot;') + '" alt="" />';
  document.body.appendChild(el);
};

window._tooltipTimer = null;

window.showPhotoTooltip = function(el, src) {
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
  if (window._tooltipTimer) clearTimeout(window._tooltipTimer);
  let tip = document.getElementById('photo-hover-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.id = 'photo-hover-tooltip';
    tip.className = 'photo-hover-tooltip';
    document.body.appendChild(tip);
  }
  tip.innerHTML = '<img src="' + src.replace(/"/g, '&quot;') + '" alt="" />';
  var rect = el.getBoundingClientRect();
  var img = new Image();
  img.onload = function() {
    var maxW = Math.min(400, window.innerWidth * 0.6);
    var maxH = window.innerHeight * 0.7;
    var w = img.naturalWidth, h = img.naturalHeight;
    if (w > maxW) { h = h * maxW / w; w = maxW; }
    if (h > maxH) { w = w * maxH / h; h = maxH; }
    tip.style.width = Math.round(w) + 'px';
    tip.style.height = Math.round(h) + 'px';
    var left = rect.left + rect.width / 2 - w / 2;
    var top = rect.bottom + 10;
    if (top + h > window.innerHeight) top = rect.top - h - 10;
    if (left < 10) left = 10;
    if (left + w > window.innerWidth - 10) left = window.innerWidth - w - 10;
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
  };
  img.src = src;
};

window.hidePhotoTooltip = function() {
  if (window._tooltipTimer) clearTimeout(window._tooltipTimer);
  window._tooltipTimer = setTimeout(function() {
    var tip = document.getElementById('photo-hover-tooltip');
    if (tip) tip.remove();
  }, 100);
};

function renderStars(rating) {
  const r = Math.max(0, Math.min(5, rating || 0));
  if (r === 0) return '';
  const val = r % 1 === 0 ? r.toFixed(0) : r.toFixed(1);
  return '<span class="halal-stars"><svg class="star" viewBox="0 0 12 12" style="width:12px;height:12px;display:inline-block;vertical-align:middle;"><polygon points="6,0 7.5,4.5 12,4.5 8.5,7.5 10,12 6,9 2,12 3.5,7.5 0,4.5 4.5,4.5" fill="#fbbf24"/></svg><span style="font-size:13px;font-weight:600;vertical-align:middle;margin-left:2px;color:var(--text-primary)">' + val + '</span></span>';
}

function formatDate(d) {
  if (!d) return '';
  try { return new Date(d).toLocaleDateString(); } catch { return d; }
}

/* ====== Reviews Section ====== */

async function renderFeedbackSection(business) {
  const section = document.getElementById('halal-feedback-section');
  if (!section) return;

  const feedbackHtml = `
    <div class="halal-feedback-title">${LANG === 'de' ? 'Bewertungen' : 'Reviews'}</div>
    <div id="halal-feedback-list"></div>
    <div style="border-top:1px solid var(--glass-border);margin:14px 0 12px;"></div>
    <div class="halal-feedback-title" style="font-size:11px;">${LANG === 'de' ? 'Bewertung schreiben' : 'Write a Review'}</div>
     <div class="halal-feedback-form">
       ${typeof isUserLoggedIn !== 'undefined' && isUserLoggedIn ? `
       <div class="halal-feedback-row">
         <div class="halal-feedback-stars" id="feedback-star-select">
           <span class="star-input" data-val="5">★</span>
           <span class="star-input" data-val="4">★</span>
           <span class="star-input" data-val="3">★</span>
           <span class="star-input" data-val="2">★</span>
           <span class="star-input" data-val="1">★</span>
         </div>
         <button id="feedback-submit-btn" class="halal-feedback-submit" disabled>${LANG === 'de' ? 'Senden' : 'Submit'}</button>
       </div>
       <textarea id="feedback-comment" class="halal-feedback-input" placeholder="${LANG === 'de' ? 'Deine Meinung...' : 'Your thoughts...'}" rows="2"></textarea>
      <div id="feedback-success-msg" style="display:none;"></div>
      ` : `
      <div style="font-size:13px;color:var(--text-muted);text-align:center;padding:8px 0;">
        <a href="access.php" style="color:var(--accent);text-decoration:none;font-weight:500;">${LANG === 'de' ? 'Bitte einloggen' : 'Please login'}</a>
        ${LANG === 'de' ? ' um eine Bewertung zu schreiben.' : ' to write a review.'}
      </div>
      `}
    </div>
  `;
  section.innerHTML = feedbackHtml;

  if (typeof isUserLoggedIn === 'undefined' || !isUserLoggedIn) {
    loadFeedbackList(business.id);
    return;
  }

  let selectedRating = 0;
  const stars = section.querySelectorAll('.star-input');
  stars.forEach(s => {
    s.addEventListener('click', () => {
      selectedRating = parseInt(s.dataset.val);
      stars.forEach(st => st.classList.toggle('active', parseInt(st.dataset.val) <= selectedRating));
      document.getElementById('feedback-submit-btn').disabled = false;
    });
  });

  const commentInput = document.getElementById('feedback-comment');
  const submitBtn = document.getElementById('feedback-submit-btn');

  const checkForm = () => {
    submitBtn.disabled = !(selectedRating > 0);
  };
  commentInput.addEventListener('input', checkForm);

  submitBtn.addEventListener('click', async () => {
    const name = isUserLoggedIn ? (currentUserName || 'User') : '';
    if (selectedRating < 1) return;
    submitBtn.disabled = true;
    submitBtn.textContent = '...';
    try {
      let res, data;
      if (isUserLoggedIn) {
        res = await fetch('api/reviews.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': reviewCsrfToken },
          body: JSON.stringify({
            business_id: business.id,
            rating: selectedRating,
            comment: commentInput.value.trim()
          })
        });
        data = await res.json();
      } else {
        res = await fetch('api/business-feedback.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            business_id: business.id,
            user_name: name,
            rating: selectedRating,
            comment: commentInput.value.trim()
          })
        });
        data = await res.json();
      }
      if (data.success) {
        const msg = document.getElementById('feedback-success-msg');
        msg.style.display = 'block';
        msg.className = 'halal-feedback-success';
        msg.textContent = isUserLoggedIn
          ? (LANG === 'de' ? 'Danke! Deine Bewertung wurde veröffentlicht.' : 'Thanks! Your review has been published.')
          : (LANG === 'de' ? 'Danke! Deine Bewertung wird nach Prüfung veröffentlicht.' : 'Thanks! Your review will be published after review.');
        commentInput.value = '';
        selectedRating = 0;
        stars.forEach(st => st.classList.remove('active'));
        submitBtn.disabled = true;
        loadFeedbackList(business.id);
      } else if (data.error) {
        const msg = document.getElementById('feedback-success-msg');
        msg.style.display = 'block';
        msg.className = 'halal-feedback-error';
        msg.textContent = data.error;
      }
    } catch {
      alert(LANG === 'de' ? 'Fehler beim Senden' : 'Error submitting');
    }
    submitBtn.textContent = LANG === 'de' ? 'Senden' : 'Submit';
  });

  loadFeedbackList(business.id);
}

async function loadFeedbackList(businessId) {
  const list = document.getElementById('halal-feedback-list');
  if (!list) return;
  try {
    const [fbRes, revRes] = await Promise.all([
      fetch(`api/business-feedback.php?business_id=${businessId}`),
      fetch(`api/reviews.php?business_id=${businessId}`)
    ]);
    const fbData = await fbRes.json();
    const revData = await revRes.json();
    const fbItems = Array.isArray(fbData) ? fbData : [];
    const revItems = Array.isArray(revData) ? revData : [];
    const all = [...fbItems, ...revItems];

    if (all.length === 0) {
      list.innerHTML = `<div style="text-align:center;padding:16px;color:var(--text-secondary);font-size:12px;">${LANG === 'de' ? 'Noch keine Bewertungen' : 'No reviews yet'}</div>`;
      return;
    }

    const totalRating = all.reduce((s, f) => s + (f.rating || 0), 0);
    const avg = (totalRating / all.length).toFixed(1);

    all.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    list.innerHTML = `
      <div class="halal-rating-display">
        <span class="halal-rating-avg">${avg}</span>
        ${renderStars(Math.round(parseFloat(avg)))}
      </div>
      ${all.map(f => `
        <div class="halal-feedback-item">
          <div class="halal-feedback-item-name">${escHtml(f.user_name || 'Anonymous')} ${renderStars(f.rating || 0)}</div>
          <div class="halal-feedback-item-date">${formatDate(f.created_at)}</div>
          ${f.comment ? `<div class="halal-feedback-item-comment">${escHtml(f.comment)}</div>` : ''}
        </div>
      `).join('')}
    `;
  } catch {
    list.innerHTML = '';
  }
}

