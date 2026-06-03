<?php
require_once __DIR__ . '/api/db.php';
secureSessionStart();

// Redirect admin users to their own dashboard
if (!empty($_SESSION['admin_logged_in'])) {
    header('Location: admin.php');
    exit;
}

// Ensure business user is authenticated
if (empty($_SESSION['user_logged_in'])) {
    // Try token-based session fallback
    $sessionUser = getSessionUser();
    if (!$sessionUser || $sessionUser['role'] === 'admin') {
        header('Location: access.php');
        exit;
    }
}

// Check if user account is deactivated
if (!empty($_SESSION['user_id'])) {
    $usersData = loadJsonFile(__DIR__ . '/data/users.json');
    foreach ($usersData as $u) {
        if (($u['id'] ?? '') === $_SESSION['user_id'] && ($u['status'] ?? 'active') !== 'active') {
            session_destroy();
            header('Location: access.php?disabled=1');
            exit;
        }
    }
}
?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Halal Map - Dashboard</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
<link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/main.css">
<link rel="stylesheet" href="css/forms.css">
<link rel="stylesheet" href="css/dashboard.css">
<link rel="stylesheet" href="css/user-dashboard.css">


<link rel="stylesheet" href="css/cookie-banner.css">
<script src="https://unpkg.com/lucide@latest"></script>
</head>
<body>

<div class="dashboard active" id="dashboard">

  <!-- Sidebar -->
  <div class="dash-sidebar">
    <div class="dash-logo">
      <img src="media/logos/logo.png" alt="HALAL MAP" class="dash-logo-image">
      <strong>HALAL MAP</strong>
    </div>
    <nav class="dash-nav">
      <a href="map.php" class="nav-map-link">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
        Map
      </a>
      <a data-tab="overview" data-action="switchTab" data-arg="overview" class="active nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
        Overview
      </a>
      <a data-tab="my-businesses" data-action="switchTab" data-arg="my-businesses" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        My Business
      </a>
      <a data-tab="my-compliance" data-action="switchTab" data-arg="my-compliance">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>
        Compliance
      </a>
      <a data-tab="ad-requests" data-action="switchTab" data-arg="ad-requests" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>
        Ad Request
      </a>
      <a data-tab="my-events" data-action="switchTab" data-arg="my-events" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        Event Request
      </a>
      <a data-tab="my-jobs" data-action="switchTab" data-arg="my-jobs" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
        Job Posting
      </a>
      <a data-tab="my-applications" data-action="switchTab" data-arg="my-applications">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        Applications
      </a>
      <a data-tab="daily-status" data-action="switchTab" data-arg="daily-status" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        Stories
      </a>
      <a data-tab="my-reviews" data-action="switchTab" data-arg="my-reviews">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
        Reviews
      </a>
      <a data-tab="my-reports" data-action="switchTab" data-arg="my-reports" class="nav-business">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>
        Reports
      </a>
      <div class="nav-spacer"></div>
      <a data-tab="settings" data-action="switchTab" data-arg="settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        Settings
      </a>
      <a class="nav-logout" data-action="handleLogout">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        Sign Out
      </a>
    </nav>
  </div>

  <!-- Main -->
  <div class="dash-main">
    <div class="dash-header">
      <h2 id="dash-page-title">Overview</h2>
      <div class="dash-header-right">
        <button id="theme-btn" class="btn btn-sm btn-outline" type="button" data-action="toggleTheme" title="Toggle theme">
          <svg id="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        </button>
        <a href="map.php" class="btn btn-sm btn-outline dash-map-link">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          Open Map
        </a>
        <div class="dash-user-badge">
          <span id="dash-user-name"></span>
          <div class="avatar avatar-clickable" id="dash-user-avatar" onclick="openProfileFromAvatar()" title="Edit profile photo"></div>
        </div>
      </div>
    </div>

    <div class="dash-body">

      <!-- === Overview Tab === -->
      <div class="dash-tab active" id="overview-tab">
        <div class="widgets">
          <div class="widget" data-action="overviewClick" data-arg="my-businesses">
            <div class="widget-icon widget-icon-accent">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </div>
            <div class="widget-value" id="ov-total-biz">0</div>
            <div class="widget-label">My Business</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-compliance">
            <div class="widget-icon widget-icon-success">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>
            </div>
            <div class="widget-value" id="ov-compliance">—</div>
            <div class="widget-label">Compliance</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="ad-requests">
            <div class="widget-icon widget-icon-warning">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>
            </div>
            <div class="widget-value" id="ov-ads">0</div>
            <div class="widget-label">Ad Request</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-events">
            <div class="widget-icon widget-icon-purple">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </div>
            <div class="widget-value" id="ov-events">0</div>
            <div class="widget-label">Events</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-jobs">
            <div class="widget-icon widget-icon-purple">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
            </div>
            <div class="widget-value" id="ov-jobs">0</div>
            <div class="widget-label">Job Posting</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-applications">
            <div class="widget-icon widget-icon-accent">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            </div>
            <div class="widget-value" id="ov-apps">0</div>
            <div class="widget-label">Applications</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="daily-status">
            <div class="widget-icon widget-icon-pink">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </div>
            <div class="widget-value" id="ov-stories">0</div>
            <div class="widget-label">Stories</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-reviews">
            <div class="widget-icon widget-icon-warning">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            </div>
            <div class="widget-value" id="ov-reviews">0</div>
            <div class="widget-label">Reviews</div>
          </div>
          <div class="widget" data-action="overviewClick" data-arg="my-reports">
            <div class="widget-icon widget-icon-danger">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
            </div>
            <div class="widget-value" id="ov-reports">0</div>
            <div class="widget-label">Reports</div>
          </div>
        </div>

        <div id="biz-profile-status"></div>
        <div id="compliance-banner" class="is-hidden"></div>
        <div id="notif-center-container"></div>
      </div>

      <!-- === My Businesses Tab === -->
      <div class="dash-tab active" id="my-businesses-tab">
        <div id="biz-form-wrap" class="form-section">
          <div>
            <h3 id="biz-form-title">My Business Profile</h3>
            <div id="biz-selector-wrap"></div>
          </div>
          <div id="biz-profile-status-mb"></div>
          <div class="auth-success xstyle-002" id="biz-form-success"></div>
          <div class="auth-error xstyle-002" id="biz-form-error"></div>
          <form id="add-biz-form" data-submit="handleBusinessSubmit">
            <input type="hidden" id="biz-form-id">
            <div class="field">
              <label>Business Name *</label>
              <input type="text" id="biz-name" placeholder="e.g. My Restaurant" required>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Category *</label>
                <select id="biz-category"></select>
              </div>
              <div class="field">
                <label>Subcategory</label>
                <select id="biz-subcategory"><option value="">—</option></select>
              </div>
            </div>

            <div class="field">
              <label>Shop Name (optional)</label>
              <input type="text" id="biz-shop-name" placeholder="Display name if different">
            </div>

            <h3 class="xstyle-003">Address</h3>
            <div class="form-row-3">
              <div class="field">
                <label>Street</label>
                <input type="text" id="biz-street" placeholder="Street name">
              </div>
              <div class="field">
                <label>House Number</label>
                <input type="text" id="biz-house-number" placeholder="123">
              </div>
              <div class="field">
                <label>Postal Code</label>
                <input type="text" id="biz-postal-code" placeholder="30159">
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>City</label>
                <input type="text" id="biz-city" placeholder="Hannover">
              </div>
              <div class="field">
                <label>State</label>
                <select id="biz-state"></select>
              </div>
            </div>

            <h3 class="xstyle-003">Details</h3>
            <div class="field">
              <label>Description</label>
              <textarea id="biz-desc" placeholder="Describe your business..."></textarea>
            </div>

            <div class="form-row">
              <div class="field">
                <label>Website</label>
                <input type="url" id="biz-website" placeholder="https://example.com">
              </div>
              <div class="field">
                <label>Video URL</label>
                <input type="url" id="biz-video" placeholder="https://youtube.com/watch?v=...">
              </div>
            </div>

            <div class="field">
              <label>Why Halal?</label>
              <textarea id="biz-halal" placeholder="Explain how your business meets halal standards..."></textarea>
            </div>

            <div class="field">
              <label>Business Legal Type</label>
              <select id="biz-legal-type" data-on-change="toggleLegalTypeCustom">
                <option value="">Select legal structure...</option>
                <option value="Kleingewerbe">Kleingewerbe</option>
                <option value="Einzelunternehmen">Einzelunternehmen</option>
                <option value="Freiberufler">Freiberufler</option>
                <option value="GbR">GbR</option>
                <option value="UG (haftungsbeschränkt)">UG (haftungsbeschränkt)</option>
                <option value="GmbH">GmbH</option>
                <option value="GmbH & Co. KG">GmbH &amp; Co. KG</option>
                <option value="AG">AG</option>
                <option value="Verein (e.V.)">Verein (e.V.)</option>
                <option value="Stiftung">Stiftung</option>
                <option value="NGO / Nonprofit">NGO / Nonprofit</option>
                <option value="Mosque / Islamic Center">Mosque / Islamic Center</option>
                <option value="LLC">LLC</option>
                <option value="Ltd.">Ltd.</option>
                <option value="Inc.">Inc.</option>
                <option value="__other__">Other</option>
              </select>
            </div>
            <div class="field" id="biz-legal-type-other-wrap" class="is-hidden">
              <label>Specify legal type</label>
              <input type="text" id="biz-legal-type-other" placeholder="Enter your legal structure">
            </div>

            <div id="user-license-section" class="xstyle-004">
              <h3 class="xstyle-005">Trade License</h3>
              <div id="user-license-preview" class="xstyle-006"></div>
              <div class="xstyle-007">
                <input type="file" id="user-license-upload" accept="image/*,.pdf" class="xstyle-008">
                <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserLicense">Upload</button>
                <button type="button" class="btn btn-sm btn-danger" id="user-license-remove-btn" class="is-hidden" data-action="removeUserLicense">Remove</button>
              </div>
              <div class="xstyle-009">Optional. Upload your business trade license (JPG, PNG, PDF, max 10MB).</div>
            </div>

            <div id="user-logo-section" class="xstyle-010">
              <h3 class="xstyle-005">Business Logo</h3>
              <div id="user-logo-preview" class="xstyle-006"></div>
              <div class="xstyle-007">
                <input type="file" id="user-logo-upload" accept="image/*" class="xstyle-008">
                <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserLogo">Upload</button>
                <button type="button" class="btn btn-sm btn-danger" id="user-logo-remove-btn" class="is-hidden" data-action="removeUserLogo">Remove</button>
              </div>
            </div>

            <div id="user-thumb-section" class="xstyle-010">
              <h3 class="xstyle-005">Business Thumbnail</h3>
              <div id="user-thumb-preview" class="xstyle-006"></div>
              <div class="xstyle-007">
                <input type="file" id="user-thumb-upload" accept="image/*" class="xstyle-008">
                <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserThumbnail">Upload</button>
              </div>
            </div>

            <div id="user-photo-section" class="xstyle-010">
              <h3 class="xstyle-005">Photo Gallery</h3>
              <div id="user-photos-list" class="xstyle-011"></div>
              <div class="xstyle-012">
                <input type="file" id="user-photo-upload" accept="image/*" class="xstyle-008">
                <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserPhoto">Upload</button>
              </div>
            </div>

            <div class="modal-actions">
              <button type="submit" class="btn btn-primary" id="biz-submit-btn">Submit for Review</button>
              <button type="button" class="btn" id="biz-cancel-btn" data-action="resetBusinessForm" class="is-hidden">Cancel</button>
            </div>
          </form>
        </div>
      </div>

      <!-- === Ad Requests Tab === -->
      <div class="dash-tab" id="ad-requests-tab">
        <div class="form-section">
          <h3>Submit Ad Request</h3>
          <div class="auth-success" id="ad-form-success" class="is-hidden"></div>
          <div class="auth-error" id="ad-form-error" class="is-hidden"></div>
          <form id="ad-request-form" data-submit="handleAdRequestSubmit">
            <div class="form-row">
              <div>
                <label>Business Name</label>
                <input type="text" id="ad-business-name" placeholder="Your business name">
              </div>
              <div>
                <label>Campaign Title *</label>
                <input type="text" id="ad-campaign-title" placeholder="Special offer title" required>
              </div>
            </div>

            <label>Description</label>
            <textarea id="ad-campaign-desc" placeholder="Describe your campaign..."></textarea>

            <label>Banner Image</label>
            <input type="file" id="ad-banner-file" accept="image/jpeg,image/png,image/webp,image/gif">

            <div class="form-row">
              <div>
                <label>Target State</label>
                <select id="ad-target-state" onchange="populateAdCities()">
                  <option value="">Select state...</option>
                </select>
              </div>
              <div>
                <label>Target City</label>
                <select id="ad-target-city">
                  <option value="">Select city...</option>
                </select>
              </div>
            </div>

            <div class="form-row">
              <div>
                <label>Target Category</label>
                <select id="ad-target-category"></select>
              </div>
            </div>

            <div class="form-row">
              <div>
                <label>Desired Start Date</label>
                <input type="date" id="ad-start-date">
              </div>
              <div>
                <label>Desired End Date</label>
                <input type="date" id="ad-end-date">
              </div>
            </div>

            <div class="form-row">
              <div>
                <label>Budget</label>
                <input type="text" id="ad-budget" placeholder="e.g. 500€">
              </div>
              <div>
                <label>Notes</label>
                <input type="text" id="ad-notes" placeholder="Additional information">
              </div>
            </div>

            <div class="modal-actions">
              <button type="submit" id="ad-submit-btn" class="btn btn-primary">Submit Request</button>
            </div>
          </form>
        </div>

        <div class="table-wrap">
          <div class="table-header">
            <h3>My Ad Requests</h3>
          </div>
          <table>
            <thead><tr>
              <th>Title</th><th>Business</th><th>City</th><th>Category</th><th>Start</th><th>End</th><th>Status</th><th>Submitted</th><th>Actions</th>
            </tr></thead>
            <tbody id="ad-table-body"></tbody>
          </table>
          <div class="empty-state" id="ad-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>
            <p>No ad requests yet. Submit your first campaign!</p>
          </div>
        </div>
      </div>

      <!-- === Event Request Tab === -->
      <div class="dash-tab" id="my-events-tab">
        <div class="form-section">
          <h3>Submit Event Request</h3>
          <p class="xstyle-013">Events submitted by business users are reviewed by an admin before publication.</p>
          <div class="auth-success is-hidden" id="evt-form-success"></div>
          <div class="auth-error is-hidden" id="evt-form-error"></div>
          <div style="margin-bottom:12px;">
            <button class="btn btn-primary" onclick="openUserEventForm()">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle;margin-right:4px;"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              New Event Request
            </button>
          </div>
        </div>

        <div class="table-wrap">
          <div class="table-header">
            <h3>My Event Requests</h3>
            <div class="table-actions">
              <button class="btn btn-sm" onclick="loadUserEvents()">Refresh</button>
            </div>
          </div>
          <table>
            <thead><tr>
              <th>Title</th><th>City</th><th>Date</th><th>Status</th><th>Submitted</th><th>Actions</th>
            </tr></thead>
            <tbody id="user-events-table-body"></tbody>
          </table>
          <div class="empty-state" id="user-events-empty" style="display:none">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <p>No event requests yet. Submit your first event!</p>
          </div>
        </div>
      </div>

      <!-- === My Job Postings Tab === -->
      <div class="dash-tab" id="my-jobs-tab">
        <div class="form-section">
          <h3>Submit a Job Posting</h3>
          <p class="xstyle-013">Postings will be reviewed by an admin before going live.</p>
          <div class="auth-success" id="job-form-success" class="is-hidden"></div>
          <div class="auth-error" id="job-form-error" class="is-hidden"></div>
          <form id="job-form" data-submit="handleJobSubmit">
            <input type="hidden" id="job-form-id">
            <div class="form-row">
              <div class="field">
                <label>Business Name *</label>
                <input type="text" id="job-business" placeholder="e.g. My Halal Restaurant" required>
              </div>
              <div class="field">
                <label>Job Title *</label>
                <input type="text" id="job-title" placeholder="e.g. Chef / Küchenhilfe" required>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Employment Type *</label>
                <select id="job-type" required>
                  <option value="">Select...</option>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="minijob">Minijob</option>
                  <option value="internship">Internship</option>
                  <option value="freelance">Freelance / Contract</option>
                  <option value="volunteer">Volunteer</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label>Description *</label>
              <textarea id="job-description" placeholder="Describe the role, responsibilities, and requirements..." required></textarea>
            </div>
            <div class="form-row">
              <div class="field">
                <label>Category *</label>
                <select id="job-category" onchange="userJobUpdateSubcategories()" required>
                  <option value="">Select a category...</option>
                </select>
              </div>
              <div class="field">
                <label>Subcategory</label>
                <select id="job-subcategory" disabled>
                  <option value="">-- Select category first --</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label>State</label>
                <select id="job-state">
                  <option value="">-- Select --</option>
                  <option value="__other__">Other (not listed)</option>
                </select>
              </div>
              <div class="field">
                <label>Location</label>
                <input type="text" id="job-location" placeholder="e.g. Hannover">
              </div>
            </div>
            <div class="modal-actions">
              <button type="submit" class="btn btn-primary">Submit for Review</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="resetJobForm" class="is-hidden" id="job-cancel-btn">Cancel</button>
            </div>
          </form>
        </div>

        <div class="table-wrap">
          <div class="table-header">
            <h3>My Job Postings</h3>
            <div class="table-actions">
              <select id="job-list-status-filter" data-on-change="loadMyJobs" class="xstyle-014">
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <table>
            <thead><tr>
              <th>Title</th><th>Type</th><th>Location</th><th>Status</th><th>Created</th><th>Actions</th>
            </tr></thead>
            <tbody id="job-table-body"></tbody>
          </table>
          <div class="empty-state" id="job-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
            <p>No job postings yet. Submit your first posting!</p>
          </div>
        </div>
      </div>

      <!-- === Stories Tab === -->
      <div class="dash-tab" id="daily-status-tab">
        <div class="table-wrap">
          <div class="table-header">
            <h3>Stories</h3>
          </div>
          <div class="table-body">
            <div class="auth-success is-hidden" id="story-form-success"></div>
            <div class="auth-error is-hidden" id="story-form-error"></div>

            <!-- No Business Empty State -->
            <div id="story-no-business" class="empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="32" height="32"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
              <p>You don't have any approved businesses. Add a business first to post a Story.</p>
            </div>

            <div class="story-form-container">
              <form id="story-form" data-submit="handleStorySubmit">
                <input type="hidden" id="story-business-id" value="">

                <div class="field">
                  <label>Content Type</label>
                  <div class="story-content-type">
                    <label class="story-type-pill active" id="story-type-photos-label">
                      <input type="radio" name="story-type" value="photos" checked data-on-change="toggleStoryType" hidden>
                      <svg class="story-type-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                      Photos
                      <span class="story-type-hint">up to 5</span>
                    </label>
                    <label class="story-type-pill" id="story-type-video-label">
                      <input type="radio" name="story-type" value="video" data-on-change="toggleStoryType" hidden>
                      <svg class="story-type-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                      Video
                      <span class="story-type-hint">max 30s</span>
                    </label>
                  </div>
                </div>

                <div class="field" id="story-photos-field">
                  <label>Photos *</label>
                  <div class="story-upload-area" id="story-photos-upload">
                    <svg class="story-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    <span class="story-upload-text">Click to upload photos</span>
                    <span class="story-upload-hint">JPG, PNG, WebP</span>
                  </div>
                  <input type="file" id="story-photos" accept="image/*" multiple hidden>
                  <div id="story-photos-preview"></div>
                </div>

                <div class="field" id="story-video-field" style="display:none">
                  <label>Videos *</label>
                  <div class="story-upload-area" id="story-video-upload">
                    <svg class="story-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                    <span class="story-upload-text">Click to upload videos</span>
                    <span class="story-upload-hint">MP4, WebM, OGG (up to 5, max 30s each)</span>
                  </div>
                  <input type="file" id="story-video" accept="video/mp4,video/webm,video/ogg" multiple hidden>
                  <div id="user-video-trim-list"></div>
                </div>

                <button type="submit" class="btn btn-primary story-submit-btn" id="story-submit-btn">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Post Story
                </button>

                <div id="story-processing" class="story-processing" style="display:none">
                  <div class="story-processing-bar-track">
                    <div class="story-processing-bar-fill" id="story-progress-bar"></div>
                  </div>
                  <div class="story-processing-info">
                    <span class="story-processing-text" id="story-progress-text">Processing video...</span>
                    <button type="button" class="story-processing-cancel" id="story-cancel-btn">Cancel</button>
                  </div>
                </div>

              </form>
            </div>
          </div>
        </div>

        <div class="table-wrap" id="story-list-wrap" style="display:none">
          <div class="table-header">
            <h3>My Stories</h3>
            <div class="table-actions">
              <button class="btn btn-sm" onclick="loadMyStoriesList()">Refresh</button>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Type</th><th>Media</th><th>Created</th><th>Expires</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody id="user-stories-body"></tbody>
          </table>
          <div class="empty-state" id="user-stories-empty" style="display:none">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
            <p>No stories posted yet. Create your first story above.</p>
          </div>
        </div>
      </div>

      <!-- Compliance Tab -->
      <div class="dash-tab" id="my-compliance-tab">
        <div class="table-wrap">
          <div class="table-header">
            <h3>Halal Compliance</h3>
          </div>
          <div class="table-body">
            <p class="compliance-desc">Answer the 10 halal compliance questions to calculate your Halal Compliance Score (0–5.0). A higher score earns a branded badge on your business profile.</p>
            <div id="compliance-questions-container">
              <p>Loading questions...</p>
            </div>
          </div>
        </div>
      </div>

      <!-- === Reviews Tab === -->
      <div class="dash-tab" id="my-reviews-tab">
        <div class="table-wrap">
          <div class="table-header">
            <h3>Reviews Received</h3>
            <div class="table-actions">
              <button class="btn btn-sm" data-action="loadMyReviews">Refresh</button>
            </div>
          </div>
    <table id="reviews-table" class="is-hidden">
      <thead><tr>
        <th>Business</th><th>User</th><th>Rating</th><th>Comment</th><th>Status</th><th>Date</th><th>Actions</th>
      </tr></thead>
      <tbody id="reviews-table-body"></tbody>
    </table>
          <div id="reviews-empty" class="empty-state xstyle-033">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            <p>No reviews received yet.</p>
          </div>
        </div>
      </div>

      <!-- === Reports Tab === -->
      <div class="dash-tab" id="my-reports-tab">
        <div class="table-wrap">
          <div class="table-header">
            <h3>Story Reports</h3>
            <div class="table-actions">
              <button class="btn btn-sm" data-action="loadMyReports">Refresh</button>
            </div>
          </div>
          <table id="reports-table" class="is-hidden">
            <thead><tr>
              <th>Date</th><th>Business</th><th>Reason</th><th>Reported By</th><th>Details</th><th>Status</th><th>Actions</th>
            </tr></thead>
            <tbody id="reports-table-body"></tbody>
          </table>
          <div id="reports-empty" class="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>
            <p>No reports received.</p>
          </div>
        </div>
      </div>

      <!-- === Applications Tab === -->
      <div class="dash-tab" id="my-applications-tab">
        <div class="table-wrap">
          <div class="table-header">
            <h3>Applications Received</h3>
            <div class="table-actions">
              <select id="biz-app-status-filter" data-on-change="loadMyApplications" class="xstyle-014">
                <option value="all">All Statuses</option>
                <option value="new">New</option>
                <option value="reviewed">Reviewed</option>
                <option value="shortlisted">Shortlisted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div class="table-body">
            <div id="biz-app-list"></div>
            <div class="empty-state" id="biz-app-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              <p>No applications received yet.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- === Settings Tab === -->
      <div class="dash-tab" id="settings-tab">
        <div class="table-wrap">
          <div class="table-header"><h3>Profile Settings</h3></div>
          <div class="table-body">

            <!-- Profile Information -->
            <div class="form-section">
              <h3>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Profile Information
              </h3>
              <div class="admin-prof-msg" id="prof-success" style="display:none;color:var(--green,#22c55e)"></div>
              <div class="admin-prof-msg" id="prof-error" style="display:none;color:var(--red,#ef4444)"></div>
              <form id="profile-form" data-submit="handleProfileSubmit">
                <input type="hidden" id="prof-avatar">
                <div class="settings-grid">
                  <div>
                    <label class="admin-label">First Name</label>
                    <input type="text" id="prof-first-name" class="admin-input" placeholder="Your first name">
                  </div>
                  <div>
                    <label class="admin-label">Last Name</label>
                    <input type="text" id="prof-last-name" class="admin-input" placeholder="Your last name">
                  </div>
                </div>
                <div class="settings-grid">
                  <div>
                    <label class="admin-label">Email Address</label>
                    <input type="email" id="prof-email" class="admin-input" readonly>
                  </div>
                  <div>
                    <label class="admin-label">Phone Number</label>
                    <input type="tel" id="prof-phone" class="admin-input" placeholder="+49 511 1234567">
                  </div>
                </div>
                <div class="field">
                  <label class="admin-label">Bio</label>
                  <textarea id="prof-bio" rows="3" class="admin-input" placeholder="Tell us a little about yourself..." maxlength="500"></textarea>
                </div>
                <div class="field">
                  <label class="admin-label">Personal Photo</label>
                  <input type="file" id="prof-avatar-file" class="admin-file-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewUserAvatar(event)">
                </div>
                <div id="prof-avatar-preview" style="margin-bottom:12px">
                  <img src="" alt="" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:3px solid var(--border,#475569);display:none">
                </div>
                <div style="display:flex;gap:8px;margin:12px 0 24px">
                  <button type="submit" class="btn btn-primary">Save Changes</button>
                </div>
              </form>
            </div>

            <hr style="border:none;border-top:1px solid var(--border,#334155);margin:12px 0">

            <!-- Change Password -->
            <div class="form-section">
              <h3>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                Change Password
              </h3>
              <div class="settings-grid">
                <div class="field">
                  <label class="admin-label">Current Password</label>
                  <input type="password" id="prof-current-password" class="admin-input" placeholder="Enter current password">
                </div>
                <div class="field">
                  <label class="admin-label">New Password</label>
                  <input type="password" id="prof-password" class="admin-input" placeholder="At least 6 characters">
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:12px;padding-top:12px">
                <button class="btn btn-primary" onclick="changeUserPassword()">Update Password</button>
                <span id="settings-msg"></span>
              </div>
            </div>

          </div>
        </div>
        <div class="form-section is-hidden" id="profile-compliance-section">
          <h3>Halal Compliance Profile</h3>
          <div id="profile-compliance-questions" class="xstyle-038"></div>
          <button class="btn btn-primary" data-action="saveUserCompliance">Save Compliance Answers</button>
          <div id="profile-compliance-msg" class="xstyle-039"></div>
        </div>
        <div class="form-section is-hidden" id="reviews-section">
          <h3>My Reviews</h3>
          <div class="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <p>Reviews coming soon. You'll be able to rate and review businesses here.</p>
          </div>
        </div>
      </div>

    </div>
  </div>
</div>

<div class="halal-legal-footer">
  <a href="privacy-policy.php">Datenschutz</a>
  <span class="footer-sep">·</span>
  <a href="cookie-policy.php">Cookies</a>
  <span class="footer-sep">·</span>
  <a href="terms-and-conditions.php">AGB</a>
  <span class="footer-sep">·</span>
  <a href="impressum.php">Impressum</a>
<?php function jsTag($src) { $p = __DIR__ . '/' . $src; $v = file_exists($p) ? filemtime($p) : time(); echo '<script src="' . $src . '?v=' . $v . '"></script>'; } ?>
</div>

<?php jsTag('js/main.js'); jsTag('js/user-auth.js'); jsTag('js/notification-center.js'); jsTag('js/user-dashboard.js'); jsTag('js/user-businesses.js'); jsTag('js/user-ads.js'); jsTag('js/user-events.js'); jsTag('js/user-jobs.js'); jsTag('js/user-profile.js'); jsTag('js/user-applications.js'); jsTag('js/user-stories.js'); jsTag('js/user-reports.js'); jsTag('js/user-compliance.js'); jsTag('js/user-page.js'); ?>
<script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
<script src="js/cookie-banner.js" defer></script>
</body>
</html>
