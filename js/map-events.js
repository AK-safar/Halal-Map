'use strict';

// ====== Event Marker Functions ======

function createEventMarkerElement(event) {
  var hasStory = eventStories[event.id] && eventStories[event.id].is_active;
  var el = document.createElement('div');
  el.className = 'biz-marker';
  el.dataset.eventId = event.id;
  el.title = event.title || '';

  var logoUrl = event.logo || '';
  var hasLogo = !!logoUrl;
  var bodyContent = hasLogo
    ? '<img src="' + escHtml(logoUrl) + '" alt="' + escHtml(event.title || '') + '" class="biz-marker-img" />'
    : '';

  var storyRingHtml = hasStory
    ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
    : '';

  el.innerHTML = ''
    + '<div class="biz-marker-label"><span class="biz-marker-name">' + escHtml(event.title || '') + '</span></div>'
    + '<div class="biz-marker-body' + (hasStory ? ' story-active' : '') + '">' + storyRingHtml + bodyContent + '</div>';

  if (!hasLogo) el.classList.add('no-logo');

  var longPressTimer = null;
  el.addEventListener('touchstart', function() {
    longPressTimer = setTimeout(function() {
      el.classList.add('long-press');
      longPressTimer = null;
    }, 500);
  }, { passive: true });
  el.addEventListener('touchmove', function() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    el.classList.remove('long-press');
  }, { passive: true });
  el.addEventListener('touchend', function(e) {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    } else {
      e.preventDefault();
      setTimeout(function() { el.classList.remove('long-press'); }, 2000);
    }
  });

  el.addEventListener('click', function(e) {
    e.stopPropagation();
    if (typeof endJourney === 'function') endJourney();
    if (typeof closeSidebar === 'function') closeSidebar();
    if (window.closeVideoPopup) window.closeVideoPopup();
    if (typeof clearRouteLine === 'function') clearRouteLine();
    document.querySelectorAll('.biz-marker.active, .flip-marker.active').forEach(function(m) { m.classList.remove('active'); });
    el.classList.add('active');
    closeEventsDrawer();
    if (hasStory && window.openStoryViewer) {
      window.openStoryViewer(event.id, 'event');
    } else {
      openEventVideoPopup(event);
    }
  });

  return el;
}

function isEventApproved(event, hideExpired) {
  if (!event) return false;
  if (event.qualified === false) return false;
  var status = String(event.status || '').toLowerCase();
  if (status && status !== 'active' && status !== 'approved') return false;
  if (hideExpired !== false && event.endDate) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var end = new Date(event.endDate);
    if (!isNaN(end.getTime()) && end < today) return false;
  }
  return true;
}

function matchTimeFilter(evt, timeFilter) {
  if (timeFilter === 'all' || !timeFilter) return true;
  var evtStart = evt.startDate ? new Date(evt.startDate) : null;
  if (!evtStart) return false;
  var evtEnd = evt.endDate ? new Date(evt.endDate) : null;
  if (evtEnd) evtEnd.setHours(23, 59, 59, 999);
  var now = new Date();
  var filterStart, filterEnd;
  if (timeFilter === 'today') {
    filterStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    filterEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  } else if (timeFilter === 'week') {
    var dayOfWeek = now.getDay();
    var diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    filterStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
    filterStart.setHours(0, 0, 0, 0);
    filterEnd = new Date(filterStart);
    filterEnd.setDate(filterEnd.getDate() + 6);
    filterEnd.setHours(23, 59, 59, 999);
  } else if (timeFilter === 'month') {
    filterStart = new Date(now.getFullYear(), now.getMonth(), 1);
    filterEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  } else if (timeFilter === 'year') {
    filterStart = new Date(now.getFullYear(), 0, 1);
    filterEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  } else {
    return true;
  }
  // Check if event date range overlaps with filter range
  if (evtStart > filterEnd) return false;
  if (evtEnd && evtEnd < filterStart) return false;
  return true;
}

function getVisibleEvents(events, options) {
  var items = Array.isArray(events) ? events.slice() : [];
  var opts = options || {};
  var includeInactive = !!opts.includeInactive;
  var requireCoordinates = !!opts.requireCoordinates;
  var hideExpired = opts.hideExpired;
  var q = String(opts.query || '').toLowerCase().trim();
  var selCity = opts.city;
  var selCoords = opts.coords || null;
  var timeFilter = opts.timeFilter;

  items = items.filter(function(e) {
    if (!includeInactive && !isEventApproved(e, hideExpired)) return false;
    if (!matchTimeFilter(e, timeFilter)) return false;
    if (!requireCoordinates) return true;
    return !!(e && e.latitude != null && e.longitude != null && e.latitude !== '' && e.longitude !== '');
  });

  if (selCity && selCity !== 'all') {
    items = items.filter(function(e) {
      if ((e.city || '') === selCity) return true;
      if (selCoords) {
        var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(e.latitude), parseFloat(e.longitude));
        return d <= RADIUS_KM;
      }
      return false;
    });
  } else if (selCoords) {
    items = items.filter(function(e) {
      var d = getDistance(selCoords.lat, selCoords.lng, parseFloat(e.latitude), parseFloat(e.longitude));
      return d <= RADIUS_KM;
    });
  }

  if (q) {
    items = items.filter(function(e) {
      return (e.title && e.title.toLowerCase().includes(q)) ||
             (e.organizer && e.organizer.toLowerCase().includes(q)) ||
             (e.city && e.city.toLowerCase().includes(q));
    });
  }

  return items;
}

function refreshEventMarkers() {
  if (!eventsLoaded) return;
  var cityVal = document.getElementById('city-filter')?.value || 'all';
  var selCoords = getSelectedCoords();
  var timeF = document.getElementById('ed-time-filter');
  var selTime = timeF ? timeF.value : 'all';
  addEventMarkers(getVisibleEvents(allEvents, {
    city: cityVal,
    coords: selCoords,
    requireCoordinates: true,
    timeFilter: selTime
  }));
}

function addEventMarkers(events) {
  if (!window.map) { console.warn('addEventMarkers: window.map not ready'); return; }
  removeEventMarkers();
  if (!events || !events.length) { console.log('addEventMarkers: no events'); return; }
  var added = 0;
  events.forEach(function(e) {
    try {
      var el = createEventMarkerElement(e);
      var marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([e.longitude, e.latitude])
        .addTo(window.map);
      marker._eventId = e.id;
      eventMarkers.push(marker);
      added++;
    } catch(err) {
      console.warn('addEventMarkers error for', e.id, err);
    }
  });
  console.log('addEventMarkers: added', added, 'markers');
}

function removeEventMarkers() {
  eventMarkers.forEach(function(m) { m.remove(); });
  eventMarkers = [];
}

// ====== Events Drawer ======
var allEvents = [];
var eventsDrawerOpen = false;
var eventsLoaded = false;

async function loadEvents() {
  try {
    const r = await fetch('api/events.php?_t=' + Date.now(), {cache: 'no-store'});
    if (!r.ok) throw new Error('API failed');
    allEvents = await r.json();
    if (!Array.isArray(allEvents)) allEvents = [];
  } catch (e) {
    console.warn('loadEvents API error:', e);
    try {
      const r = await fetch('data/events.json?_t=' + Date.now(), {cache: 'no-store'});
      allEvents = await r.json();
      if (!Array.isArray(allEvents)) allEvents = [];
    } catch (fallbackErr) {
      console.warn('loadEvents fallback error:', fallbackErr);
      allEvents = [];
    }
  }
  // Load event stories from API
  try {
    const sr = await fetch('api/stories.php?type=event');
    const eventStoriesData = await sr.json();
    if (Array.isArray(eventStoriesData)) {
      eventStories = {};
      eventStoriesData.forEach(s => {
        if (s.is_active && s.event_id) {
          eventStories[s.event_id] = s;
        }
      });
      window.eventStories = eventStories;
    }
  } catch (err) { console.warn('Failed to load event stories:', err); }
  // Also process legacy inline event stories
  if (typeof populateEventStories === 'function') populateEventStories(allEvents);
  eventsLoaded = true;
  console.log('loadEvents: fetched', allEvents.length, 'events');
  populateEventsFilters();
  renderEvents();
  refreshEventMarkers();
}

function toggleEventsDrawer() {
  const drawer = document.getElementById('events-drawer');
  if (!drawer) return;
  const wasOpen = drawer.classList.contains('jd-open');
  if (wasOpen) {
    drawer.classList.remove('jd-open');
    eventsDrawerOpen = false;
  } else {
    if (!hasLocationSelected()) {
      _pendingDrawerAction = toggleEventsDrawer;
      showLocationPopup();
      return;
    }
    closeAllDrawers();
    drawer.classList.remove('jd-hidden');
    drawer.classList.add('jd-open');
    eventsDrawerOpen = true;
    loadEvents();
  }
}

function closeEventsDrawer() {
  const drawer = document.getElementById('events-drawer');
  if (drawer) { drawer.classList.remove('jd-open'); }
  eventsDrawerOpen = false;
}

function getEventCategoryInfo(evt) {
  var catInfo = evt.category ? getCategoryInfo(evt.category) : null;
  if (!catInfo) catInfo = { icon: '<i data-lucide="calendar" width="14" height="14" style="vertical-align:middle;"></i>', color: '#06b6d4', id: 'community' };
  return catInfo;
}

function renderEvents() {
  const container = document.getElementById('ed-body');
  if (!container) return;
  const adminMode = typeof isAdminLoggedIn === 'undefined' ? false : isAdminLoggedIn;
  var cf = document.getElementById('ed-city-filter') || document.getElementById('city-filter');
  var selCity = cf ? cf.value : 'all';
  var sf = document.getElementById('ed-state-filter') || document.getElementById('state-filter');
  var selState = sf ? sf.value : 'all';
  var selCoords = getSelectedCoords();
  var searchInput = document.getElementById('ed-search');
  var q = searchInput ? searchInput.value.toLowerCase().trim() : '';
  var catF = document.getElementById('ed-cat-filter');
  var selCat = catF ? catF.value : 'all';
  var subF = document.getElementById('ed-subcat-filter');
  var selSub = subF ? subF.value : 'all';
  var accF = document.getElementById('ed-access-filter');
  var selAcc = accF ? accF.value : 'all';
  var timeF = document.getElementById('ed-time-filter');
  var selTime = timeF ? timeF.value : 'all';
  var filtered = getVisibleEvents(allEvents, {
    includeInactive: adminMode,
    hideExpired: selTime === 'all' && !adminMode ? false : undefined,
    city: selCity !== 'all' ? '' : undefined,
    coords: selCity !== 'all' ? null : selCoords,
    query: q,
    timeFilter: selTime
  });

  filtered = filtered.filter(function(evt) {
    if (selCat !== 'all' && (evt.category || '') !== selCat) return false;
    if (selSub !== 'all' && (evt.subcategory || '') !== selSub) return false;
    if (selState !== 'all' && (evt.state || '') !== selState) return false;
    if (selCity !== 'all' && (evt.city || '') !== selCity) return false;
    if (selAcc !== 'all' && (evt.event_access_type || '') !== selAcc) return false;
    return true;
  });

  filtered.sort(function(a, b) { return new Date(b.startDate) - new Date(a.startDate); });

  if (!filtered.length) {
    container.innerHTML = '<div class="dd-empty" style="padding:20px;text-align:center;color:var(--text-secondary);font-size:13px;min-width:100%;">' + (q ? (LANG === 'de' ? 'Keine Veranstaltungen gefunden' : 'No events found') : (LANG === 'de' ? 'Keine Veranstaltungen verfügbar' : 'No events available')) + '</div>';
    return;
  }

  container.innerHTML = filtered.map(function(evt) {
    var catInfo = getEventCategoryInfo(evt);
    var catLabel = evt.category || (LANG === 'de' ? 'Veranstaltung' : 'Event');
    var catIcon = catInfo.icon || '<i data-lucide="calendar" width="14" height="14" style="vertical-align:middle;"></i>';
    var hasEvtStory = eventStories[evt.id] ? true : false;

    var coverImg = evt.thumbnail_image_url || '';
    var imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(evt.title) + '" loading="lazy" />'
      : '<div class="dd-card-img" style="font-size:28px;color:var(--text-secondary);display:flex;align-items:center;justify-content:center;">' + catIcon + '</div>';

    var storyRingHtml = hasEvtStory
      ? '<div class="story-ring"><div class="ring-pulse"></div><div class="ring-pulse"></div><div class="ring-pulse"></div></div>'
      : '';

    var evtLogoUrl = evt.logo || '';
    var logoInnerHtml = evtLogoUrl
      ? '<img src="' + escHtml(evtLogoUrl) + '" alt="' + escHtml(evt.title) + '" class="dd-card-logo-img" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" />'
      : '<div class="dd-card-logo-placeholder" style="width:32px;height:32px;border-radius:50%;background:var(--input-bg);display:flex;align-items:center;justify-content:center;font-size:14px;">' + catIcon + '</div>';
    var logoImgHtml = '<div class="dd-card-logo' + (hasEvtStory ? ' has-story' : '') + '" style="font-size:14px;position:relative;">'
      + (hasEvtStory ? storyRingHtml : '')
      + logoInnerHtml + '</div>';

    var desc = evt.description || '';
    desc = desc.length > 100 ? desc.substring(0, 100) + '\u2026' : desc;

    var start = evt.startDate ? new Date(evt.startDate) : null;
    var end = evt.endDate ? new Date(evt.endDate) : null;
    var dateStr = '';
    if (start) {
      dateStr = '\uD83D\uDCC5 ' + start.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'short'});
      if (end && end.toDateString() !== start.toDateString()) {
        dateStr += ' - ' + end.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'short'});
      }
    }
    var timeStr = evt.startTime || '';
    if (timeStr && evt.endTime) timeStr += ' - ' + evt.endTime;
    var dateLine = dateStr + (timeStr ? ' \u00B7 \uD83D\uDD70\uFE0F ' + timeStr : '');

    var websiteBtn = evt.website
      ? '<button class="dd-card-btn event-website" data-id="' + evt.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card' + (evt.featured ? ' dd-card-featured' : '') + '" data-event-id="' + evt.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-bottom:6px;">'
      + '<div class="dd-card-cat" style="display:flex;align-items:center;gap:6px;">' + catIcon + ' ' + catLabel + '</div>'
      + '<div style="display:flex;align-items:center;gap:4px;">'
      + (evt.featured ? '<span class="dd-sponsored-badge">\u2B50 ' + (LANG === 'de' ? 'Hervorgehoben' : 'Featured') + '</span>' : '')
      + (evt.event_access_type ? '<span class="dd-access-badge dd-access-' + (evt.event_access_type === 'free' ? 'free' : 'paid') + '">' + (evt.event_access_type === 'free' ? (LANG === 'de' ? 'Kostenlos' : 'Free') : (LANG === 'de' ? 'Bezahlt' : 'Paid')) + '</span>' : '')
      + '</div>'
      + '</div>'
      + '<div class="dd-card-name-row">'
      + logoImgHtml
      + '<div class="dd-card-name-col">'
      + '<div class="dd-card-name">' + escHtml(evt.title) + '</div>'
      + '</div>'
      + '</div>'
      + (dateLine ? '<div class="dd-card-date">' + escHtml(dateLine) + '</div>' : '')
      + (desc ? '<div class="dd-card-desc">' + escHtml(desc) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn open-event" data-id="' + evt.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn event-directions" data-id="' + evt.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + websiteBtn
      + '</div></div></div>';
  }).join('');

  // Bind event buttons
  container.querySelectorAll('.open-event').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt) { closeEventsDrawer(); openEventVideoPopup(evt); }
    });
  });
  container.querySelectorAll('.event-directions').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt) { closeEventsDrawer(); closeSidebar(); openEventSidebar(evt); }
    });
  });
  container.querySelectorAll('.event-website').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt && evt.website) {
        var url = evt.website;
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });
  container.querySelectorAll('.list-status').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var evt = allEvents.find(function(x) { return x.id === btn.dataset.id; });
      if (evt && eventStories[evt.id]) {
        closeEventsDrawer();
        window.openStoryViewer(evt.id, 'event');
      }
    });
  });
  // Story logo click opens story viewer
  container.querySelectorAll('.dd-card-logo.has-story').forEach(function(logo) {
    logo.addEventListener('click', function(e) {
      e.stopPropagation();
      var card = logo.closest('.dd-card');
      var id = card ? card.dataset.eventId : null;
      if (id && typeof openStoryViewer === 'function') {
        closeEventsDrawer();
        openStoryViewer(id, 'event');
      }
    });
  });
  // Click on card itself opens video popup
  container.querySelectorAll('.dd-card').forEach(function(card) {
    card.addEventListener('click', function(e) {
      if (e.target.closest('button')) return;
      var id = card.dataset.eventId;
      if (id) {
        var evt = allEvents.find(function(x) { return x.id === id; });
        if (evt) { closeEventsDrawer(); openEventVideoPopup(evt); }
      }
    });
  });
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function filterEvents() {
  renderEvents();
}

// Populate events category filter from all categories
function populateEventsFilters() {
  var catFilter = document.getElementById('ed-cat-filter');
  if (!catFilter) return;
  if (typeof CATEGORIES === 'undefined') return;
  catFilter.innerHTML = '<option value="all">' + (typeof __ === 'function' ? __('cat_all') : 'All Categories') + '</option>';
  CATEGORIES.forEach(function(c) {
    var opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = CAT_LABELS[c.id] || c.id;
    catFilter.appendChild(opt);
  });
}

function openEventVideoPopup(evt) {
  if (!evt) return;
  var pseudoBiz = {
    id: evt.id,
    name: evt.title,
    category: evt.category || 'community',
    subcategory: evt.subcategory || '',
    thumbnail_image_url: evt.thumbnail_image_url || '',
    logo: evt.logo || '',
    description: evt.description || '',
    website: evt.website || '',
    address: evt.address || '',
    latitude: evt.latitude || null,
    longitude: evt.longitude || null,
    reward_count: 0,
    halal_reason: '',
    video_url: evt.video_url || '',
    phone: evt.phone || '',
    contactEmail: evt.contactEmail || '',
    photos: evt.photos || [],
    business_legal_type: '',
    startDate: evt.startDate || null,
    endDate: evt.endDate || null,
    startTime: evt.startTime || '',
    endTime: evt.endTime || '',
    organizer: evt.organizer || '',
    event_access_type: evt.event_access_type || ''
  };
  window.openVideoPopup(pseudoBiz);
}

function openEventSidebar(evt) {
  if (!evt) return;
  var pseudoBiz = {
    id: evt.id,
    name: evt.title,
    category: evt.category || 'community',
    subcategory: '',
    thumbnail_image_url: evt.thumbnail_image_url || '',
    logo: evt.logo || '',
    description: evt.description || '',
    website: evt.website || '',
    address: evt.address || '',
    latitude: evt.latitude || null,
    longitude: evt.longitude || null,
    reward_count: 0,
    halal_reason: '',
    video_url: evt.video_url || '',
    phone: evt.phone || '',
    contactEmail: evt.contactEmail || '',
    photos: evt.photos || [],
    business_legal_type: ''
  };
  window.openSidebar(pseudoBiz);
  // Inject event-specific info (dates, organizer) into sidebar
  setTimeout(function() {
    var content = document.getElementById('sidebar-content');
    if (!content) return;
    var descEl = content.querySelector('.halal-sb-desc');
    var infoDiv = document.createElement('div');
    infoDiv.style.cssText = 'padding:0 20px;margin-bottom:8px;';
    var html = '';
    if (evt.organizer) {
      html += '<div style="font-size:13px;color:var(--accent);font-weight:600;margin-bottom:4px;">'
        + (LANG === 'de' ? 'Veranstalter' : 'Organizer') + ': ' + escHtml(evt.organizer)
        + '</div>';
    }
    var start = evt.startDate ? new Date(evt.startDate) : null;
    var end = evt.endDate ? new Date(evt.endDate) : null;
    if (start) {
      var dateStr = start.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
      if (end && end.toDateString() !== start.toDateString()) {
        dateStr += ' - ' + end.toLocaleDateString(LANG === 'de' ? 'de-DE' : 'en-US', {day:'numeric', month:'long', year:'numeric'});
      }
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-bottom:2px;">\uD83D\uDCC5 ' + escHtml(dateStr) + '</div>';
    }
    if (evt.startTime) {
      var timeStr = evt.startTime;
      if (evt.endTime) timeStr += ' - ' + evt.endTime;
      html += '<div style="font-size:12px;color:var(--text-secondary);margin-bottom:2px;">\uD83D\uDD50 ' + escHtml(timeStr) + '</div>';
    }
    infoDiv.innerHTML = html;
    if (descEl) descEl.parentNode.insertBefore(infoDiv, descEl);
    else content.appendChild(infoDiv);
  }, 200);
}

function setupEventsDrawer() {
  var closeBtn = document.getElementById('ed-close');
  var handle = document.getElementById('ed-handle');
  if (closeBtn) {
    closeBtn.addEventListener('click', function(e) { e.stopPropagation(); closeEventsDrawer(); });
  }
  if (handle) {
    handle.addEventListener('click', toggleEventsDrawer);
  }
}

function updateEventBtnLabel() {
  var label = document.getElementById('events-toggle-label');
  if (label) label.textContent = LANG === 'de' ? 'Event' : 'Event';
}

function updateEventsDrawerLabels() {
  var title = document.getElementById('ed-title-text');
  if (title) title.textContent = LANG === 'de' ? 'Veranstaltungen' : 'Events';
  var search = document.getElementById('ed-search');
  if (search) search.placeholder = LANG === 'de' ? 'Veranstaltungsname...' : 'Event name...';
}
