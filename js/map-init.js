'use strict';

function getAutoTheme() {
  const saved = localStorage.getItem('halal_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  const h = new Date().getHours();
  return (h >= 6 && h < 20) ? 'light' : 'dark';
}

function formatAddress(b) {
  const parts = [];
  if (b.street && b.house_number) parts.push(`${b.street} ${b.house_number}`);
  else if (b.street) parts.push(b.street);
  if (b.postal_code && b.city) parts.push(`${b.postal_code} ${b.city}`);
  else if (b.city) parts.push(b.city);
  return parts.length ? parts.join(', ') : (b.address || '');
}

function closeAllDrawers() {
  const jobs = document.getElementById('jobs-drawer');
  if (jobs) jobs.classList.remove('jd-open');
  const events = document.getElementById('events-drawer');
  if (events) events.classList.remove('jd-open');
  const ads = document.getElementById('discovery-drawer');
  if (ads) ads.classList.add('dd-hidden');
  const list = document.getElementById('list-drawer');
  if (list) list.classList.add('ld-hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  const theme = getAutoTheme();
  document.documentElement.setAttribute('data-theme', theme);
  loadCustomCategories();
  initMap(theme);
  window.map = map;
  loadBusinesses();
  loadMosques();
  loadAds();
  loadActiveStories();
  setupSearch();
  setupBackdrop();
  setupVideoPopup();
  setupThemeToggle();
  setupMosqueToggle();
  fetchPrayerTimes();
  initQuran();
  setupJourneyFAB();
  updateLocationUI('idle');
  setupDiscoveryDrawer();
  setupListDrawer();
  setupJobsDrawer();
  setupEventsDrawer();
  updateEventBtnLabel();
  updateEventsDrawerLabels();
  setupMobileSearchBar();
  renderBusinessList();
  loadEvents();
});

function initMap(theme) {
  map = new maplibregl.Map({
    container: 'map',
    style: CONFIG.styles[theme],
    center: CONFIG.center,
    zoom: CONFIG.zoom,
    pitch: CONFIG.pitch,
    bearing: CONFIG.bearing,
    attributionControl: false,
    dragRotate: true,
    touchZoomRotate: true
  });

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

  map.on('load', () => {
    if (!map.getSource('route-line')) {
      map.addSource('route-line', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
      map.addLayer({
        id: 'route-line-layer',
        type: 'line',
        source: 'route-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#3b82f6',
          'line-width': 4,
          'line-opacity': 0.85
        }
      });
    }
  });


  map.once('click', () => {
    if (!userLocation) locateUser();
  });

  updateLocationUI('idle');
}

function onLocationFound(pos) {
  const lat = pos.coords.latitude;
  const lng = pos.coords.longitude;
  userLocation = [lng, lat];
  originLocation = { coords: [lng, lat], label: __('origin_mine') };
  selectedLocation = { lat: lat, lng: lng, source: 'gps' };
  addUserLocationMarker(lat, lng);
  updateLocationUI('active');
  // Auto-center map on GPS location
  if (map) map.flyTo({ center: [lng, lat], zoom: 13, duration: 1500 });
  reverseGeocode(lat, lng).then(addr => {
    if (addr) {
      originLocation.label = addr;
      updateLocationUI('active', addr);
      window._tracker?.updatePreciseLocation(lat, lng, addr, "Deutschland");
    }
    // Try to set city filter from reverse geocode
    var nearest = findNearestCity(lat, lng);
    if (nearest && selectedLocation) {
      selectedLocation.city = nearest;
      var cityFilter = document.getElementById('city-filter');
      if (cityFilter) {
        // Check if the city exists in the dropdown
        var exists = false;
        for (var i = 0; i < cityFilter.options.length; i++) {
          if (cityFilter.options[i].value === nearest) { exists = true; break; }
        }
        if (exists) {
          cityFilter.value = nearest;
          cityFilter.dispatchEvent(new Event('change'));
        }
      }
    }
  });
  if (!userLocationWatched) {
    userLocationWatched = true;
    startWatching();
  }
}

function locateUser() {
  if (!navigator.geolocation) {
    updateLocationUI('unsupported');
    return;
  }
  updateLocationUI('loading');
  let finished = false;
  const done = (pos) => {
    if (finished) return;
    finished = true;
    if (pos) { onLocationFound(pos); return; }
    updateLocationUI('failed');
    userLocation = CONFIG.center;
    if (!originLocation) originLocation = { coords: CONFIG.center, label: __('origin_unknown') };
  };
  const timeout = setTimeout(() => done(null), 20000);
  const tryPos = (highAcc) => {
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => { clearTimeout(timeout); done(p); },
        () => {
          if (finished) return;
          clearTimeout(timeout);
          if (!highAcc) {
            tryPos(true);
          } else {
            done(null);
          }
        },
        { enableHighAccuracy: highAcc, timeout: highAcc ? 15000 : 8000, maximumAge: highAcc ? 60000 : 180000 }
      );
    } catch {
      if (!highAcc) { tryPos(true); }
      else done(null);
    }
  };
  tryPos(false);
}

function startWatching() {
  try {
    navigator.geolocation.watchPosition(
      (p) => {
        const lat2 = p.coords.latitude;
        const lng2 = p.coords.longitude;
        const heading = p.coords.heading || 0;
        userLocation = [lng2, lat2];
        if (originLocation && originLocation.coords) {
          originLocation.coords = [lng2, lat2];
        }
        updateUserLocationMarker(lat2, lng2);
        if (journeyActive && navSteps.length > 0) {
          updateNavProgress(lng2, lat2, heading);
        }
      },
      () => {},
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  } catch (e) {}
}

function updateLocationUI(state, address) {
  const btn = document.getElementById('location-btn');
  if (!btn) return;
  btn.className = '';
  btn.onclick = null;
  const iconHtml = '<i data-lucide="crosshair" style="width:16px;height:16px;"></i>';
  if (state === 'idle') {
    btn.innerHTML = iconHtml;
    btn.title = __('origin_mine');
    btn.onclick = (e) => { e.stopPropagation(); if (!navigator.geolocation) { updateLocationUI('unsupported'); return; } locateUser(); };
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'loading') {
    btn.classList.add('loading');
    btn.innerHTML = '<i data-lucide="loader" style="width:16px;height:16px;animation:spin 1s linear infinite;"></i>';
    btn.title = __('origin_detecting');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'active') {
    btn.classList.add('active');
    btn.title = address ? address.split(',')[0] : __('origin_mine');
    btn.innerHTML = iconHtml;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'failed') {
    btn.classList.add('failed');
    btn.innerHTML = iconHtml;
    btn.title = __('geo_failed');
    btn.onclick = (e) => { e.stopPropagation(); locateUser(); };
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } else if (state === 'unsupported') {
    btn.innerHTML = iconHtml;
    btn.title = __('geo_unsupported');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

function addUserLocationMarker(lat, lng) {
  if (userLocationMarker) {
    userLocationMarker.setLngLat([lng, lat]);
    return;
  }
  const el = document.createElement('div');
  el.style.cssText = 'cursor:default;pointer-events:none;width:24px;height:24px;';
  el.innerHTML = `<div style="width:24px;height:24px;background:#4285f4;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 4px rgba(66,133,244,0.3);"></div>`;
  const style = document.createElement('style');
  style.textContent = `@keyframes pulse-blue{0%{box-shadow:0 0 0 0 rgba(66,133,244,0.5)}70%{box-shadow:0 0 0 18px rgba(66,133,244,0)}100%{box-shadow:0 0 0 0 rgba(66,133,244,0)}}`;
  document.head.appendChild(style);
  const inner = el.firstElementChild;
  if (inner) inner.style.cssText = 'width:24px;height:24px;background:#4285f4;border:3px solid #fff;border-radius:50%;animation:pulse-blue 2s infinite;';
  userLocationMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function updateUserLocationMarker(lat, lng) {
  if (userLocationMarker) {
    userLocationMarker.setLngLat([lng, lat]);
  } else {
    addUserLocationMarker(lat, lng);
  }
}

// ====== Location Prompt ======
function hasLocationSelected() {
  var cityVal = document.getElementById('city-filter')?.value;
  if (cityVal && cityVal !== 'all') return true;
  if (typeof getHasLocation === 'function' && getHasLocation()) return true;
  return false;
}

function showLocationPopup() {
  var overlay = document.getElementById('location-popup-overlay');
  if (!overlay) return;
  overlay.style.display = 'flex';

  // Update labels
  var title = document.getElementById('loc-popup-title');
  if (title) title.textContent = LANG === 'de' ? 'Bitte wählen Sie Ihren Standort' : 'Please select your location';
  var text = document.getElementById('loc-popup-text');
  if (text) text.textContent = LANG === 'de' ? 'Wählen Sie eine Stadt aus oder teilen Sie Ihren Standort, um Anzeigen, Jobs und Veranstaltungen in Ihrer Nähe zu sehen.' : 'Select a city or share your location to view nearby ads, jobs, and events.';
  var cityBtn = document.getElementById('loc-popup-city-btn');
  if (cityBtn) cityBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> ' + (LANG === 'de' ? 'Standort auswählen' : 'Select Location');
  var gpsBtn = document.getElementById('loc-popup-gps-btn');
  if (gpsBtn) gpsBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:6px;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> ' + (LANG === 'de' ? 'Mein Standort teilen' : 'Share My Location');
}

function hideLocationPopup() {
  var overlay = document.getElementById('location-popup-overlay');
  if (overlay) overlay.style.display = 'none';
  _pendingDrawerAction = null;
}

function retryPendingDrawer() {
  hideLocationPopup();
  if (_pendingDrawerAction && typeof _pendingDrawerAction === 'function') {
    _pendingDrawerAction();
  }
}

// Setup location popup event listeners
document.addEventListener('DOMContentLoaded', function() {
  var overlay = document.getElementById('location-popup-overlay');
  if (!overlay) return;
  // Close on overlay click
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) hideLocationPopup();
  });
  // Close button
  document.getElementById('loc-popup-close')?.addEventListener('click', hideLocationPopup);
  // Select Location button - expand search bar
  document.getElementById('loc-popup-city-btn')?.addEventListener('click', function() {
    hideLocationPopup();
    var sb = document.getElementById('search-bar');
    if (sb) {
      sb.classList.remove('sb-collapsed');
      sb.classList.add('sb-expanded');
    }
    var citySel = document.getElementById('city-filter');
    if (citySel) citySel.focus();
  });
  // GPS button
  document.getElementById('loc-popup-gps-btn')?.addEventListener('click', function() {
    if (typeof locateUser === 'function') locateUser();
    // Check after a few seconds if GPS succeeded, then retry
    var maxChecks = 10;
    var checkInterval = setInterval(function() {
      if (hasLocationSelected()) {
        clearInterval(checkInterval);
        retryPendingDrawer();
        return;
      }
      maxChecks--;
        if (maxChecks <= 0) clearInterval(checkInterval);
    }, 1000);
  });
});

function setMapTheme(theme) {
  if (window.map && window.map.setStyle && CONFIG.styles[theme]) {
    window.map.setStyle(CONFIG.styles[theme]);
    window.map.once('style.load', () => {
      if (window.map && !window.map.getSource('route-line')) {
        window.map.addSource('route-line', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });
        window.map.addLayer({
          id: 'route-line-layer',
          type: 'line',
          source: 'route-line',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#3b82f6',
            'line-width': 4,
            'line-opacity': 0.85
          }
        });
      }
    });
  }
}
