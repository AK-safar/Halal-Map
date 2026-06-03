<?php
require_once __DIR__ . '/api/db.php';
secureSessionStart();

// Redirect admin users to their own dashboard
if (!empty($_SESSION['admin_logged_in'])) {
    header('Location: admin.php');
    exit;
}
// Redirect to access.php if not logged in
if (empty($_SESSION['user_logged_in'])) {
    header('Location: access.php');
    exit;
}
?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>HALAL MAP – User Dashboard</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
<link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="stylesheet" href="css/user-dashboard.css">
<link rel="stylesheet" href="css/cookie-banner.css">
<script src="https://unpkg.com/lucide@latest"></script>
</head>
<body>

<!-- ===== DASHBOARD VIEW ===== -->
<div class="view" id="view-dashboard">
  <div class="dashboard" id="dashboard">

    <!-- Sidebar -->
    <div class="dash-sidebar">
      <div class="dash-logo">
        <img src="media/logos/logo.png" alt="HALAL MAP">
        <strong>HALAL MAP</strong>
      </div>
      <nav class="dash-nav">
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
          Ad Request
        </a>
        <a data-tab="my-jobs" data-action="switchTab" data-arg="my-jobs" class="nav-business">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
          Job Posting
        </a>
        <a data-tab="my-applications" data-action="switchTab" data-arg="my-applications" class="nav-business">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          Applications
        </a>
        <a data-tab="daily-status" data-action="switchTab" data-arg="daily-status" class="nav-business">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          Stories
        </a>
        <a href="map.php" class="nav-map-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
          Map
        </a>
        <a data-tab="my-job-applied" data-action="switchTab" data-arg="my-job-applied">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          Job Applied
        </a>
        <a data-tab="my-reviews" data-action="switchTab" data-arg="my-reviews">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          Reviews
        </a>
        <a data-tab="my-reports" data-action="switchTab" data-arg="my-reports">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>
          Reports
        </a>
        <div class="nav-spacer"></div>
        <a data-tab="settings" data-action="switchTab" data-arg="settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          Settings
        </a>
        <a data-action="handleLogout" class="nav-logout">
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
          <a href="map.php" class="btn btn-sm btn-outline">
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
              <div class="widget-label">Total Businesses</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="my-businesses">
              <div class="widget-icon widget-icon-warning">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              </div>
              <div class="widget-value" id="ov-pending-biz">0</div>
              <div class="widget-label">Pending Review</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="my-businesses">
              <div class="widget-icon widget-icon-success">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <div class="widget-value" id="ov-approved-biz">0</div>
              <div class="widget-label">Approved</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="my-businesses">
              <div class="widget-icon widget-icon-danger">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </div>
              <div class="widget-value" id="ov-rejected-biz">0</div>
              <div class="widget-label">Rejected</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="ad-requests">
              <div class="widget-icon widget-icon-warning">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
              </div>
              <div class="widget-value" id="ov-ad-pending">0</div>
              <div class="widget-label">Ad Requests</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="ad-requests">
              <div class="widget-icon widget-icon-success">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
              </div>
              <div class="widget-value" id="ov-ad-active">0</div>
              <div class="widget-label">Active Ads</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="my-jobs">
              <div class="widget-icon widget-icon-purple">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
              </div>
              <div class="widget-value" id="ov-total-jobs">0</div>
              <div class="widget-label">Job Postings</div>
            </div>
            <div class="widget" data-action="overviewClick" data-arg="my-applications">
              <div class="widget-icon widget-icon-accent">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <div class="widget-value" id="ov-total-apps">0</div>
              <div class="widget-label">Applications</div>
            </div>
          </div>

          <div id="notif-center-container"></div>

          <div id="biz-profile-status"></div>
          <div id="compliance-banner" class="is-hidden"></div>
        </div>

        <!-- === My Businesses Tab === -->
        <div class="dash-tab" id="my-businesses-tab">
          <div id="biz-form-wrap" class="form-section">
            <h3 id="biz-form-title">My Business Profile</h3>
            <div id="biz-profile-status-mb"></div>
            <div class="auth-success" id="biz-form-success" style="display:none"></div>
            <div class="auth-error" id="biz-form-error" style="display:none"></div>
            <form id="add-biz-form" onsubmit="handleBusinessSubmit(event)">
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

              <h3>Address</h3>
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

              <h3>Details</h3>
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
                  <label>Video URL (YouTube)</label>
                  <input type="url" id="biz-video" placeholder="https://youtube.com/watch?v=...">
                </div>
              </div>

              <div class="field">
                <label>Why Halal?</label>
                <textarea id="biz-halal" placeholder="Explain how your business meets halal standards..."></textarea>
              </div>

              <div class="field">
                <label>Business Legal Type</label>
                <select id="biz-legal-type" onchange="toggleLegalTypeCustom()">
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
              <div class="field" id="biz-legal-type-other-wrap" style="display:none">
                <label>Specify legal type</label>
                <input type="text" id="biz-legal-type-other" placeholder="Enter your legal structure">
              </div>

              <div id="user-license-section">
                <h3>Trade License</h3>
                <div id="user-license-preview"></div>
                <div>
                  <input type="file" id="user-license-upload" accept="image/*,.pdf">
                  <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserLicense">Upload</button>
                  <button type="button" class="btn btn-sm btn-danger" id="user-license-remove-btn" data-action="removeUserLicense" style="display:none">Remove</button>
                </div>
                <div>Optional. Upload your business trade license (JPG, PNG, PDF, max 10MB).</div>
              </div>

              <div id="user-logo-section">
                <h3>Business Logo</h3>
                <div id="user-logo-preview"></div>
                <div>
                  <input type="file" id="user-logo-upload" accept="image/*">
                  <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserLogo">Upload</button>
                  <button type="button" class="btn btn-sm btn-danger" id="user-logo-remove-btn" data-action="removeUserLogo" style="display:none">Remove</button>
                </div>
              </div>

              <div id="user-thumb-section">
                <h3>Business Thumbnail</h3>
                <div id="user-thumb-preview"></div>
                <div>
                  <input type="file" id="user-thumb-upload" accept="image/*">
                  <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserThumbnail">Upload</button>
                </div>
              </div>

              <div id="user-photo-section">
                <h3>Photo Gallery</h3>
                <div id="user-photos-list"></div>
                <div>
                  <input type="file" id="user-photo-upload" accept="image/*">
                  <button type="button" class="btn btn-sm btn-primary" data-action="uploadUserPhoto">Upload</button>
                </div>
              </div>

              <div class="modal-actions">
                <button type="submit" class="btn btn-primary" id="biz-submit-btn">Submit for Review</button>
                <button type="button" class="btn" id="biz-cancel-btn" data-action="resetBusinessForm" style="display:none">Cancel</button>
              </div>
            </form>
          </div>
        </div>

        <!-- === Ad Requests Tab === -->
        <div class="dash-tab" id="ad-requests-tab">
          <div class="form-section">
            <h3>Submit Ad Request</h3>
            <div class="auth-success" id="ad-form-success" style="display:none"></div>
            <div class="auth-error" id="ad-form-error" style="display:none"></div>
            <form id="ad-request-form" onsubmit="handleAdRequestSubmit(event)">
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
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>
              <p>No ad requests yet. Submit your first campaign!</p>
            </div>
          </div>
        </div>

        <!-- === My Job Postings Tab === -->
        <div class="dash-tab" id="my-jobs-tab">
          <div class="form-section">
            <h3>Submit a Job Posting</h3>
            <p>Postings will be reviewed by an admin before going live.</p>
            <div class="auth-success" id="job-form-success" style="display:none"></div>
            <div class="auth-error" id="job-form-error" style="display:none"></div>
            <form id="job-form" onsubmit="handleJobSubmit(event)">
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
                <button type="button" class="btn btn-sm btn-outline" id="job-cancel-btn" style="display:none">Cancel</button>
              </div>
            </form>
          </div>

          <div class="table-wrap">
            <div class="table-header">
              <h3>My Job Postings</h3>
              <div class="table-actions">
                <select id="job-list-status-filter" onchange="loadMyJobs()">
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
              <div class="auth-success" id="story-form-success" style="display:none"></div>
              <div class="auth-error" id="story-form-error" style="display:none"></div>

              <div id="story-no-business" class="empty-state" style="display:none">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <p>You don't have any approved businesses. Add a business first to post a Story.</p>
              </div>

              <div class="story-form-container">
                <form id="story-form" onsubmit="handleStorySubmit(event)">
                  <input type="hidden" id="story-business-id" value="">

                  <div class="field">
                    <label>Content Type</label>
                    <div class="story-content-type">
                      <label class="story-type-pill active" id="story-type-photos-label">
                        <input type="radio" name="story-type" value="photos" checked onchange="toggleStoryType()" hidden>
                        <svg class="story-type-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                        Photos
                        <span class="story-type-hint">up to 5</span>
                      </label>
                      <label class="story-type-pill" id="story-type-video-label">
                        <input type="radio" name="story-type" value="video" onchange="toggleStoryType()" hidden>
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
                  <th>Business</th><th>Type</th><th>Media</th><th>Created</th><th>Expires</th><th>Status</th><th>Actions</th>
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

        <!-- === Job Applied Tab === -->
        <div class="dash-tab" id="my-job-applied-tab">
          <div class="table-wrap">
            <div class="table-header">
              <h3>Jobs I Applied To</h3>
            </div>
            <div class="table-body">
              <div id="job-applied-list"></div>
              <div class="empty-state" id="job-applied-empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                <p>No job applications yet.</p>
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
    <table id="reviews-table">
      <thead><tr>
        <th>Business</th><th>User</th><th>Rating</th><th>Comment</th><th>Status</th><th>Date</th>
      </tr></thead>
      <tbody id="reviews-table-body"></tbody>
    </table>
            <div id="reviews-empty" class="empty-state">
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
            <table id="reports-table">
              <thead><tr>
                <th>Date</th><th>Business</th><th>Reason</th><th>Reported By</th><th>Details</th><th>Status</th>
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
                <select id="biz-app-status-filter" onchange="loadMyApplications()">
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
                <form id="profile-form" onsubmit="handleProfileSubmit(event)">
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
</div>

<script src="js/main.js"></script>
<script src="js/user-auth.js"></script>
<script src="js/notification-center.js"></script>
<script src="js/user-dashboard.js"></script>
<script src="js/user-businesses.js"></script>
<script src="js/user-ads.js"></script>
<script src="js/user-jobs.js"></script>
<script src="js/user-profile.js"></script>
<script src="js/user-applications.js"></script>
<script src="js/user-stories.js"></script>
<script src="js/user-reports.js"></script>
<script src="js/user-compliance.js"></script>
<script src="js/user-page.js"></script>
<script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
<script src="js/cookie-banner.js" defer></script>
</body>
</html>
