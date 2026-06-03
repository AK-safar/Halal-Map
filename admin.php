<?php
require_once __DIR__ . '/api/db.php';
secureSessionStart();

// Redirect business users to their own dashboard
if (!empty($_SESSION['user_logged_in']) && empty($_SESSION['admin_logged_in'])) {
    header('Location: dashboard.php');
    exit;
}

// Ensure admin is authenticated
if (empty($_SESSION['admin_logged_in'])) {
    // Try token-based session fallback
    $sessionUser = getSessionUser();
    if (!$sessionUser || $sessionUser['role'] !== 'admin') {
        header('Location: access.php');
        exit;
    }
}
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="csrf-token" content="<?= htmlspecialchars(generateCsrfToken(), ENT_QUOTES) ?>" />
<title>Halal Dashboard — Admin</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
  <link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
  <link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/admin.css">
<script src="https://unpkg.com/lucide@latest"></script>
</head>
<body>

<aside id="sidebar">
  <div class="sidebar-brand">
    <div>
      <img src="media/logos/logo.png" alt="">
      <div>
        <h2>Halal Dashboard</h2>
        <small>Admin Panel</small>
      </div>
    </div>
  </div>
  <div class="sidebar-nav-wrap">
  <div class="nav-item active" data-tab="overview" onclick="switchTab('overview')"><i data-lucide="layout-dashboard"></i><span>Overview</span></div>
  <div class="nav-item" data-tab="businesses" onclick="switchTab('businesses')"><i data-lucide="store"></i><span>Businesses</span></div>
  <div class="nav-item" data-tab="business-users" onclick="switchTab('business-users')"><i data-lucide="building"></i><span>Business Users</span></div>
  <div class="nav-item" data-tab="users" onclick="switchTab('users')"><i data-lucide="users"></i><span>Users</span></div>
  <div class="nav-item" data-tab="admins" onclick="switchTab('admins')"><i data-lucide="shield"></i><span>Admins</span></div>
  <div class="nav-sub-items" id="admin-sub-items">
    <div class="nav-item nav-sub-item" data-tab="events" onclick="switchTab('events')"><i data-lucide="calendar"></i><span>Events</span></div>
    <div class="nav-item nav-sub-item" data-tab="categories" onclick="switchTab('categories')"><i data-lucide="layers"></i><span>Categories</span></div>
  </div>
  <div class="nav-item" data-tab="pending" onclick="switchTab('pending')"><i data-lucide="clock"></i><span>Pending Users</span></div>
  <div class="nav-item" data-tab="compliance" onclick="switchTab('compliance')"><i data-lucide="clipboard-check"></i><span>Compliance</span></div>
  <div class="nav-item" data-tab="ads" onclick="switchTab('ads')"><i data-lucide="megaphone"></i><span>Ads</span></div>
  <div class="nav-item" data-tab="stories" onclick="switchTab('stories')"><i data-lucide="camera"></i><span>Stories</span></div>
  <div class="nav-item" data-tab="pages" onclick="switchTab('pages')"><i data-lucide="file-text"></i><span>Pages</span></div>
  <div class="nav-item" data-tab="seo" onclick="switchTab('seo')"><i data-lucide="search"></i><span>SEO & Branding</span></div>
  <div class="nav-item" data-tab="reviews" onclick="switchTab('reviews')"><i data-lucide="star"></i><span>Reviews</span></div>
  <div class="nav-item" data-tab="reports" onclick="switchTab('reports')"><i data-lucide="flag"></i><span>Reports</span></div>
  <div class="nav-item" data-tab="jobs" onclick="switchTab('jobs')"><i data-lucide="briefcase"></i><span>Jobs</span></div>
  <div class="nav-item" data-tab="applications" onclick="switchTab('applications')"><i data-lucide="file-text"></i><span>Applications</span></div>
  <div class="nav-item" data-tab="analytics" onclick="switchTab('analytics')"><i data-lucide="bar-chart-3"></i><span>Analytics</span></div>
  <div class="sidebar-spacer"></div>
  <div class="nav-item" data-tab="settings" onclick="switchTab('settings')"><i data-lucide="settings"></i><span>Settings</span></div>
  <div class="nav-item logout" id="logout-btn"><i data-lucide="log-out"></i><span>Logout</span></div>
  </div>
</aside>

<div id="main">
  <div class="dash-header">
    <h2 id="page-title">Overview</h2>
    <div class="dash-header-right">
      <button id="theme-btn" class="btn btn-sm btn-outline" type="button" title="Toggle theme">
        <i data-lucide="moon"></i>
      </button>
      <button id="notif-btn" class="btn btn-sm btn-outline" title="Notifications" onclick="switchTab('overview')" style="position:relative">
        <i data-lucide="bell"></i>
      </button>
      <a href="map.php" class="btn btn-sm btn-outline dash-map-link">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
        Open Map
      </a>
      <div class="dash-user-badge" id="admin-user-badge" onclick="switchTab('settings')" style="cursor:pointer">
        <span id="dash-user-name"><?= htmlspecialchars($_SESSION['admin_name'] ?? $_SESSION['user_name'] ?? 'Admin') ?></span>
        <div class="avatar avatar-clickable" id="dash-user-avatar"><?php
          $avatar = $_SESSION['user_avatar'] ?? '';
          if ($avatar) {
            echo '<img src="' . htmlspecialchars($avatar) . '" alt="" />';
          } else {
            echo '<i data-lucide="user"></i>';
          }
        ?></div>
      </div>
    </div>
  </div>

  <!-- Overview Tab -->
  <div class="tab-panel active" id="tab-overview">
    <div class="stats-row" id="stats-row"></div>

    <!-- Analytics Overview Summary -->
    <div class="overview-analytics" id="overview-analytics">
      <div class="oa-header">
        <h3>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 16l4-8 4 4 4-6"/></svg>
          Traffic Overview
        </h3>
        <button class="btn btn-sm" onclick="switchTab('analytics')">
          View Full Analytics
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </div>
      <div class="oa-cards" id="oa-cards">
        <div class="oa-card"><div class="oa-num" id="oa-today">—</div><div class="oa-label">Today</div><div class="oa-sub" id="oa-today-unique"></div></div>
        <div class="oa-card"><div class="oa-num" id="oa-week">—</div><div class="oa-label">This Week</div></div>
        <div class="oa-card"><div class="oa-num" id="oa-month">—</div><div class="oa-label">This Month</div><div class="oa-sub" id="oa-month-unique"></div></div>
        <div class="oa-card"><div class="oa-num" id="oa-growth">—</div><div class="oa-label">Growth (7d)</div><div class="oa-sub" id="oa-growth-label"></div></div>
      </div>
      <div class="oa-spark-wrap" id="oa-spark-wrap">
        <div class="oa-spark" id="oa-spark"></div>
      </div>
    </div>

    <div class="stats-row stats-row-triple">
      <div class="stat-card">
        <div class="stat-label">Recently Added</div>
        <div id="recently-added" class="recent-list">
          <div>Loading...</div>
        </div>
        <div style="margin-top:12px;">
          <button class="btn btn-sm" onclick="switchTab('businesses')">View All →</button>
        </div>
      </div>
      <div class="stat-card"><div id="notif-center-container"></div></div>
      <div class="stat-card">
        <div class="stat-label">Quick Actions</div>
        <div class="qa-wrap">
          <div class="qa-card" data-tab="businesses">
            <i data-lucide="store" style="color:var(--accent)"></i>
            <span>Businesses</span>
          </div>
          <div class="qa-card" data-tab="business-users">
            <i data-lucide="building" style="color:#06b6d4"></i>
            <span>Business Users</span>
          </div>
          <div class="qa-card" data-tab="users">
            <i data-lucide="users" style="color:#3b82f6"></i>
            <span>Users</span>
          </div>
          <div class="qa-card" data-tab="admins">
            <i data-lucide="shield" style="color:#8b5cf6"></i>
            <span>Admins</span>
          </div>
          <div class="qa-card" data-tab="pending">
            <i data-lucide="clock" style="color:#eab308"></i>
            <span>Pending Users</span>
          </div>
          <div class="qa-card" data-tab="compliance">
            <i data-lucide="clipboard-check" style="color:#22c55e"></i>
            <span>Compliance</span>
          </div>
          <div class="qa-card" data-tab="ads">
            <i data-lucide="megaphone" style="color:#f97316"></i>
            <span>Ads</span>
          </div>
          <div class="qa-card" data-tab="stories">
            <i data-lucide="camera" style="color:#ec4899"></i>
            <span>Stories</span>
          </div>
          <div class="qa-card" data-tab="reviews">
            <i data-lucide="star" style="color:#f59e0b"></i>
            <span>Reviews</span>
          </div>
          <div class="qa-card" data-tab="reports">
            <i data-lucide="flag" style="color:#ef4444"></i>
            <span>Reports</span>
          </div>
          <div class="qa-card" data-tab="jobs">
            <i data-lucide="briefcase" style="color:#6366f1"></i>
            <span>Jobs</span>
          </div>
          <div class="qa-card" data-tab="applications">
            <i data-lucide="file-text" style="color:#14b8a6"></i>
            <span>Applications</span>
          </div>
          <div class="qa-card" data-tab="events">
            <i data-lucide="calendar" style="color:#a855f7"></i>
            <span>Events</span>
          </div>
          <div class="qa-card" data-tab="categories">
            <i data-lucide="layers" style="color:#64748b"></i>
            <span>Categories</span>
          </div>
          <div class="qa-card" data-tab="analytics">
            <i data-lucide="bar-chart-3" style="color:#0ea5e9"></i>
            <span>Analytics</span>
          </div>
          <div class="qa-card" data-tab="settings">
            <i data-lucide="settings" style="color:#94a3b8"></i>
            <span>Settings</span>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Businesses Tab -->
  <div class="tab-panel" id="tab-businesses">
    <div class="table-wrap">
      <div class="table-header">
        <h3>All Businesses</h3>
        <div class="table-actions">
          <button class="btn btn-primary" onclick="openBizModal()">+ Add</button>
        </div>
      </div>
      <div>
        <div class="filter-bar">
          <input type="text" class="search-input" id="biz-search" placeholder="Search..." oninput="renderBizTable()" />
          <select id="biz-cat-filter" onchange="updateSubcatFilter(); renderBizTable();">
            <option value="all">All Categories</option>
          </select>
          <select id="biz-subcat-filter" onchange="renderBizTable();">
            <option value="all">All Subcategories</option>
          </select>
          <select id="biz-legal-filter" onchange="renderBizTable();">
            <option value="all">All Legal Types</option>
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
          </select>
          <span class="sort-label">Sort:</span>
          <select id="biz-sort" onchange="renderBizTable();">
            <option value="category">Category</option>
            <option value="date_desc" selected>Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="alpha">Alphabetical</option>
            <option value="hplus">Halal Score</option>
            <option value="approval">Approval</option>
            <option value="compliance">Compliance Score</option>
          </select>
        </div>
      </div>
      <div id="biz-grouped-container"></div>
      <div id="biz-empty" class="empty-state">No businesses found</div>
    </div>
  </div>

  <!-- Business Users Tab -->
  <div class="tab-panel" id="tab-business-users">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Business User Accounts</h3>
        <div class="table-actions">
          <input type="text" id="biz-user-search" class="stories-filter-select" placeholder="Search business users..." oninput="loadBusinessUsers()">
          <select id="biz-user-status-filter" onchange="loadBusinessUsers()">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select id="biz-user-sort" onchange="loadBusinessUsers()">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </div>
      </div>
      <table>
        <thead><tr>
          <th>Name</th><th>Email</th><th>Role</th><th>Businesses</th><th>Status</th><th>Created</th><th>Actions</th>
        </tr></thead>
        <tbody id="biz-users-table-body"></tbody>
      </table>
      <div class="empty-state" id="biz-users-empty"><p>No business users found.</p></div>
    </div>
  </div>

  <!-- Pending Users Tab -->
  <div class="tab-panel" id="tab-pending">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Pending Submissions</h3>
        <div class="table-actions">
          <input type="text" id="pending-search" class="stories-filter-select" placeholder="Search pending..." oninput="loadPending()">
          <select id="pending-status-filter" class="stories-filter-select" onchange="loadPending()">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Business Name</th><th>Submitted By</th><th>Date</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="pending-table-body"></tbody></table>
      <div id="pending-empty" class="empty-state">No pending submissions</div>
    </div>
  </div>

  <!-- Reviews Tab -->
  <div class="tab-panel" id="tab-reviews">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Reviews (Pending Moderation)</h3>
        <div class="table-actions">
          <input type="text" id="reviews-search" class="stories-filter-select" placeholder="Search reviews..." oninput="renderReviewsTable()">
          <select id="reviews-status-filter" class="stories-filter-select" onchange="renderReviewsTable()">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Business ID</th><th>User</th><th>Rating</th><th>Text</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="reviews-table-body"></tbody></table>
      <div id="reviews-empty" class="empty-state">No reviews</div>
    </div>
  </div>

  <!-- Reports Tab -->
  <div class="tab-panel" id="tab-reports">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Story Reports</h3>
        <div class="table-actions">
          <select id="sr-filter-status" class="stories-filter-select" onchange="loadStoryReports()">
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="dismissed">Dismissed</option>
            <option value="story_removed">Story Removed</option>
          </select>
          <select id="sr-filter-reason" class="stories-filter-select" onchange="loadStoryReports()">
            <option value="">All Reasons</option>
            <option value="inappropriate_content">Inappropriate</option>
            <option value="non_halal">Non-Halal</option>
            <option value="offensive_language">Offensive</option>
            <option value="hate_speech">Hate Speech</option>
            <option value="spam_scam">Spam/Scam</option>
            <option value="misleading">Misleading</option>
            <option value="copyright_violation">Copyright</option>
            <option value="violence">Violence</option>
            <option value="illegal_activity">Illegal</option>
            <option value="other">Other</option>
          </select>
          <input type="text" id="sr-filter-search" class="stories-filter-select" placeholder="Search..." oninput="loadStoryReports()">
        </div>
      </div>
      <div class="table-scroll">
        <table><thead><tr>
          <th>Date</th><th>Business</th><th>Reason</th><th>Reported By</th><th>Comment</th><th>Status</th><th>Notes</th><th>Actions</th>
        </tr></thead><tbody id="sr-table-body"></tbody></table>
      </div>
      <div class="empty-state" id="sr-empty"><p>No reports found.</p></div>
    </div>
  </div>

  <!-- Users Tab -->
  <div class="tab-panel" id="tab-users">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Registered Users</h3>
        <div class="table-actions">
          <input type="text" id="user-search" class="stories-filter-select" placeholder="Search users..." oninput="loadUsers()">
          <select id="user-verify-filter" onchange="loadUsers()">
            <option value="all">All</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
          <select id="user-status-filter" onchange="loadUsers()">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select id="user-sort" onchange="loadUsers()">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Avatar</th><th>Name</th><th>Email</th><th>Registered</th><th>Verified</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="users-table-body"></tbody></table>
      <div id="users-empty" class="empty-state">No registered users</div>
    </div>
  </div>

  <!-- Admins Tab -->
  <div class="tab-panel" id="tab-admins">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Admin Accounts</h3>
        <div class="table-actions">
          <input type="text" id="admin-search" class="stories-filter-select" placeholder="Search admins..." oninput="loadAdmins()">
          <select id="admin-status-filter" class="stories-filter-select" onchange="loadAdmins()">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button class="btn btn-sm btn-primary" onclick="openAddAdminModal()">+ Add Admin</button>
        </div>
      </div>
      <table><thead><tr>
        <th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Businesses</th><th>Created</th><th>Actions</th>
      </tr></thead><tbody id="admins-table-body"></tbody></table>
      <div id="admins-empty" class="empty-state">No admin accounts found.</div>
    </div>
  </div>

  <!-- Categories Tab -->
  <div class="tab-panel" id="tab-categories">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Manage Categories</h3>
        <div class="table-actions">
          <button class="btn btn-primary" onclick="addCategory()">+ Add Category</button>
        </div>
      </div>
      <div class="table-body">
        Categories are used to organize businesses. Changes apply to the admin panel and frontend.
      </div>
      <div id="categories-list"></div>
      <div id="categories-empty" class="empty-state">No categories defined</div>
    </div>
  </div>

  <!-- Ads Tab -->
  <div class="tab-panel" id="tab-ads">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Ad Campaigns</h3>
        <div class="table-actions">
          <select id="ads-cat-filter" class="stories-filter-select" onchange="renderAdsTable()">
            <option value="all">All Categories</option>
          </select>
          <button class="btn btn-primary" onclick="openAdModal()">+ New Ad</button>
        </div>
      </div>
      <table><thead><tr>
        <th>Title</th><th>Business</th><th>Cities</th><th>Categories</th><th>Priority</th><th>Dates</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="ads-table-body"></tbody></table>
      <div id="ads-empty" class="empty-state">No ad campaigns. Create one!</div>
    </div>

    <div class="table-wrap">
      <div class="table-header">
        <h3>Ads Requests</h3>
        <div class="table-actions">
          <select id="adreq-filter" onchange="loadAdRequests()">
            <option value="all" selected>All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="active">Active</option>
            <option value="converted">Converted</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Title</th><th>Business</th><th>City</th><th>Category</th><th>Dates</th><th>Budget</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="adreq-table-body"></tbody></table>
      <div id="adreq-empty" class="empty-state"><p>No ad requests.</p></div>
    </div>
  </div>

  <!-- Jobs Tab -->
  <div class="tab-panel" id="tab-jobs">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Job Postings</h3>
        <div class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="adminCreateJob()">+ New Job</button>
          <select id="jobs-cat-filter" class="stories-filter-select" onchange="loadAdminJobs()">
            <option value="all">All Categories</option>
          </select>
          <select id="jobs-filter" class="stories-filter-select" onchange="loadAdminJobs()">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Title</th><th>Business Name</th><th>Type</th><th>Location</th><th>Posted</th><th>Status</th><th>Featured</th><th>Actions</th>
      </tr></thead><tbody id="jobs-table-body"></tbody></table>
      <div class="empty-state" id="jobs-empty"><p>No job postings.</p></div>
    </div>
  </div>

  <!-- Events Tab -->
  <div class="tab-panel" id="tab-events">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Events</h3>
        <div class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="openEventModal()">+ New Event</button>
          <select id="events-cat-filter" class="stories-filter-select" onchange="loadAdminEvents()">
            <option value="all">All Categories</option>
          </select>
          <select id="events-filter" class="stories-filter-select" onchange="loadAdminEvents()">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="expired">Expired</option>
            <option value="draft">Draft</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Title</th><th>Organizer</th><th>City</th><th>Date</th><th>Access</th><th>Status</th><th>Featured</th><th>Actions</th>
      </tr></thead><tbody id="events-table-body"></tbody></table>
      <div class="empty-state" id="events-empty"><p>No events.</p></div>
    </div>
  </div>

  <!-- Applications Tab -->
  <div class="tab-panel" id="tab-applications">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Applications</h3>
        <div class="table-actions">
          <select id="admin-app-status-filter" class="stories-filter-select" onchange="loadAdminApplications()">
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
          </select>
          <input type="text" id="admin-app-search" class="stories-filter-select" placeholder="Search..." oninput="loadAdminApplications()">
        </div>
      </div>
      <table><thead><tr>
        <th>Applicant</th><th>Job</th><th>Business</th><th>Email</th><th>Submitted</th><th>Status</th><th>Actions</th>
      </tr></thead><tbody id="admin-app-table-body"></tbody></table>
      <div class="empty-state" id="admin-app-empty"><p>No applications.</p></div>
    </div>
  </div>

  <!-- Stories Tab -->
  <div class="tab-panel" id="tab-stories">
    <div class="table-wrap">
        <div class="table-header">
          <h3>Create Story</h3>
        </div>
        <div class="table-body">
          <div class="story-form-container">
          <div class="auth-success" id="admin-story-success"></div>
          <div class="auth-error" id="admin-story-error"></div>
          <form id="admin-story-form" onsubmit="handleAdminStorySubmit(event)" novalidate>
            <!-- Target Type -->
            <div class="field">
              <label>Target Type *</label>
              <div class="story-target-group">
                <label class="story-target-option active" data-target="business">
                  <input type="radio" name="admin-story-target" value="business" checked onchange="updateStoryTarget()" hidden>
                  <svg class="story-target-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                  <span class="story-target-label">Business</span>
                </label>
                <label class="story-target-option" data-target="event">
                  <input type="radio" name="admin-story-target" value="event" onchange="updateStoryTarget()" hidden>
                  <svg class="story-target-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span class="story-target-label">Event</span>
                </label>
              </div>
            </div>

            <!-- Select target -->
            <div class="field" id="admin-story-target-business">
              <label>Select Business *</label>
              <select id="admin-story-business" required>
                <option value="">-- Select --</option>
              </select>
            </div>
            <div class="field" id="admin-story-target-event" style="display:none;">
              <label>Select Event *</label>
              <select id="admin-story-event" required>
                <option value="">-- Select --</option>
              </select>
            </div>

            <!-- Content Type -->
            <div class="field">
              <label>Content Type</label>
              <div class="story-content-type">
                <label class="story-type-pill active">
                  <input type="radio" name="admin-story-type" value="photos" checked onchange="toggleAdminStoryType()" hidden>
                  <svg class="story-type-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                  Photos
                  <span class="story-type-hint">up to 5</span>
                </label>
                <label class="story-type-pill">
                  <input type="radio" name="admin-story-type" value="video" onchange="toggleAdminStoryType()" hidden>
                  <svg class="story-type-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                  Video
                  <span class="story-type-hint">max 30s</span>
                </label>
              </div>
            </div>

            <!-- File uploads -->
            <div class="field" id="admin-story-photos-field">
              <label>Photos *</label>
              <div class="story-upload-area" id="admin-story-photos-area">
                <input type="file" id="admin-story-photos" accept="image/*" multiple hidden>
                <svg class="story-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <span class="story-upload-text">Click to upload photos</span>
                <span class="story-upload-hint">JPG, PNG, GIF, WebP</span>
              </div>
            </div>
            <div class="field" id="admin-story-video-field" style="display:none;">
              <label>Videos *</label>
              <div class="story-upload-area" id="admin-story-video-area">
                <input type="file" id="admin-story-video" accept="video/mp4,video/webm,video/ogg" multiple hidden>
                <svg class="story-upload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                <span class="story-upload-text">Click to upload videos</span>
                <span class="story-upload-hint">MP4, WebM, OGG (up to 5, max 30s each)</span>
              </div>
              <div id="admin-video-trim-list"></div>
            </div>

            <!-- Submit -->
            <button type="submit" class="btn btn-primary story-submit-btn" id="admin-story-submit">
              <svg style="width:16px;height:16px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Post Story
            </button>

            <!-- Processing overlay -->
            <div id="admin-story-processing" class="story-processing">
              <div class="story-processing-bar-track">
                <div class="story-processing-bar-fill" id="admin-story-progress-bar"></div>
              </div>
              <div class="story-processing-info">
                <div class="story-processing-text" id="admin-story-progress-text">Processing video...</div>
                <button type="button" class="story-processing-cancel" id="admin-story-cancel-btn">Cancel</button>
              </div>
            </div>
          </form>
        </div>
        </div>
    </div>

    <div class="table-wrap">
      <div class="table-header">
        <h3>Stories</h3>
        <div class="table-actions">
          <input type="text" class="stories-filter-select" id="stories-search-input" placeholder="Keyword..." oninput="applyStoryFilters()">
          <select class="stories-filter-select" id="stories-type-filter" onchange="filterStories(this.value)">
            <option value="all">All</option>
            <option value="business">Business</option>
            <option value="event">Event</option>
          </select>
          <select class="stories-filter-select" id="stories-date-sort" onchange="applyStoryFilters()">
            <option value="latest">Latest</option>
            <option value="oldest">Oldest</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>
      <table><thead><tr>
        <th>Target</th><th>Type</th><th>Media</th><th>Created</th><th>Expires</th><th>Actions</th>
      </tr></thead><tbody id="admin-stories-body"></tbody></table>
    </div>
  </div>

  <!-- Compliance Tab -->
  <div class="tab-panel" id="tab-compliance">
    <div class="table-wrap">
      <div class="table-header">
        <h3>Halal Compliance Questions</h3>
        <div class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="openComplianceQuestionModal()">+ Add Question</button>
        </div>
      </div>
      <table><thead><tr>
        <th>#</th>
        <th>Question</th>
        <th>Required</th>
        <th>Active</th>
        <th>Actions</th>
      </tr></thead><tbody id="compliance-table-body"></tbody></table>
      <div id="compliance-empty" class="empty-state"><p>No compliance questions yet. Add one to get started.</p></div>
    </div>

    <div class="table-wrap">
      <div class="table-header">
        <h3>Business Halal Compliance Scores</h3>
        <div class="table-actions">
        </div>
      </div>
      <table><thead><tr>
        <th>Business</th>
        <th>Score</th>
        <th>Badge</th>
        <th>Answered</th>
        <th>Actions</th>
      </tr></thead><tbody id="compliance-scores-body"></tbody></table>
      <div id="compliance-scores-empty" class="empty-state"><p>No score data yet.</p></div>
    </div>

    <!-- Audit Log -->
    <div class="table-wrap">
      <div class="table-header">
        <h3>Compliance Audit Log</h3>
        <div class="table-actions">
          <button class="btn btn-secondary" onclick="clearAuditLog()" style="font-size:13px;">Reset</button>
        </div>
      </div>
      <div class="filter-bar" style="margin-bottom:8px;gap:6px;">
        <select id="audit-cat-filter" onchange="renderComplianceAudit()">
          <option value="all">All Categories</option>
          <option value="answers_updated">Answers Updated</option>
          <option value="review_requested">Review Requested</option>
          <option value="badge_overridden">Badge Overridden</option>
        </select>
        <select id="audit-status-filter" onchange="renderComplianceAudit()">
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
        </select>
        <input type="text" class="search-input" id="audit-search" placeholder="Search..." oninput="renderComplianceAudit()" style="flex:0 0 140px;" />
      </div>
      <table><thead><tr>
        <th>Date</th>
        <th>Business</th>
        <th>User</th>
        <th>Action</th>
        <th>Details</th>
      </tr></thead><tbody id="compliance-audit-body"></tbody></table>
      <div id="compliance-audit-empty" class="empty-state"><p>No audit entries yet.</p></div>
    </div>
  </div>

  <!-- Settings Tab -->
  <div class="tab-panel" id="tab-settings">
    <div class="table-wrap">
      <div class="table-header"><h3>Admin Settings</h3></div>
      <div class="table-body">

        <!-- Profile Information -->
        <div class="form-section">
          <h3>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            Profile Information
          </h3>
          <div class="admin-prof-msg" id="admin-prof-success" style="display:none;color:var(--green,#22c55e);margin-bottom:8px"></div>
          <div class="admin-prof-msg" id="admin-prof-error" style="display:none;color:var(--red,#ef4444);margin-bottom:8px"></div>
          <form id="admin-profile-form" onsubmit="return saveAdminProfile(event)">
            <div class="settings-grid">
              <div>
                <label class="admin-label">First Name</label>
                <input type="text" id="admin-prof-first-name" class="admin-input" placeholder="Your first name">
              </div>
              <div>
                <label class="admin-label">Last Name</label>
                <input type="text" id="admin-prof-last-name" class="admin-input" placeholder="Your last name">
              </div>
            </div>
            <div class="settings-grid">
              <div>
                <label class="admin-label">Email Address</label>
                <input type="email" id="admin-prof-email" class="admin-input" readonly>
              </div>
              <div>
                <label class="admin-label">Username</label>
                <div class="input-with-status">
                  <input type="text" id="admin-prof-username" class="admin-input" placeholder="3-30 chars, a-z, 0-9, _" oninput="checkAdminUsernameAvailability()">
                  <span id="admin-prof-username-status" class="username-status"></span>
                </div>
              </div>
            </div>

            <div class="field">
              <label>Personal Photo</label>
              <input type="file" id="admin-prof-avatar-file" class="admin-file-input" accept="image/png,image/jpeg,image/webp,image/gif" onchange="previewAdminAvatar(event)">
            </div>
            <div id="admin-prof-avatar-preview" style="margin-bottom:12px">
              <img src="" alt="" style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:3px solid var(--border,#e5e7eb);display:none">
            </div>
            <div style="display:flex;gap:8px;margin:12px 0 24px">
              <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
          </form>
        </div>

        <hr style="border:none;border-top:1px solid var(--border,#e5e7eb);margin:12px 0">

        <!-- Change Password -->
        <div class="form-section">
          <h3>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="var(--accent)" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            Change Password
          </h3>
          <div class="settings-grid">
            <div class="field">
              <label>New Password</label>
              <input type="password" id="settings-new-pass" class="admin-input" placeholder="At least 4 characters">
            </div>
            <div class="field">
              <label>Confirm Password</label>
              <input type="password" id="settings-confirm-pass" class="admin-input" placeholder="Re-enter new password">
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:12px">
            <button class="btn btn-primary" onclick="changePassword()">Update Password</button>
            <span id="settings-msg"></span>
          </div>
        </div>

      </div>
    </div>
  </div>

  <!-- Analytics Tab -->
  <div class="tab-panel" id="tab-analytics">
    <!-- Summary Cards -->
    <div class="analytics-cards" id="analytics-cards">
      <div class="analytics-card"><div class="a-card-num" id="a-today">—</div><div class="a-card-label">Today</div><div class="a-card-sub" id="a-today-unique"></div></div>
      <div class="analytics-card"><div class="a-card-num" id="a-yesterday">—</div><div class="a-card-label">Yesterday</div><div class="a-card-sub" id="a-yesterday-unique"></div></div>
      <div class="analytics-card"><div class="a-card-num" id="a-7days">—</div><div class="a-card-label">Last 7 Days</div><div class="a-card-sub" id="a-7days-unique"></div></div>
      <div class="analytics-card"><div class="a-card-num" id="a-30days">—</div><div class="a-card-label">Last 30 Days</div><div class="a-card-sub" id="a-30days-unique"></div></div>
      <div class="analytics-card"><div class="a-card-num" id="a-this-month">—</div><div class="a-card-label">This Month</div><div class="a-card-sub" id="a-this-month-unique"></div></div>
      <div class="analytics-card"><div class="a-card-num" id="a-prev-month">—</div><div class="a-card-label">Previous Month</div><div class="a-card-sub" id="a-prev-month-unique"></div></div>
      <div class="analytics-card accent"><div class="a-card-num" id="a-growth">—</div><div class="a-card-label">Growth (7d vs prev)</div><div class="a-card-sub" id="a-growth-label"></div></div>
    </div>

    <!-- Charts Row -->
    <div class="analytics-grid">
      <div class="table-wrap">
        <div class="table-header"><h3>Daily Traffic (Last 30 Days)</h3></div>
        <div id="a-trend-chart" class="a-chart-container"><canvas id="a-trend-canvas"></canvas></div>
      </div>
      <div class="table-wrap">
        <div class="table-header"><h3>Traffic Sources</h3></div>
        <div id="a-sources-chart" class="a-chart-container"><canvas id="a-sources-canvas"></canvas></div>
      </div>
    </div>

    <!-- Top Viewed Pages -->
    <div class="table-wrap">
      <div class="table-header">
        <h3>Top Viewed Pages (Last 30 Days)</h3>
        <div class="table-actions">
          <button class="btn btn-sm btn-danger" onclick="resetAnalyticsData()">Reset Data</button>
          <button class="btn btn-sm btn-primary" onclick="exportAnalyticsCSV()">Download CSV</button>
        </div>
      </div>
      <div class="table-scroll">
        <table><thead><tr>
          <th>Page</th><th>Views</th><th>Unique</th>
        </tr></thead><tbody id="a-top-pages-body"></tbody></table>
      </div>
      <div id="a-top-pages-empty" class="empty-state">No data yet</div>
    </div>

    <!-- Monthly Reports -->
    <div class="table-wrap">
      <div class="table-header">
        <h3>Monthly Reports</h3>
        <div class="table-actions">
        </div>
      </div>
      <div id="a-monthly-reports">
        <select id="a-month-select" onchange="loadMonthlyReport()"></select>
        <button class="btn btn-sm" onclick="loadMonthlyReport()">View</button>
        <button class="btn btn-sm" onclick="exportMonthlyCSV()">Export CSV</button>
        <div id="a-monthly-results"></div>
      </div>
    </div>

    <!-- Excluded IPs Management -->
    <div class="table-wrap">
      <div class="table-header">
        <h3>Excluded IPs</h3>
        <div class="table-actions">
          <button class="btn btn-sm btn-primary" onclick="showAddExcludedIP()">+ Add IP</button>
        </div>
      </div>
      <div class="table-scroll">
        <table><thead><tr>
          <th>IP Address</th><th>Label</th><th>Added</th><th>Actions</th>
        </tr></thead><tbody id="a-excluded-ips-body"></tbody></table>
      </div>
      <div id="a-excluded-ips-empty" class="empty-state">No excluded IPs</div>
    </div>

    <!-- Recent Visitors -->
    <div class="table-wrap">
      <div class="table-header">
        <h3>Recent Visitors</h3>
        <div class="table-actions">
        </div>
      </div>
      <div class="table-scroll">
        <table><thead><tr>
          <th>Time</th>
          <th>Page</th>
          <th>IP</th>
          <th>Location</th>
          <th>Device</th>
          <th>Browser / OS</th>
          <th>Source</th>
        </tr></thead><tbody id="a-recent-visitors-body"></tbody></table>
      </div>
      <div id="a-recent-visitors-empty" class="empty-state">No visitor data yet</div>
    </div>
  </div>

  <!-- CMS Pages Tab -->
  <div class="tab-panel" id="tab-pages">
    <div class="table-wrap">
      <div class="table-header">
        <h3>CMS Pages</h3>
        <div class="table-actions">
        </div>
      </div>
      <div class="table-scroll">
        <table><thead><tr>
          <th>Slug</th>
          <th>Title</th>
          <th>Last Updated</th>
          <th>Actions</th>
        </tr></thead><tbody id="cms-pages-body"></tbody></table>
      </div>
      <div id="cms-pages-empty" class="empty-state">No pages found</div>
    </div>
  </div>

  <!-- SEO & Branding Tab -->
  <div class="tab-panel" id="tab-seo">
    <div class="seo-settings-wrap">
      <div class="seo-header">
        <h3>SEO & Branding Settings</h3>
        <p class="seo-header-desc">Manage all website metadata, social sharing tags, logos, favicons, and structured data.</p>
      </div>
      <div id="seo-settings-form"></div>
    </div>
  </div>

</div>

<!-- Modal -->
<div class="modal-overlay" id="modal-overlay">
  <div class="modal" id="modal-content"></div>
</div>
<script src="js/notification-center.js"></script>
<script src="js/admin-core.js"></script>

<script src="js/admin-analytics.js"></script>
<script src="js/admin-businesses.js"></script>
<script src="js/admin-reviews.js"></script>
<script src="js/admin-compliance.js"></script>
<script src="js/admin-users.js"></script>
<script src="js/admin-admins.js"></script>
<script src="js/admin-categories.js"></script>
<script src="js/admin-settings.js"></script>
<script src="js/admin-ads.js"></script>
<script src="js/admin-jobs.js?v=3"></script>
<script src="js/admin-events.js"></script>
<script src="js/admin-applications.js"></script>
<script src="js/admin-stories.js"></script>
<script src="js/admin-reports.js"></script>
<script src="js/admin-cms.js"></script>
<script src="js/admin-seo.js"></script>
  <script src="js/admin-init.js"></script>
<!-- Admin modules loaded -->

</body>
</html>
