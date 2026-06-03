'use strict';

/* ====== Business List Drawer ====== */
let listDrawerState = 'collapsed';
let isDraggingList = false;
let listStartY = 0;
let listDragDistance = 0;

function setupListDrawer() {
  const handle = document.getElementById('ld-handle');
  const closeBtn = document.getElementById('ld-close');
  if (!handle) return;
  handle.addEventListener('pointerdown', onListPointerDown);
  handle.addEventListener('click', cycleListState);
  if (closeBtn) {
    closeBtn.addEventListener('click', e => {
      e.stopPropagation();
      setListState('collapsed');
      const drawer = document.getElementById('list-drawer');
      if (drawer) drawer.classList.add('ld-hidden');
    });
  }
}

function getListOffset(state) {
  const drawer = document.getElementById('list-drawer');
  const dh = drawer?.offsetHeight || 400;
  const vh = window.innerHeight;
  if (state === 'collapsed') return dh - 80;
  if (state === 'medium') return Math.max(dh - vh * 0.35, 0);
  return 0;
}

function setListState(state) {
  listDrawerState = state;
  const drawer = document.getElementById('list-drawer');
  if (drawer) {
    drawer.className = state;
    drawer.style.transform = '';
    drawer.style.transition = '';
  }
}

function cycleListState() {
  if (listDragDistance > 10) return;
  const states = ['collapsed', 'medium', 'full'];
  const idx = states.indexOf(listDrawerState);
  setListState(states[(idx + 1) % states.length]);
}

function onListPointerDown(e) {
  if (e.button !== 0) return;
  isDraggingList = true;
  listStartY = e.clientY;
  listDragDistance = 0;
  const handle = document.getElementById('ld-handle');
  if (handle) handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function openListDrawer() {
  closeAllDrawers();
  const drawer = document.getElementById('list-drawer');
  if (drawer) drawer.classList.remove('ld-hidden');
  setListState('full');
  renderBusinessList();
}

function toggleAdsDrawer() {
  const drawer = document.getElementById('discovery-drawer');
  if (!drawer) return;
  if (typeof hasLocationSelected === 'function' && !hasLocationSelected()) {
    _pendingDrawerAction = toggleAdsDrawer;
    showLocationPopup();
    return;
  }
  if (drawer.classList.contains('dd-hidden') || drawerDismissed) {
    closeAllDrawers();
    drawer.classList.remove('dd-hidden');
    drawerDismissed = false;
    setDrawerState('full');
    renderSponsoredCards();
  } else {
    dismissDrawer();
  }
}

function renderBusinessList() {
  const body = document.getElementById('ld-body');
  if (!body) return;

  var ldState = document.getElementById('ld-state-filter');
  var ldCity = document.getElementById('ld-city-filter');
  const stateFilter = ldState ? ldState.value : (document.getElementById('state-filter')?.value || 'all');
  const cityFilter = ldCity ? ldCity.value : (document.getElementById('city-filter')?.value || 'all');
  const catFilter = document.getElementById('ld-cat-filter')?.value || document.getElementById('category-filter')?.value || 'all';
  var ldSub = document.getElementById('ld-subcat-filter');
  const subFilter = ldSub ? ldSub.value : (document.getElementById('subcategory-filter')?.value || 'all');
  const searchInput = document.getElementById('ld-search') || document.getElementById('search-input');
  const q = (searchInput?.value || '').toLowerCase().trim();

  let filtered = allBusinesses.filter(b => {
    if (stateFilter !== 'all') {
      const bizState = b.state || GERMAN_STATES.find(s => s.cities.includes(b.city))?.name || '';
      if (bizState !== stateFilter) return false;
    }
    if (cityFilter !== 'all' && (b.city || '') !== cityFilter) return false;
    if (catFilter !== 'all' && b.category !== catFilter) return false;
    if (subFilter !== 'all' && b.subcategory !== subFilter) return false;
    if (q) {
      const searchStr = [b.name, b.street, b.city, b.address, b.description, b.subcategory, b.shop_name].filter(Boolean).join(' ').toLowerCase();
      if (!searchStr.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    body.innerHTML = '<div class="dd-empty">' + (LANG === 'de' ? 'Keine Unternehmen gefunden' : 'No businesses found') + '</div>';
    return;
  }

  body.innerHTML = filtered.map(b => {
    const catInfo = getCategoryInfo(b.category);
    const catIcon = catInfo?.icon || '<i data-lucide="store" width="14" height="14" style="vertical-align:middle;"></i>';
    const label = b.category ? (CAT_LABELS[b.category] || b.category) : '';
    const coverImg = b.thumbnail_image_url || b.image || b.logo || '';
    const imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(b.name) + '" loading="lazy" />'
      : '<div class="dd-card-img" style="font-size:24px;">' + catIcon + '</div>';
    const logoUrl = b.logo || '';
    const logoHtml = logoUrl
      ? '<img class="dd-card-logo" src="' + logoUrl + '" alt="" loading="lazy" />'
      : '<div class="dd-card-logo" style="font-size:16px;line-height:1;">' + catIcon + '</div>';

    const websiteUrl = b.website || '';
    const websiteBtn = websiteUrl
      ? '<button class="dd-card-btn open-website" data-biz-id="' + b.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card" data-biz-id="' + b.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div class="dd-card-cat" style="color:' + (catInfo?.color || '#06b6d4') + ';display:flex;align-items:center;gap:4px;">' + catIcon + ' ' + label + (b.subcategory ? ' · ' + b.subcategory : '') + '</div>'
      + '<div class="dd-card-name-row">'
      + logoHtml
      + '<div style="flex:1;min-width:0;">'
      + '<div class="dd-card-name">' + escHtml(b.name) + '</div>'
      + '<div style="font-size:10px;color:var(--text-primary);display:flex;align-items:center;gap:2px;"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> ' + escHtml(b.city || '') + (b.state ? ', ' + escHtml(b.state) : '') + '</div>'
      + (b.halal_score > 0 ? '<div style="margin-top:2px;">' + renderHalalBadge(b.halal_score, b.halal_badge) + '</div>' : '')
      + '</div>'
      + '</div>'
      + (b.description ? '<div class="dd-card-desc">' + escHtml(b.description) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn list-status' + (businessStories[b.id] ? ' has-story' : '') + '" data-biz-id="' + b.id + '" title="' + (LANG === 'de' ? 'Status ansehen' : 'View Status') + '">'
        + '<span class="ls-dot' + (businessStories[b.id] ? ' ls-live' : '') + '"></span> '
        + (LANG === 'de' ? 'Status' : 'Status')
        + '</button>'
      + '<button class="dd-card-btn list-open-biz" data-biz-id="' + b.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn list-directions" data-biz-id="' + b.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + '</div></div></div>';
  }).join('');

  body.querySelectorAll('.list-open-biz').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz) { setListState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    });
  });
  body.querySelectorAll('.list-directions').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz) { setListState('collapsed'); openSidebar(biz); }
    });
  });
  body.querySelectorAll('.open-website').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const biz = allBusinesses.find(x => x.id === btn.dataset.bizId);
      if (biz && biz.website) {
        let url = biz.website;
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });
  body.querySelectorAll('.list-status').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const bizId = btn.dataset.bizId;
      if (bizId && businessStories[bizId]) {
        setListState('collapsed');
        openStoryViewer(bizId);
      }
    });
  });
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ====== Sponsored Discovery Drawer ====== */
let drawerState = 'collapsed';
let isDraggingDrawer = false;
let drawerStartY = 0;
let drawerDismissed = false;
let lastAdCount = 0;

function getStateOffset(state) {
  const drawer = document.getElementById('discovery-drawer');
  const dh = drawer?.offsetHeight || 400;
  const vh = window.innerHeight;
  if (state === 'collapsed') return dh - 80;
  if (state === 'medium') return Math.max(dh - vh * 0.35, 0);
  return 0;
}

function setupDiscoveryDrawer() {
  const handle = document.getElementById('dd-handle');
  const closeBtn = document.getElementById('dd-close');
  const drawer = document.getElementById('discovery-drawer');
  if (!drawer || !handle) return;

  handle.addEventListener('pointerdown', onDrawerPointerDown);
  handle.addEventListener('click', cycleDrawerState);
  if (closeBtn) {
    closeBtn.addEventListener('click', e => {
      e.stopPropagation();
      dismissDrawer();
    });
  }
  document.documentElement.style.setProperty('--dd-handle-h', '4px');
}

function dismissDrawer() {
  setDrawerState('collapsed');
  const drawer = document.getElementById('discovery-drawer');
  if (drawer) drawer.classList.add('dd-hidden');
  drawerDismissed = true;
}

let drawerDragDistance = 0;

function onDrawerPointerDown(e) {
  if (e.button !== 0) return;
  isDraggingDrawer = true;
  drawerStartY = e.clientY;
  drawerDragDistance = 0;
  const handle = document.getElementById('dd-handle');
  handle.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function onDrawerPointerMove(e) {
  if (isDraggingList) {
    const drawer = document.getElementById('list-drawer');
    const delta = e.clientY - listStartY;
    listDragDistance = Math.abs(delta);
    const base = getListOffset(listDrawerState);
    const clamped = Math.max(0, base + delta);
    drawer.style.transform = 'translateY(' + clamped + 'px)';
    drawer.style.transition = 'none';
    return;
  }
  if (!isDraggingDrawer) return;
  const drawer = document.getElementById('discovery-drawer');
  const delta = e.clientY - drawerStartY;
  drawerDragDistance = Math.abs(delta);
  const base = getStateOffset(drawerState);
  const clamped = Math.max(0, base + delta);
  drawer.style.transform = 'translateY(' + clamped + 'px)';
  drawer.style.transition = 'none';
}

function onDrawerPointerUp(e) {
  if (isDraggingList) {
    isDraggingList = false;
    const drawer = document.getElementById('list-drawer');
    drawer.style.transition = '';
    drawer.style.transform = '';
    const delta = e.clientY - listStartY;
    const threshold = 80;

    if (listDrawerState === 'collapsed' && delta < -threshold) setListState('medium');
    else if (listDrawerState === 'medium' && delta < -threshold) setListState('full');
    else if (listDrawerState === 'medium' && delta > threshold) setListState('collapsed');
    else if (listDrawerState === 'full' && delta > threshold) setListState('medium');
    else setListState(listDrawerState);
    return;
  }
  if (!isDraggingDrawer) return;
  isDraggingDrawer = false;
  const drawer = document.getElementById('discovery-drawer');
  drawer.style.transition = '';
  drawer.style.transform = '';
  const delta = e.clientY - drawerStartY;
  const threshold = 80;

  if (drawerState === 'collapsed' && delta < -threshold) setDrawerState('medium');
  else if (drawerState === 'medium' && delta < -threshold) setDrawerState('full');
  else if (drawerState === 'medium' && delta > threshold) setDrawerState('collapsed');
  else if (drawerState === 'full' && delta > threshold) setDrawerState('medium');
  else setDrawerState(drawerState);
}

function cycleDrawerState() {
  if (drawerDragDistance > 10) return;
  const states = ['collapsed', 'medium', 'full'];
  const idx = states.indexOf(drawerState);
  setDrawerState(states[(idx + 1) % states.length]);
}

document.addEventListener('pointermove', onDrawerPointerMove);
document.addEventListener('pointerup', onDrawerPointerUp);

function setupJobsDrawer() {
  const closeBtn = document.getElementById('jd-close');
  const handle = document.getElementById('jd-handle');
  if (closeBtn) {
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closeJobsDrawer(); });
  }
  if (handle) {
    handle.addEventListener('click', toggleJobsDrawer);
  }
}

function setDrawerState(state) {
  drawerState = state;
  const drawer = document.getElementById('discovery-drawer');
  if (drawer) {
    drawer.className = state;
    drawer.style.transform = '';
    drawer.style.transition = '';
  }
}

function isAdActive(ad) {
  // Respect explicit status field from ads.json
  if (ad.status === 'active') return true;
  if (ad.status === 'inactive') return false;
  // Fallback date-range check for legacy entries without status
  const now = new Date();
  const start = ad.startDate ? new Date(ad.startDate) : null;
  const end = ad.endDate ? new Date(ad.endDate) : null;
  if (start && now < start) return false;
  if (end && now > end) return false;
  return true;
}

function getContextualAds() {
  const stateFilter = document.getElementById('state-filter')?.value || 'all';
  const cityFilter = document.getElementById('city-filter')?.value || 'all';
  const catFilter = document.getElementById('category-filter')?.value || 'all';
  const subFilter = document.getElementById('subcategory-filter')?.value || 'all';

  const noLocationFilter = cityFilter === 'all' && stateFilter === 'all';

  const now = new Date();

  const activeAds = adData.filter(a => isAdActive(a));

  const isCityInState = (city, state) => {
    if (!state || state === 'all') return false;
    const st = GERMAN_STATES.find(s => s.name === state);
    return st ? st.cities.includes(city) : false;
  };

  const matchCity = a => {
    if (cityFilter === 'all') return true;
    if (!a.targetCities || a.targetCities.length === 0) return true;
    if (a.targetCities.includes(cityFilter)) return true;
    // Radius fallback: check if any target city is within RADIUS_KM
    var selCoords = getSelectedCoords();
    if (selCoords) {
      for (var i = 0; i < a.targetCities.length; i++) {
        var tc = CITY_COORDS[a.targetCities[i]];
        if (tc) {
          var d = getDistance(selCoords.lat, selCoords.lng, tc[1], tc[0]);
          if (d <= RADIUS_KM) return true;
        }
      }
    }
    return false;
  };

  const matchState = a => {
    if (stateFilter === 'all') return true;
    if (!a.targetCities || a.targetCities.length === 0) return true;
    return a.targetCities.some(c => isCityInState(c, stateFilter));
  };

  const matchLoc = a => matchCity(a) && (cityFilter !== 'all' || matchState(a));

  const matchCat = a => {
    if (catFilter === 'all') return true;
    if (!a.targetCategories || a.targetCategories.length === 0) return true;
    return a.targetCategories.includes(catFilter);
  };

  const matchSub = a => {
    if (subFilter === 'all') return true;
    if (!a.targetSubcategories || a.targetSubcategories.length === 0) return true;
    return a.targetSubcategories.includes(subFilter);
  };

  const hasGeoOverlap = a => {
    if (cityFilter !== 'all') {
      if (a.targetCities?.includes(cityFilter)) return true;
      var selC = getSelectedCoords();
      if (selC && a.targetCities) {
        for (var i = 0; i < a.targetCities.length; i++) {
          var tc = CITY_COORDS[a.targetCities[i]];
          if (tc) { var dd = getDistance(selC.lat, selC.lng, tc[1], tc[0]); if (dd <= RADIUS_KM) return true; }
        }
      }
      return false;
    }
    if (stateFilter !== 'all') return a.targetCities?.some?.(c => isCityInState(c, stateFilter));
    return false;
  };

  const sortAds = (arr) => arr.sort((a, b) => {
    const pA = a.priority || 3;
    const pB = b.priority || 3;
    if (pA !== pB) return pA - pB;
    const sA = a.isSponsored ? 0 : 1;
    const sB = b.isSponsored ? 0 : 1;
    if (sA !== sB) return sA - sB;
    const dA = a.startDate ? new Date(a.startDate).getTime() : 0;
    const dB = b.startDate ? new Date(b.startDate).getTime() : 0;
    if (dA !== dB) return dB - dA;
    const gA = hasGeoOverlap(a) ? 0 : 1;
    const gB = hasGeoOverlap(b) ? 0 : 1;
    return gA - gB;
  });

  let filtered = activeAds.filter(a => matchLoc(a) && matchCat(a) && matchSub(a));
  if (filtered.length > 0) return sortAds(filtered);

  if (subFilter !== 'all') {
    filtered = activeAds.filter(a => matchLoc(a) && matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);

    if (noLocationFilter) {
      filtered = activeAds.filter(a => matchCat(a));
      if (filtered.length > 0) return sortAds(filtered);
    }
  }

  if (catFilter !== 'all') {
    filtered = activeAds.filter(a => matchLoc(a) && matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (cityFilter !== 'all') {
    filtered = activeAds.filter(a => matchCity(a));
    if (filtered.length > 0) return sortAds(filtered);
  }
  if (stateFilter !== 'all') {
    filtered = activeAds.filter(a => matchState(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (catFilter !== 'all' && noLocationFilter) {
    filtered = activeAds.filter(a => matchCat(a));
    if (filtered.length > 0) return sortAds(filtered);
  }

  if (noLocationFilter && catFilter === 'all') {
    return sortAds([...activeAds]);
  }

  return [];
}

function renderSponsoredCards() {
  const body = document.getElementById('dd-body');
  const drawer = document.getElementById('discovery-drawer');
  if (!body) return;

  if (drawerDismissed) return;

  var searchInput = document.getElementById('dd-search');
  var q = searchInput ? searchInput.value.toLowerCase().trim() : '';
  var catF = document.getElementById('dd-cat-filter');
  var selCat = catF ? catF.value : 'all';
  var subF = document.getElementById('dd-subcat-filter');
  var selSub = subF ? subF.value : 'all';
  var ddState = document.getElementById('dd-state-filter');
  var selDdState = ddState ? ddState.value : 'all';
  var ddCity = document.getElementById('dd-city-filter');
  var selDdCity = ddCity ? ddCity.value : 'all';

  const ads = getContextualAds().filter(function(a) {
    if (selCat !== 'all') {
      var catId = (a.category || (a.targetCategories && a.targetCategories[0]) || '');
      if (catId !== selCat) return false;
    }
    if (selSub !== 'all') {
      var sub = (a.subcategory || (a.targetSubcategories && a.targetSubcategories[0]) || '');
      if (sub !== selSub) return false;
    }
    if (q) {
      var name = (a.businessName || a.title || a.name || '').toLowerCase();
      if (!name.includes(q)) return false;
    }
    if (selDdCity !== 'all') {
      var cities = a.targetCities || [];
      if (!cities.includes(selDdCity)) return false;
    }
    return true;
  });
  if (ads.length === 0) {
    body.innerHTML = '<div class="dd-empty">'
      + '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.4;margin-bottom:8px"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
      + '<span>' + (LANG === 'de' ? 'Keine Anzeigen gefunden' : 'No ads found') + '</span>'
      + '</div>';
    return;
  }

  body.innerHTML = ads.map(a => {
    const isAd = a.status && !a.hasOwnProperty('sponsored');
    const name = isAd ? (a.businessName || a.title) : a.name;
    const catId = isAd ? (a.category || (a.targetCategories && a.targetCategories[0]) || '') : a.category;
    const subcat = isAd ? (a.subcategory || (a.targetSubcategories && a.targetSubcategories[0]) || '') : a.subcategory;
    const desc = isAd ? (a.shortDescription || a.offerDetails || '') : a.description;
    let coverImg = isAd ? a.bannerImageUrl : (a.image || '');
    const matchedBiz = allBusinesses.find(b => {
      const bizName = isAd ? a.businessName : a.name;
      return b.name === bizName || bizName.startsWith(b.name) || bizName.includes(b.name);
    });
    if (isAd && !coverImg && matchedBiz) {
      coverImg = matchedBiz.thumbnail_image_url || matchedBiz.image || '';
    }
    const bizLogo = isAd ? (a.companyLogoUrl || (matchedBiz && matchedBiz.logo) || '') : (a.logo || '');
    const imgHtml = coverImg
      ? '<img class="dd-card-img" src="' + coverImg + '" alt="' + escHtml(name) + '" loading="lazy" />'
      : '<div class="dd-card-img"></div>';
    const catInfo = getCategoryInfo(catId);
    const catIcon = catInfo?.icon || '<i data-lucide="store" width="14" height="14" style="vertical-align:middle;"></i>';
    const catLabel = catId ? (CAT_LABELS[catId] || catId) : (LANG === 'de' ? 'Angebot' : 'Offer');

    const logoHtml = bizLogo
      ? '<img class="dd-card-logo" src="' + bizLogo + '" alt="" loading="lazy" />'
      : '<div class="dd-card-logo" style="font-size:16px;line-height:1;">' + catIcon + '</div>';

    const bizWebsite = isAd
      ? (a.website || a.ctaLink || (matchedBiz && matchedBiz.website) || '')
      : (a.website || (matchedBiz && matchedBiz.website) || '');

    const websiteBtn = bizWebsite
      ? '<button class="dd-card-btn website-click" data-id="' + a.id + '">'
        + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg> '
        + (LANG === 'de' ? 'Webseite' : 'Website')
        + '</button>'
      : '';

    return '<div class="dd-card" data-ad-id="' + a.id + '">'
      + imgHtml
      + '<div class="dd-card-body">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">'
      + '<div class="dd-card-cat" style="color:' + (catInfo?.color || '#06b6d4') + ';display:flex;align-items:center;gap:4px;">' + catIcon + ' ' + catLabel + '</div>'
      + '<span class="dd-sponsored-badge" style="margin:0;"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' + (LANG === 'de' ? 'Anzeige' : 'Ad') + '</span>'
      + '</div>'
      + '<div class="dd-card-name-row">'
      + logoHtml
      + '<div style="flex:1;min-width:0;">'
      + '<div class="dd-card-name">' + escHtml(name) + '</div>'
      + (subcat ? '<div style="font-size:10px;color:' + (catInfo?.color || '#06b6d4') + ';">' + escHtml(subcat) + '</div>' : '')
      + '</div>'
      + '</div>'
      + (desc ? '<div class="dd-card-desc">' + escHtml(desc) + '</div>' : '')
      + '<div class="dd-card-actions">'
      + '<button class="dd-card-btn open-business" data-id="' + a.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> '
      + (LANG === 'de' ? 'Details' : 'Details')
      + '</button>'
      + '<button class="dd-card-btn get-directions" data-id="' + a.id + '">'
      + '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg> '
      + (LANG === 'de' ? 'Route' : 'Directions')
      + '</button>'
      + websiteBtn
      + '</div></div></div>';
  }).join('');

  body.querySelectorAll('.open-business').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      trackAdEvent(btn.dataset.id, 'open');
      const a = adData.find(x => x.id === btn.dataset.id);
      let biz = null;
      if (a) biz = allBusinesses.find(b => b.name === a.businessName || b.id === a.business_id);
      if (!biz) biz = allBusinesses.find(b => b.id === btn.dataset.id);
      if (biz) { setDrawerState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    });
  });
  body.querySelectorAll('.get-directions').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      trackAdEvent(btn.dataset.id, 'directions');
      const a = adData.find(x => x.id === btn.dataset.id);
      let biz = null;
      if (a) biz = allBusinesses.find(b => b.name === a.businessName || b.id === a.business_id);
      if (!biz) biz = allBusinesses.find(b => b.id === btn.dataset.id);
      if (biz) { setDrawerState('collapsed'); openSidebar(biz); }
    });
  });
  body.querySelectorAll('.website-click').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const a = adData.find(x => x.id === btn.dataset.id);
      let url = '';
      if (a) {
        url = a.website || a.ctaLink || '';
        if (!url) {
          const biz = allBusinesses.find(b => b.name === a.businessName);
          if (biz) url = biz.website || '';
        }
      } else {
        const biz = allBusinesses.find(b => b.name === btn.dataset.id);
        if (biz) url = biz.website || '';
      }
      if (url) {
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
        window.open(url, '_blank');
      }
    });
  });

  setTimeout(() => { ads.forEach(a => trackAdEvent(a.id, 'impression')); }, 500);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function filterAds() {
  renderSponsoredCards();
}

function populateAdsFilters() {
  var catFilter = document.getElementById('dd-cat-filter');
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

function filterList() {
  renderBusinessList();
}

function populateListFilters() {
  var catFilter = document.getElementById('ld-cat-filter');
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

function trackAdEvent(businessId, action) {
  try {
    const payload = { business_id: businessId, action, ts: new Date().toISOString(), page: 'map' };
    navigator.sendBeacon('api/track-ad.php', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  } catch (e) {}
}

async function fetchWeather() {
  const iconEls = document.querySelectorAll('.dd-weather-icon, .ld-weather-icon, .jd-weather-icon');
  const tempEls = document.querySelectorAll('.dd-weather-temp, .ld-weather-temp, .jd-weather-temp');
  const cityEls = document.querySelectorAll('#dd-w-city, #ld-w-city, #jd-w-city, #ed-w-city');
  if (!iconEls.length || !tempEls.length) return;

  const cityFilter = document.getElementById('city-filter');
  const city = cityFilter?.value && cityFilter.value !== 'all' ? cityFilter.value : 'Hannover';
  cityEls.forEach(el => el.textContent = city);

  try {
    const res = await fetch('https://wttr.in/' + encodeURIComponent(city) + '?format=j1');
    if (!res.ok) throw new Error('Weather fetch failed');
    const data = await res.json();
    const current = data.current_condition?.[0];
    if (current) {
      const temp = current.temp_C + '°';
      const label = getWeatherLabel(parseInt(current.weatherCode));
      tempEls.forEach(el => el.textContent = temp);
      iconEls.forEach(el => el.textContent = label);
    }
  } catch {
    tempEls.forEach(el => el.textContent = '--°');
    iconEls.forEach(el => el.textContent = '--');
  }
}

function getWeatherLabel(code) {
  if (code >= 200 && code < 300) return 'Gewitter';
  if (code >= 300 && code < 400) return 'Niesel';
  if (code >= 500 && code < 600) return 'Regen';
  if (code >= 600 && code < 700) return 'Schnee';
  if (code >= 700 && code < 800) return 'Nebel';
  if (code === 800) return 'Sonne';
  if (code <= 802) return 'Wolken';
  return 'Bedeckt';
}

window.toggleAdsDrawer = toggleAdsDrawer;
window.getHasLocation = function() {
  var cityVal = document.getElementById('city-filter')?.value;
  if (cityVal && cityVal !== 'all') return true;
  if (userLocation && Array.isArray(userLocation)) return true;
  return false;
};
