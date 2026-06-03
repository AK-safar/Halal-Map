<?php require_once __DIR__ . '/inc/seo.php'; ?><!doctype html>
<html lang="de">
<head><?php renderSeoMetaTags('map'); ?>
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4/dist/maplibre-gl.css" />
  <script src="https://unpkg.com/maplibre-gl@4/dist/maplibre-gl.js"></script>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="css/main.css" />
  <link rel="stylesheet" href="css/output.css" />
  <link rel="stylesheet" href="css/map.css" />
  <link rel="stylesheet" href="css/cookie-banner.css" />
  <script src="https://unpkg.com/lucide@latest"></script>

</head>
<body>
<div id="halal-map-root">

  <div id="map"></div>

  <button id="journey-cancel-fab" class="journey-cancel-fab is-hidden" title="Cancel Journey">
    <span class="jcf-inner">
      <i data-lucide="x-circle" class="map-inline-icon-sm"></i>
      <span class="jcf-label">Cancel</span>
    </span>
  </button>

  <div id="search-bar" class="glass sb-collapsed">
    <div id="sb-body">
      <div class="map-toolbar">
        <button id="hamburger-btn" class="map-icon-btn map-square-btn" title="Menu" aria-label="Open menu">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <span class="map-spacer"></span>
        <button id="lang-toggle" class="map-icon-btn map-square-btn" title="Language"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg><span id="lang-label" class="map-lang-label">EN</span></button>
        <button id="mosque-toggle" class="map-icon-btn map-square-btn" title="Islamic Organizations">
          <svg width="18" height="18" viewBox="0 0 26 26" fill="currentColor"><path d="M18.5 2.5a5.2 5.2 0 010 10.4 5.2 5.2 0 01-5-3.4A5.2 5.2 0 0018.5 2.5z" opacity="0.8"/><circle cx="8" cy="5" r="0.8" opacity="0.5"/><circle cx="11" cy="2.5" r="0.5" opacity="0.4"/><path d="M13 11l-3.5 3.5h7L13 11z"/><rect x="4" y="14.5" width="18" height="9" rx="1.5"/><rect x="6.5" y="11.5" width="1.8" height="12" rx="0.7"/><circle cx="7.4" cy="11" r="1.4"/><rect x="17.7" y="11.5" width="1.8" height="12" rx="0.7"/><circle cx="18.6" cy="11" r="1.4"/><path d="M8 17.5a5 5 0 0110 0" stroke="currentColor" stroke-width="0.4" fill="none" opacity="0.4"/></svg>
        </button>
        <button id="theme-toggle" class="map-icon-btn map-square-btn" title="Toggle theme"></button>
        <button id="location-btn" class="map-icon-btn"><i data-lucide="crosshair" class="map-inline-icon-sm"></i></button>
      </div>
      <input id="search-input" class="map-search-input" type="text" placeholder="Suche nach Namen oder Ort..." />
      <div class="map-filter-row">
        <select id="state-filter" class="map-filter-fill"><option value="all">Bundesland</option></select>
        <select id="city-filter" class="map-filter-fill" disabled><option value="all">Stadt</option></select>
      </div>
      <select id="category-filter"><option value="all">Alle Kategorien</option></select>
      <select id="subcategory-filter" class="map-subcategory-filter" disabled><option value="all">Alle Unterkategorien</option></select>
      <div class="map-actions-row">
        <a href="access.php" class="map-icon-btn map-square-btn map-account-btn" title="Account"><i data-lucide="settings" class="map-inline-icon-sm"></i></a>
        <div class="map-drawer-actions">
        <button id="events-toggle" class="map-icon-btn map-chip-btn" title="Events" data-action="toggleEventsDrawer">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span id="events-toggle-label">Event</span>
        </button>
        <button id="jobs-toggle" class="map-icon-btn map-chip-btn map-chip-btn-accent" title="Jobs" data-action="toggleJobsDrawer">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          Jobs
        </button>
        <button id="ads-toggle" class="map-icon-btn map-chip-btn" title="Anzeigen" data-action="toggleAdsDrawer">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>
          <span>Anzeigen</span>
        </button>
      </div>
      </div>
    </div>
    <div id="sb-handle" class="sb-handle"><div class="sb-handle-bar"></div></div>
  </div>

  <!-- Hamburger Menu Backdrop -->
  <div id="hm-backdrop"></div>

  <!-- Hamburger Menu Drawer -->
  <div id="hm-drawer">
    <div id="hm-header">
      <div id="hm-user-info">
        <div id="hm-avatar" class="hm-avatar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <div id="hm-user-details">
          <span id="hm-user-name">Gast</span>
          <span id="hm-user-role"></span>
        </div>
      </div>
      <button id="hm-close-btn" class="map-icon-btn map-square-btn" aria-label="Close menu">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <div id="hm-body">
      <nav id="hm-nav">
        <div class="hm-section">
          <a href="map.php" class="hm-item active" data-hm-icon="map"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>Karte</a>
        </div>

        <div class="hm-section">
          <div class="hm-section-title">Informationen</div>
          <a href="about.php" class="hm-item" data-hm-icon="info"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>Über uns</a>
          <a href="contact.php" class="hm-item" data-hm-icon="mail"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>Kontakt</a>
          <a href="pricing.php" class="hm-item" data-hm-icon="star"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>Halal+ Premium</a>
        </div>

        <div class="hm-section">
          <div class="hm-section-title">Rechtliches</div>
          <a href="privacy-policy.php" class="hm-item" data-hm-icon="shield"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>Datenschutz</a>
          <a href="cookie-policy.php" class="hm-item" data-hm-icon="info"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>Cookies</a>
          <a href="terms-and-conditions.php" class="hm-item" data-hm-icon="file-text"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>AGB</a>
          <a href="impressum.php" class="hm-item" data-hm-icon="briefcase"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>Impressum</a>
        </div>

        <div class="hm-section hm-section-auth" id="hm-section-guest">
          <div class="hm-section-title">Konto</div>
          <a href="access.php" class="hm-item" data-hm-icon="log-in"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>Anmelden</a>
          <a href="register.php" class="hm-item" data-hm-icon="user-plus"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>Registrieren</a>
        </div>

        <div class="hm-section hm-section-auth is-hidden" id="hm-section-user">
          <div class="hm-section-title">Mein Konto</div>
          <a href="dashboard.php" class="hm-item hm-item-business is-hidden" data-hm-icon="user"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Dashboard</a>
        </div>
      </nav>
    </div>
    <div id="hm-footer">
      <a href="#" id="hm-logout-btn" class="hm-footer-btn hm-footer-logout is-hidden" data-hm-icon="log-out" title="Abmelden">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        <span>Abmelden</span>
      </a>
      <button id="hm-theme-btn" class="hm-footer-btn" title="Theme umschalten">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        <span id="hm-theme-label">Dark Mode</span>
      </button>
      <button id="hm-lang-btn" class="hm-footer-btn" title="Sprache umschalten">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        <span id="hm-lang-label">EN</span>
      </button>
    </div>
  </div>

  <div id="sidebar-backdrop"></div>

  <div id="sidebar">
    <div id="sidebar-content"></div>
    <div id="prayer-times-widget" class="prayer-widget">
      <div id="prayer-next" class="prayer-next">
        <svg class="moon-icon-svg" viewBox="0 0 20 20" width="14" height="14"><path d="M15 3a6 6 0 010 12 6 6 0 01-5.6-3.7A6 6 0 0015 3z" fill="var(--accent)"/></svg>
        <span id="prayer-next-name">--</span>
        <span id="prayer-next-time">--:--</span>
        <span id="prayer-remaining"></span>
      </div>
      <div id="prayer-all" class="prayer-all hidden">
        <div class="prayer-row"><span>Fajr</span><span id="prayer-fajr">--:--</span></div>
        <div class="prayer-row"><span>Sunrise</span><span id="prayer-sunrise">--:--</span></div>
        <div class="prayer-row"><span>Dhuhr</span><span id="prayer-dhuhr">--:--</span></div>
        <div class="prayer-row"><span>Asr</span><span id="prayer-asr">--:--</span></div>
        <div class="prayer-row"><span>Maghrib</span><span id="prayer-maghrib">--:--</span></div>
        <div class="prayer-row"><span>Isha</span><span id="prayer-isha">--:--</span></div>
      </div>
      <div class="quran-section collapsed" id="quran-section">
        <div class="quran-header" data-action="toggleQuran">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
          <span>Quran</span>
          <svg class="quran-toggle" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </div>
        <div class="quran-body" id="quran-body">
          <select id="quran-reciter"></select>
          <select id="quran-surah"><option value="">Surah auswählen</option></select>
          <div class="quran-controls">
            <button class="quran-btn" id="quran-prev-btn" data-action="prevSurah" title="Previous surah">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5" stroke="currentColor" stroke-width="2"/></svg>
            </button>
            <button class="quran-btn" id="quran-play-btn" data-action="toggleQuranPlay">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </button>
            <button class="quran-btn" id="quran-next-btn" data-action="nextSurah" title="Next surah">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19" stroke="currentColor" stroke-width="2"/></svg>
            </button>
          </div>
          <div class="quran-progress" id="quran-progress-bar" onclick="seekQuran(event)">
            <div class="quran-progress-fill" id="quran-progress-fill"></div>
          </div>
          <div class="quran-time" id="quran-time">0:00 / 0:00</div>
        </div>
      </div>
    </div>
    <div id="sidebar-credit">
      <p>Entwickelt von</p>
      <span class="footer-name">Akram Safar</span>
      <br>
      <a href="https://akramsafar.de" target="_blank" class="footer-link">www.akramsafar.de</a>
    </div>
    <div class="halal-legal-footer">
      <a href="privacy-policy.php">Datenschutz</a>
      <span class="footer-sep">·</span>
      <a href="cookie-policy.php">Cookies</a>
      <span class="footer-sep">·</span>
      <a href="terms-and-conditions.php">AGB</a>
      <span class="footer-sep">·</span>
      <a href="impressum.php">Impressum</a>
    </div>
  </div>

  <div id="video-popup-overlay">
    <div id="video-popup">
      <button id="video-popup-close" class="halal-sb-close" aria-label="Close"><i data-lucide="x" class="map-inline-icon-md"></i></button>
      <div id="video-popup-content"></div>
    </div>
  </div>

  <div id="nav-redirect-overlay">
    <div id="nav-redirect-popup">
      <div class="nav-redirect-icon-wrap">
        <i data-lucide="map-pin" class="nav-redirect-icon"></i>
      </div>
      <div class="nav-redirect-title" id="nav-redirect-title">External Navigation</div>
      <div class="nav-redirect-message" id="nav-redirect-message">Live public transport or taxi navigation is currently handled through Google Maps for the best real-time experience. Would you like to continue?</div>
      <div class="nav-redirect-actions">
        <button class="nav-redirect-btn cancel" id="nav-redirect-cancel">Cancel</button>
        <button class="nav-redirect-btn accept" id="nav-redirect-accept">Continue</button>
      </div>
    </div>
  </div>

  <!-- Jobs Drawer (second layer) -->
  <div id="jobs-drawer" class="jd-hidden">
    <div class="jd-handle" id="jd-handle"></div>
    <button class="jd-close" id="jd-close" title="Schließen" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="jd-header">
      <div class="jd-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
        <span id="jd-title-text">Jobs</span>
      </div>
      <div class="jd-weather" id="jd-weather">
        <span class="jd-weather-icon" id="jd-w-icon">--</span>
        <span class="jd-weather-temp" id="jd-w-temp">--°</span>
        <span id="jd-w-city">Hannover</span>
      </div>
    </div>
    <div class="jd-toolbar">
      <input type="text" class="jd-search" id="jd-search" placeholder="Search..." data-on-input="filterJobs" />
      <div class="map-filter-row">
        <select class="jd-filter" id="jd-state-filter"><option value="all">State</option></select>
        <select class="jd-filter" id="jd-city-filter" disabled><option value="all">City</option></select>
      </div>
      <select class="jd-filter" id="jd-cat-filter" data-on-change="filterJobs">
        <option value="all">All Categories</option>
      </select>
      <select class="jd-filter" id="jd-subcat-filter" disabled><option value="all">Subcategory</option></select>
      <select class="jd-filter" id="jd-type-filter" data-on-change="filterJobs">
        <option value="all">All Types</option>
        <option value="full-time">Full-Time</option>
        <option value="part-time">Part-Time</option>
        <option value="internship">Internship</option>
        <option value="minijob">Minijob</option>
        <option value="freelance">Freelance</option>
        <option value="volunteer">Volunteer</option>
      </select>
      <select class="jd-filter" id="jd-sort-filter" data-on-change="filterJobs">
        <option value="all">All time</option>
        <option value="day">Last day</option>
        <option value="week">Last week</option>
        <option value="month">Last month</option>
      </select>
    </div>
    <div class="jd-body" id="jd-body">
      <div class="jd-empty">Loading jobs...</div>
    </div>
  </div>

  <!-- Business List Drawer -->
  <div id="list-drawer" class="collapsed ld-hidden">
    <div class="ld-handle" id="ld-handle"></div>
    <button class="ld-close" id="ld-close" title="Schließen" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="ld-header">
      <div class="ld-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
        <span id="ld-title-text">Liste</span>
      </div>
      <div class="ld-weather" id="ld-weather">
        <span class="ld-weather-icon" id="ld-w-icon">--</span>
        <span class="ld-weather-temp" id="ld-w-temp">--°</span>
        <span id="ld-w-city">Hannover</span>
      </div>
    </div>
    <div class="jd-toolbar">
      <input type="text" class="jd-search" id="ld-search" placeholder="Search businesses..." data-on-input="filterList" />
      <div class="map-filter-row">
        <select class="jd-filter" id="ld-state-filter"><option value="all">State</option></select>
        <select class="jd-filter" id="ld-city-filter" disabled><option value="all">City</option></select>
      </div>
      <select class="jd-filter" id="ld-cat-filter" data-on-change="filterList">
        <option value="all">Category</option>
      </select>
      <select class="jd-filter" id="ld-subcat-filter" disabled><option value="all">Subcategory</option></select>
    </div>
    <div class="ld-body" id="ld-body"></div>
  </div>
  
  <!-- Events Drawer -->
  <div id="events-drawer" class="jd-hidden">
    <div class="jd-handle" id="ed-handle"></div>
    <button class="jd-close" id="ed-close" title="Schließen" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="jd-header">
      <div class="jd-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        <span id="ed-title-text">Events</span>
      </div>
      <div class="jd-weather" id="ed-weather">
        <span class="jd-weather-icon" id="ed-w-icon">--</span>
        <span class="jd-weather-temp" id="ed-w-temp">--°</span>
        <span id="ed-w-city">Hannover</span>
      </div>
    </div>
    <div class="jd-toolbar">
      <input type="text" class="jd-search" id="ed-search" placeholder="Event name..." data-on-input="filterEvents" />
      <div class="map-filter-row">
        <select class="jd-filter" id="ed-state-filter"><option value="all">State</option></select>
        <select class="jd-filter" id="ed-city-filter" disabled><option value="all">City</option></select>
      </div>
      <select class="jd-filter" id="ed-cat-filter" data-on-change="filterEvents">
        <option value="all">All Categories</option>
      </select>
      <select class="jd-filter" id="ed-subcat-filter" disabled><option value="all">Subcategory</option></select>
      <select class="jd-filter" id="ed-access-filter" data-on-change="filterEvents">
        <option value="all">All</option>
        <option value="free">Free</option>
        <option value="paid">Paid</option>
      </select>
      <select class="jd-filter" id="ed-time-filter" data-on-change="filterEvents">
        <option value="all">All time</option>
        <option value="today">Today</option>
        <option value="week">This week</option>
        <option value="month">This month</option>
        <option value="year">This year</option>
      </select>
    </div>
    <div class="jd-body" id="ed-body">
      <div class="jd-empty">Loading events...</div>
    </div>
  </div>

  <!-- Sponsored Discovery Drawer -->
  <div id="discovery-drawer" class="collapsed dd-hidden">
    <div class="dd-handle" id="dd-handle"></div>
    <button class="dd-close" id="dd-close" title="Close" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="dd-header">
      <div class="dd-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>
        <span id="dd-title-text">Anzeigen</span>
      </div>
      <div class="dd-weather" id="dd-weather">
        <span class="dd-weather-icon" id="dd-w-icon">--</span>
        <span class="dd-weather-temp" id="dd-w-temp">--°</span>
        <span id="dd-w-city">Hannover</span>
      </div>
    </div>
    <div class="jd-toolbar">
      <input type="text" class="jd-search" id="dd-search" placeholder="Search..." data-on-input="filterAds" />
      <div class="map-filter-row">
        <select class="jd-filter" id="dd-state-filter"><option value="all">State</option></select>
        <select class="jd-filter" id="dd-city-filter" disabled><option value="all">City</option></select>
      </div>
      <select class="jd-filter" id="dd-cat-filter" data-on-change="filterAds">
        <option value="all">Category</option>
      </select>
      <select class="jd-filter" id="dd-subcat-filter" disabled><option value="all">Subcategory</option></select>
    </div>
    <div class="dd-body" id="dd-body"></div>
  </div>

  <!-- Story Viewer -->
  <div id="story-viewer-overlay">
    <div class="story-viewer-container" id="story-viewer-container">
      <div class="story-viewer-header">
        <div class="story-progress-bar" id="story-progress-bar"></div>
          <div class="story-biz-info">
            <div class="story-logo-container">
              <div class="story-ring-static story-ring-hidden" id="story-logo-ring"></div>
              <div class="story-logo-wrap">
                <img class="story-biz-logo" id="story-biz-logo" alt="" />
              </div>
            </div>
          <div>
            <div class="story-biz-name" id="story-biz-name"></div>
            <div class="story-biz-time" id="story-biz-time"></div>
          </div>
        </div>
      </div>
    <button class="story-viewer-close" id="story-viewer-close" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <button class="story-report-btn" id="story-report-btn" aria-label="Report" title="Report this story">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
    </button>
      <div class="story-media-container" id="story-media-container">
        <div class="story-nav-area story-nav-prev" id="story-nav-prev"></div>
        <div class="story-nav-area story-nav-center" id="story-nav-center"></div>
        <div class="story-nav-area story-nav-next" id="story-nav-next"></div>
      </div>
      <div class="story-swipe-hint">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="M19 12l-7 7-7-7"/></svg>
        Swipe down to close
      </div>
      <div class="story-review-bar" id="story-review-bar">
        <div class="story-review-stars" id="story-review-stars">
          <span class="star-input" data-val="5">★</span>
          <span class="star-input" data-val="4">★</span>
          <span class="star-input" data-val="3">★</span>
          <span class="star-input" data-val="2">★</span>
          <span class="star-input" data-val="1">★</span>
        </div>
        <input class="story-review-input" id="story-review-input" placeholder="Write a review..." />
        <button class="story-review-send" id="story-review-send"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
  </div>

  <!-- Story Report Modal -->
  <div class="story-report-overlay" id="story-report-overlay">
    <div class="story-report-modal" id="story-report-modal">
      <div class="story-report-header">
        <h3>Report Story</h3>
        <button class="story-report-close" id="story-report-close" aria-label="Close">&times;</button>
      </div>
      <div class="story-report-body" id="story-report-body">
        <p class="story-report-copy">Why are you reporting this story?</p>
        <div class="story-report-reasons" id="story-report-reasons"></div>
        <textarea class="story-report-comment" id="story-report-comment" placeholder="Additional details (optional, max 500 chars)" maxlength="500" rows="3"></textarea>
        <div class="story-report-char-count" id="story-report-char-count">0 / 500</div>
        <div class="story-report-error" id="story-report-error"></div>
        <div class="story-report-success" id="story-report-success"></div>
      </div>
      <div class="story-report-footer">
        <button class="story-report-cancel" id="story-report-cancel">Cancel</button>
        <button class="story-report-submit" id="story-report-submit" disabled>Submit Report</button>
      </div>
    </div>
  </div>

  <script src="js/main.js"></script>
  <script src="js/hamburger-menu.js"></script>
  <script src="js/map-page.js"></script>
  <script src="js/map-shared.js"></script>
  <script src="js/map-init.js"></script>
  <script src="js/map-businesses.js"></script>
  <script src="js/map-navigation.js"></script>
  <script src="js/map-prayer-quran.js"></script>
  <script src="js/map-ads.js"></script>
  <script src="js/map-stories.js"></script>
  <script src="js/map-jobs.js"></script>
  <script src="js/map-events.js"></script>
  <script src="api/fingerprint.js"></script>
  <!-- Analytics (loaded conditionally by cookie consent) -->
  <script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
  <script src="js/cookie-banner.js" defer></script>
  </div>

  <!-- Location Prompt Popup -->
  <div id="location-popup-overlay" class="loc-popup-overlay is-hidden">
    <div class="loc-popup-modal" id="location-popup-modal">
      <div class="loc-popup-header">
        <img src="media/logos/logo.png" alt="Halal Map" class="loc-popup-icon" style="width:auto;height:56px">
        <span id="loc-popup-title">Please select your location</span>
      </div>
      <div class="loc-popup-body">
        <p id="loc-popup-text">Select a city or share your location to view nearby ads, jobs, and events.</p>
        <div class="loc-popup-actions">
          <button id="loc-popup-city-btn" class="loc-popup-btn loc-popup-btn-primary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="loc-popup-inline-icon"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            Select Location
          </button>
          <button id="loc-popup-gps-btn" class="loc-popup-btn loc-popup-btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="loc-popup-inline-icon"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            Share My Location
          </button>
        </div>
      </div>
      <button id="loc-popup-close" class="loc-popup-close" aria-label="Close">&times;</button>
    </div>
  </div>
</body>
</html>
