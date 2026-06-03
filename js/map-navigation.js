'use strict';

function wireOriginInputs(destLat, destLng) {
  const input = document.getElementById('origin-input');
  const setBtn = document.getElementById('origin-set-btn');
  const locateBtn = document.getElementById('origin-locate-btn');

  const setOriginLabel = (label) => {
    const el = document.getElementById('origin-current');
    if (el) el.innerHTML = `<span class="halal-sb-origin-dot"></span>${label}`;
  };

  const recalcIfActive = () => {
    const active = document.querySelector('.halal-mode-btn.active');
    if (active) {
      calculateDistance(active.dataset.mode, destLat, destLng);
    } else {
      const dr = document.getElementById('distance-result');
      if (dr) dr.innerHTML = `<div class="halal-sb-loading">${__('origin_updated')}</div>`;
    }
  };

  if (locateBtn) {
    const sidebarDoLocate = () => {
      if (!navigator.geolocation) { alert(__('geo_unsupported')); return; }
      locateBtn.disabled = true;
      locateBtn.innerHTML = '<i data-lucide="loader" style="width:14px;height:14px;animation:spin 1s linear infinite;"></i>';
      if (typeof lucide !== 'undefined') lucide.createIcons();
      updateLocationUI('loading');
      let finished = false;
      const done = (pos) => {
        if (finished) return;
        finished = true;
        if (!pos) {
          updateLocationUI('failed');
          alert(__('geo_failed'));
          locateBtn.disabled = false;
          locateBtn.innerHTML = '<i data-lucide="map-pin" style="width:14px;height:14px;"></i>';
          if (typeof lucide !== 'undefined') lucide.createIcons();
          return;
        }
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        originLocation = { coords: [lng, lat], label: __('origin_mine') };
        userLocation = [lng, lat];
        updateUserLocationMarker(lat, lng);
        if (input) input.value = '';
        updateLocationUI('active');
        reverseGeocode(lat, lng).then(addr => {
          if (addr) {
            originLocation.label = addr;
            const currentEl = document.getElementById('origin-current');
            if (currentEl) currentEl.innerHTML = `<span class="halal-sb-origin-dot"></span>${addr}`;
            updateLocationUI('active', addr);
          }
        });
        setOriginLabel(__('origin_mine'));
        locateBtn.disabled = false;
        locateBtn.innerHTML = '<i data-lucide="map-pin" style="width:14px;height:14px;"></i>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
        recalcIfActive();
      };
      let sbTimedOut = false;
      const hbTimer = setTimeout(() => { sbTimedOut = true; locateGPS_fallback(); }, 10000);
      const trySBWiFi = () => {
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => { clearTimeout(hbTimer); done(pos); },
            () => { if (!sbTimedOut) { clearTimeout(hbTimer); locateGPS_fallback(); } },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 180000 }
          );
        } catch (e) { if (!sbTimedOut) { clearTimeout(hbTimer); locateGPS_fallback(); } }
      };
      const locateGPS_fallback = () => {
        try {
          navigator.geolocation.getCurrentPosition(
            (pos) => { done(pos); },
            () => { done(null); },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
          );
        } catch (e) { done(null); }
      };
      trySBWiFi();
    };
    locateBtn.onclick = sidebarDoLocate;
  }

  const doGeocode = async () => {
    if (!input || !input.value.trim()) return;
    setBtn.disabled = true;
    setBtn.innerHTML = '<i data-lucide="loader" style="width:12px;height:12px;animation:spin 1s linear infinite;"></i>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    const result = await geocodeAddress(input.value);
    setBtn.disabled = false;
    setBtn.textContent = __('origin_set');
    if (result) {
      originLocation = { coords: [result.lng, result.lat], label: result.label };
      setOriginLabel(result.label);
      recalcIfActive();
    } else {
      alert(__('geo_not_found'));
    }
  };

  if (setBtn) setBtn.onclick = doGeocode;
  if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doGeocode(); });
}

function wireModeButtons(destLat, destLng) {
  document.querySelectorAll('.halal-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.halal-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      calculateDistance(btn.dataset.mode, destLat, destLng);
    });
  });
}

const AVG_SPEEDS = {
  walk: 5,
  bicycle: 15,
  scooter: 25,
  taxi: 30,
  bus: 20,
  train: 40,
};

async function calculateDistance(modeId, destLat, destLng) {
  const resultEl = document.getElementById('distance-result');
  if (!resultEl) return;

  const mode = MODES.find(m => m.id === modeId);
  if (!mode) return;

  if (!originLocation) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('origin_detecting')}</div>`;
    return;
  }

  const origin = originLocation.coords;
  const dest = [destLng, destLat];

  const useOsrm = mode.osrm;
  if (!useOsrm) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('distance_calculating')}</div>`;
    return;
  }

  const url = `${OSRM_BASE}/${useOsrm}/${origin[0]},${origin[1]};${dest[0]},${dest[1]}?overview=full&geometries=geojson&steps=true`;

  resultEl.innerHTML = `<div class="halal-sb-loading">${__('distance_calculating')}</div>`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes || !data.routes[0]) {
      resultEl.innerHTML = `<div class="halal-sb-error">${__('distance_not_found')}</div>`;
      return;
    }

    const route = data.routes[0];
    navRouteData = route;
    const steps = route.legs?.[0]?.steps || [];
    const hasSteps = steps.length > 0;
    const distKm = (route.distance / 1000).toFixed(1);
    const speed = AVG_SPEEDS[modeId] || 15;
    const durationMin = Math.round((route.distance / 1000) / speed * 60);

    if (map) {
      if (!map.getSource('route-line')) {
        try {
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
        } catch (e) {}
      }
      if (map.getSource('route-line')) {
        map.getSource('route-line').setData({
          type: 'Feature',
          properties: {},
          geometry: route.geometry
        });
        const bounds = new maplibregl.LngLatBounds();
        bounds.extend(origin);
        bounds.extend(dest);
        map.fitBounds(bounds, { padding: 100, duration: 1000 });
      }
    }

    const isJourneyActive = journeyActive && journeyMode === modeId;

    resultEl.innerHTML = `
      <div class="halal-sb-success">
        <i data-lucide="${mode.icon}" style="width:14px;height:14px;vertical-align:middle;"></i>
        <strong>${mode.label}:</strong> ${distKm} km · ${durationMin} min
      </div>
      ${isJourneyActive
        ? `<button class="journey-btn journey-end-btn" id="journey-end-btn">
            <i data-lucide="x-circle" style="width:16px;height:16px;"></i>
            ${__('end_journey')}
          </button>`
        : `<button class="journey-btn journey-start-btn" id="journey-start-btn">
            <i data-lucide="navigation" style="width:16px;height:16px;"></i>
            ${__('start_journey')}
          </button>`
      }
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();

    const startBtn = document.getElementById('journey-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        startJourney(modeId, destLat, destLng, currentDestName);
      });
    }
    const endBtn = document.getElementById('journey-end-btn');
    if (endBtn) {
      endBtn.addEventListener('click', endJourney);
    }
  } catch {
    resultEl.innerHTML = `<div class="halal-sb-error">${__('distance_error')}</div>`;
  }
}

function startJourney(modeId, destLat, destLng, destName) {
  if (!originLocation) return;

  const isTransit = modeId === 'taxi' || modeId === 'bus' || modeId === 'train';

  if (isTransit) {
    showNavRedirectPopup(modeId, destLat, destLng);
    return;
  }

  journeyActive = true;
  journeyMode = modeId;
  journeyDestination = [destLng, destLat];
  journeyDestName = destName || currentDestName || '';

  const resultEl = document.getElementById('distance-result');

  const distSuccess = document.querySelector('#distance-result .halal-sb-success');
  if (distSuccess) {
    const txt = distSuccess.textContent || '';
    const kmMatch = txt.match(/([\d.]+)\s*km/);
    journeyDistKm = kmMatch ? parseFloat(kmMatch[1]) : 0;
    const minMatch = txt.match(/(\d+)\s*min/);
    journeyDurationMin = minMatch ? parseInt(minMatch[1]) : 0;
  }

  if (navRouteData && navRouteData.legs?.[0]?.steps) {
    navSteps = navRouteData.legs[0].steps;
    navStepIndex = 0;
    navTotalDist = navRouteData.distance || 0;
    navTotalDuration = navRouteData.duration || 0;
    navRemainingDist = navRouteData.distance || 0;
    navRemainingDuration = navRouteData.duration || 0;
    navSegmentProgress = 0;
  } else {
    navSteps = [];
    navStepIndex = 0;
    navTotalDist = 0;
    navTotalDuration = 0;
    navRemainingDist = 0;
    navRemainingDuration = 0;
  }

  addDestinationMarker(destLat, destLng);
  createNavPanel(modeId);
  showJourneyFAB();

  if (!userLocationWatched) {
    locateUser();
  }
}

function showJourneyInfo(modeId) {
}

function endJourney() {
  journeyActive = false;
  journeyMode = null;
  journeyDestination = null;
  journeyDestName = '';
  journeyDistKm = 0;
  journeyDurationMin = 0;

  navRouteData = null;
  navSteps = [];
  navStepIndex = 0;
  navTotalDist = 0;
  navTotalDuration = 0;
  navRemainingDist = 0;
  navRemainingDuration = 0;
  navSegmentProgress = 0;
  navIsSpeaking = false;

  clearRouteLine();
  removeDestinationMarker();
  hideJourneyFAB();
  destroyNavPanel();
  removeArrowMarker();

  const resultEl = document.getElementById('distance-result');
  if (resultEl) resultEl.innerHTML = '';

  document.querySelectorAll('.halal-mode-btn').forEach(b => b.classList.remove('active'));
}

function showJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) fab.style.display = '';
}

function hideJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) fab.style.display = 'none';
}

function setupJourneyFAB() {
  const fab = document.getElementById('journey-cancel-fab');
  if (fab) {
    fab.addEventListener('click', () => {
      endJourney();
      const sidebar = document.getElementById('sidebar');
      if (sidebar && sidebar.classList.contains('open')) {
        closeSidebar();
      }
    });
  }
}

function addDestinationMarker(lat, lng) {
  removeDestinationMarker();
  const el = document.createElement('div');
  el.innerHTML = '<svg width="34" height="34" viewBox="0 0 34 34" fill="none"><path d="M17 2C10.9 2 6 6.9 6 13c0 9 11 19 11 19s11-10 11-19c0-6.1-4.9-11-11-11z" fill="#ef4444"/><circle cx="17" cy="13" r="5.5" fill="#fff"/><circle cx="17" cy="13" r="2.5" fill="#ef4444"/></svg>';
  el.style.cssText = 'cursor:pointer;';
  destinationMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function removeDestinationMarker() {
  if (destinationMarker) {
    destinationMarker.remove();
    destinationMarker = null;
  }
}

function showNavRedirectPopup(modeId, destLat, destLng) {
  const overlay = document.getElementById('nav-redirect-overlay');
  if (!overlay) return;

  const titleEl = document.getElementById('nav-redirect-title');
  const msgEl = document.getElementById('nav-redirect-message');
  const acceptBtn = document.getElementById('nav-redirect-accept');
  const cancelBtn = document.getElementById('nav-redirect-cancel');
  if (titleEl) titleEl.textContent = __('redirect_title');
  if (msgEl) msgEl.textContent = __('redirect_message');
  if (acceptBtn) acceptBtn.textContent = __('redirect_accept');
  if (cancelBtn) cancelBtn.textContent = __('redirect_cancel');

  if (typeof lucide !== 'undefined') lucide.createIcons();
  overlay.classList.add('show');

  const cleanup = () => {
    overlay.classList.remove('show');
    acceptBtn.removeEventListener('click', onAccept);
    cancelBtn.removeEventListener('click', onCancel);
  };

  const onAccept = () => {
    cleanup();
    if (!originLocation) return;
    const origin = originLocation.coords;
    let travelMode = 'driving';
    if (modeId === 'bus' || modeId === 'train') travelMode = 'transit';
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin[1]},${origin[0]}&destination=${destLat},${destLng}&travelmode=${travelMode}`;
    window.open(url, '_blank');
  };

  const onCancel = () => {
    cleanup();
  };

  acceptBtn.addEventListener('click', onAccept);
  cancelBtn.addEventListener('click', onCancel);
}

function createNavPanel(modeId) {
  destroyNavPanel();
  const el = document.createElement('div');
  el.id = 'nav-panel';
  el.className = 'nav-panel';
  el.innerHTML = `
    <div class="nav-panel-header">
      <div class="nav-panel-dest">${escHtml(journeyDestName)}</div>
      <div class="nav-panel-mode" id="nav-panel-mode"></div>
    </div>
    <div class="nav-panel-instruction" id="nav-panel-instruction">
      <div class="nav-panel-step-text">${LANG === 'de' ? 'Route berechnet' : 'Route calculated'}</div>
      <div class="nav-panel-step-dist" id="nav-panel-step-dist"></div>
    </div>
    <div class="nav-panel-progress" id="nav-panel-progress">
      <div class="nav-panel-progress-bar" id="nav-panel-progress-bar"></div>
    </div>
    <div class="nav-panel-stats">
      <div class="nav-panel-stat">
        <span class="nav-panel-stat-label">${__('nav_distance_remaining')}</span>
        <span class="nav-panel-stat-value" id="nav-panel-dist-remaining">--</span>
      </div>
      <div class="nav-panel-stat">
        <span class="nav-panel-stat-label">${__('nav_eta')}</span>
        <span class="nav-panel-stat-value" id="nav-panel-eta">--</span>
      </div>
    </div>
    <div class="nav-panel-controls">
      <button class="nav-panel-btn" id="nav-mute-btn" title="${__('nav_mute')}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
      </button>
      <button class="nav-panel-btn nav-panel-stop" id="nav-stop-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/></svg>
        ${__('nav_stop')}
      </button>
    </div>
  `;
  document.body.appendChild(el);

  const mode = MODES.find(m => m.id === modeId);
  const modeLabel = mode ? mode.label : modeId;
  const modeIcon = mode ? mode.icon : 'navigation';
  document.getElementById('nav-panel-mode').innerHTML =
    `<i data-lucide="${modeIcon}" style="width:14px;height:14px;"></i> ${modeLabel}`;
  if (typeof lucide !== 'undefined') lucide.createIcons();

  document.getElementById('nav-stop-btn').onclick = endJourney;
  const muteBtn = document.getElementById('nav-mute-btn');
  muteBtn.onclick = () => {
    navVoiceMuted = !navVoiceMuted;
    muteBtn.innerHTML = navVoiceMuted
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    muteBtn.title = navVoiceMuted ? __('nav_unmute') : __('nav_mute');
  };

  updateNavPanel();
  if (navSteps.length > 0) {
    speakStep(0);
  }
}

function destroyNavPanel() {
  if (navPanel) {
    navPanel.remove();
    navPanel = null;
  }
  const existing = document.getElementById('nav-panel');
  if (existing) existing.remove();
  removeArrowMarker();
}

function updateNavPanel() {
  const instructionEl = document.getElementById('nav-panel-instruction');
  const stepDistEl = document.getElementById('nav-panel-step-dist');
  const distRemainingEl = document.getElementById('nav-panel-dist-remaining');
  const etaEl = document.getElementById('nav-panel-eta');
  const progressBar = document.getElementById('nav-panel-progress-bar');

  if (!instructionEl) return;

  if (navSteps.length > 0 && navStepIndex < navSteps.length) {
    const step = navSteps[navStepIndex];
    const stepText = getStepText(step, navStepIndex);
    instructionEl.querySelector('.nav-panel-step-text').textContent = stepText;
    const stepDist = step.distance || 0;
    const stepDistText = stepDist >= 1000
      ? (stepDist / 1000).toFixed(1) + ' km'
      : Math.round(stepDist) + ' m';
    if (stepDistEl) stepDistEl.textContent = stepDistText;
  }

  if (distRemainingEl) {
    const distKm = (navRemainingDist / 1000);
    distRemainingEl.textContent = distKm >= 1 ? distKm.toFixed(1) + ' km' : Math.round(navRemainingDist) + ' m';
  }

  if (etaEl) {
    const now = new Date();
    const speed = AVG_SPEEDS[journeyMode] || 15;
    const remainingMin = speed > 0 ? Math.round((navRemainingDist / 1000) / speed * 60) : 0;
    const eta = new Date(now.getTime() + remainingMin * 60000);
    etaEl.textContent = eta.toLocaleTimeString(LANG === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  }

  if (progressBar && navTotalDist > 0) {
    const pct = Math.max(0, Math.min(100, ((navTotalDist - navRemainingDist) / navTotalDist) * 100));
    progressBar.style.width = pct + '%';
  }
}

function getStepText(step, index) {
  const t = step.maneuver?.type || 'unknown';
  const m = step.maneuver?.modifier || '';
  const name = step.name || '';
  const isDe = LANG === 'de';

  if (t === 'depart') {
    const dir = getBearingName(step.maneuver?.bearing_after || 0);
    return isDe
      ? (dir ? `Richtung ${dir} ${name ? `auf ${name}` : ''}` : `${name ? `Auf ${name} starten` : 'Starten'}`)
      : (dir ? `Head ${dir}${name ? ` on ${name}` : ''}` : `Start${name ? ` on ${name}` : ''}`);
  }
  if (t === 'arrive') {
    const side = m === 'right' ? (isDe ? '(rechte Seite)' : '(right side)')
      : m === 'left' ? (isDe ? '(linke Seite)' : '(left side)') : '';
    return isDe ? `Angekommen${side ? ' ' + side : ''}` : `Arrived${side ? ' ' + side : ''}`;
  }
  if (t === 'turn' || t === 'end of road') {
    const dir = m === 'left' ? (isDe ? 'Links' : 'Left')
      : m === 'right' ? (isDe ? 'Rechts' : 'Right')
      : m === 'straight' ? (isDe ? 'Geradeaus' : 'Straight')
      : m === 'sharp left' ? (isDe ? 'Scharf links' : 'Sharp left')
      : m === 'sharp right' ? (isDe ? 'Scharf rechts' : 'Sharp right')
      : m === 'slight left' ? (isDe ? 'Leicht links' : 'Slight left')
      : m === 'slight right' ? (isDe ? 'Leicht rechts' : 'Slight right')
      : m === 'uturn' ? (isDe ? 'Wenden' : 'U-turn')
      : m;
    return isDe
      ? `${dir} abbiegen${name ? ` auf ${name}` : ''}`
      : `Turn ${dir.toLowerCase()}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'continue' || t === 'new name') {
    return isDe
      ? `Geradeaus${name ? ` auf ${name}` : ''}`
      : `Continue straight${name ? ` on ${name}` : ''}`;
  }
  if (t === 'roundabout' || t === 'rotary') {
    const exit = step.maneuver?.exit || 1;
    return isDe
      ? `In den Kreisverkehr, ${exit}. Ausfahrt${name ? ` auf ${name}` : ''}`
      : `Enter roundabout, exit ${exit}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'fork') {
    const dir = m === 'left' ? (isDe ? 'links' : 'left') : (isDe ? 'rechts' : 'right');
    return isDe
      ? `Links halten${name ? ` auf ${name}` : ''}`
      : `Keep ${dir}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'merge') {
    return isDe
      ? `Einfädeln${name ? ` auf ${name}` : ''}`
      : `Merge${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'ramp') {
    const dir = m === 'left' ? (isDe ? 'links' : 'left') : (isDe ? 'rechts' : 'right');
    return isDe
      ? `Auffahrt ${dir}s nehmen${name ? ` auf ${name}` : ''}`
      : `Take the ramp ${dir}${name ? ` onto ${name}` : ''}`;
  }
  if (t === 'notification') {
    return name || (isDe ? 'Hinweis' : 'Note');
  }
  return name || (isDe ? 'Weiter' : 'Continue');
}

function getBearingName(degrees) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(degrees / 45) % 8;
  const names = {
    de: ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'],
    en: ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest']
  };
  return (names[LANG] || names.en)[idx];
}

function speakStep(stepIndex) {
  if (navVoiceMuted || navIsSpeaking || stepIndex >= navSteps.length) return;

  const step = navSteps[stepIndex];
  if (!step) return;
  if (stepIndex === navSteps.length - 1 && step.maneuver?.type === 'arrive') {
    speak(__('voice_arrive'));
    return;
  }

  const t = step.maneuver?.type || 'unknown';
  const m = step.maneuver?.modifier || '';
  const name = step.name || '';
  const dist = step.distance || 0;
  const isDe = LANG === 'de';

  if (t === 'depart') {
    const dir = getBearingName(step.maneuver?.bearing_after || 0);
    const text = isDe
      ? `${__('voice_head')} ${dir}${name ? ` ${__('voice_onto')} ${name}` : ''}`
      : `${__('voice_head')} ${dir}${name ? ` ${__('voice_onto')} ${name}` : ''}`;
    speak(text);
    return;
  }

  const distText = dist >= 1000
    ? `${(dist / 1000).toFixed(1)} ${__('voice_km')}`
    : `${Math.round(dist)} ${__('voice_meters')}`;

  let dirText = '';
  if (t === 'turn' || t === 'end of road') {
    if (m === 'left') dirText = __('voice_turn_left');
    else if (m === 'right') dirText = __('voice_turn_right');
    else if (m === 'straight') dirText = __('voice_continue');
    else if (m === 'sharp left') dirText = isDe ? 'Scharf links abbiegen' : 'Turn sharp left';
    else if (m === 'sharp right') dirText = isDe ? 'Scharf rechts abbiegen' : 'Turn sharp right';
    else if (m === 'slight left') dirText = isDe ? 'Leicht links abbiegen' : 'Turn slight left';
    else if (m === 'slight right') dirText = isDe ? 'Leicht rechts abbiegen' : 'Turn slight right';
    else if (m === 'uturn') dirText = isDe ? 'Wenden Sie' : 'Make a U-turn';
    else dirText = __('voice_turn_left');
  } else if (t === 'continue' || t === 'new name') {
    dirText = __('voice_continue');
  } else if (t === 'roundabout' || t === 'rotary') {
    const exit = step.maneuver?.exit || 1;
    dirText = isDe
      ? `${__('voice_roundabout')}, ${exit}. Ausfahrt`
      : `${__('voice_roundabout')}, exit ${exit}`;
  } else if (t === 'fork') {
    dirText = isDe
      ? (m === 'left' ? 'Links halten' : 'Rechts halten')
      : (m === 'left' ? 'Keep left' : 'Keep right');
  } else {
    dirText = __('voice_continue');
  }

  const fullText = isDe
    ? `${dirText} ${__('voice_in')} ${distText}${name ? ` ${__('voice_onto')} ${name}` : ''}`
    : `${dirText} ${__('voice_in')} ${distText}${name ? ` ${__('voice_onto')} ${name}` : ''}`;

  speak(fullText);
}

function speak(text) {
  if (navVoiceMuted || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LANG === 'de' ? 'de-DE' : 'en-US';
  utterance.rate = 0.9;
  utterance.pitch = 1.0;
  navIsSpeaking = true;
  utterance.onend = () => { navIsSpeaking = false; };
  utterance.onerror = () => { navIsSpeaking = false; };
  speechSynthesis.speak(utterance);
}

function updateNavProgress(lng, lat, heading) {
  if (!journeyActive || !navRouteData || navSteps.length === 0) return;

  const dest = journeyDestination;
  if (!dest) return;

  const distToDest = haversineDistance(lat, lng, dest[1], dest[0]);
  if (distToDest < 30) {
    navRemainingDist = 0;
    navRemainingDuration = 0;
    updateNavPanel();
    if (!navIsSpeaking) {
      speak(__('voice_arrive'));
    }
    createArrowMarker(lng, lat, heading);
    return;
  }

  createArrowMarker(lng, lat, heading);

  const destCoords = [dest[0], dest[1]];
  const routeCoords = navRouteData.geometry?.coordinates || [];
  navRemainingDist = 0;
  let closestStepIdx = navStepIndex;

  if (routeCoords.length > 0) {
    let minDist = Infinity;
    let minIdx = 0;
    for (let i = 0; i < routeCoords.length; i++) {
      const d = haversineDistance(lat, lng, routeCoords[i][1], routeCoords[i][0]);
      if (d < minDist) { minDist = d; minIdx = i; }
    }

    if (minDist > 50) {
      maybeRecalculate(lng, lat);
      return;
    }

    for (let i = minIdx; i < routeCoords.length - 1; i++) {
      const c1 = routeCoords[i];
      const c2 = routeCoords[i + 1];
      navRemainingDist += haversineDistance(c1[1], c1[0], c2[1], c2[0]);
    }
  }

  const speed = AVG_SPEEDS[journeyMode] || 15;
  navRemainingDuration = speed > 0 ? (navRemainingDist / 1000) / speed * 3600 : 0;

  let newStepIdx = 0;
  let stepDistAccum = 0;
  const steps = navSteps;
  for (let i = 0; i < steps.length; i++) {
    stepDistAccum += steps[i].distance || 0;
    if (navTotalDist - navRemainingDist <= stepDistAccum) {
      newStepIdx = i;
      break;
    }
    if (i >= steps.length - 1) newStepIdx = steps.length - 1;
  }

  if (newStepIdx !== navStepIndex && newStepIdx < steps.length) {
    navStepIndex = newStepIdx;
    speakStep(navStepIndex);
  }

  updateNavPanel();
}

function maybeRecalculate(lng, lat) {
  const resultEl = document.getElementById('distance-result');
  if (!journeyActive || !journeyDestination) return;

  if (resultEl) {
    resultEl.innerHTML = `<div class="halal-sb-loading">${__('nav_recalculating')}</div>`;
  }

  const origin = [lng, lat];
  const dest = journeyDestination;
  const mode = MODES.find(m => m.id === journeyMode);
  if (!mode) return;

  const url = `${OSRM_BASE}/${mode.osrm}/${origin[0]},${origin[1]};${dest[0]},${dest[1]}?overview=full&geometries=geojson&steps=true`;

  fetch(url).then(res => res.json()).then(data => {
    if (data.code === 'Ok' && data.routes?.[0]) {
      const route = data.routes[0];
      navRouteData = route;
      navSteps = route.legs?.[0]?.steps || [];
      navStepIndex = 0;
      navTotalDist = route.distance || 0;
      navTotalDuration = route.duration || 0;
      navRemainingDist = route.distance || 0;
      navRemainingDuration = route.duration || 0;

      if (map && map.getSource('route-line')) {
        map.getSource('route-line').setData({
          type: 'Feature',
          properties: {},
          geometry: route.geometry
        });
      }

      updateNavPanel();
      if (navSteps.length > 0) {
        setTimeout(() => speakStep(0), 500);
      }

      if (resultEl) {
        resultEl.innerHTML = `<div class="halal-sb-loading" style="color:var(--text-muted);font-size:11px;">${__('nav_recalculating')} ${(route.distance / 1000).toFixed(1)} km</div>`;
        setTimeout(() => {
          if (resultEl) resultEl.innerHTML = '';
        }, 4000);
      }
    }
  }).catch(() => {});
}

function createArrowMarker(lng, lat, heading) {
  if (!map) return;
  if (navArrowMarker) {
    navArrowMarker.setLngLat([lng, lat]);
    const el = navArrowMarker.getElement();
    const inner = el.querySelector('.nav-arrow-inner');
    if (inner) inner.style.transform = `rotate(${heading}deg)`;
    return;
  }
  const el = document.createElement('div');
  el.className = 'nav-arrow-marker';
  el.innerHTML = `<div class="nav-arrow-inner" style="transform:rotate(${heading}deg)">
    <svg width="28" height="28" viewBox="0 0 24 24" fill="#3b82f6" stroke="#fff" stroke-width="1.5">
      <path d="M12 2L4 12h5v10h6V12h5z"/>
    </svg>
  </div>`;
  navArrowMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
    .setLngLat([lng, lat])
    .addTo(map);
}

function removeArrowMarker() {
  if (navArrowMarker) {
    navArrowMarker.remove();
    navArrowMarker = null;
  }
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
