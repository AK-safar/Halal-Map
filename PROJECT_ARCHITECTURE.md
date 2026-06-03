# HALAL MAP — Project Architecture

> **Last updated:** May 2026  
> **Target area:** Hannover, Germany  
> **Stack:** PHP 8 + SQLite + MapLibre GL JS + Vanilla JS

---

## 1. Directory Layout

```
Halal-map/
├── *.php                  # 15 PHP pages (SPA entry points)
├── api/                   # 41 PHP backends + 1 JS fingerprint lib
├── js/                    # 42 JS files
├── css/                   # 15 CSS files
├── data/                  # 20 JSON files + 1 SQLite DB
├── media/                 # Images, logos, favicons
├── *.md                   # 4 documentation files (analytics + this)
└── *.sh                   # 1 diagnostic shell script
```

---

## 2. Pages (PHP)

| Page | Role | JS files loaded | CSS loaded |
|------|------|----------------|------------|
| `map.php` | **Main app** — interactive halal map with markers, routing, stories, events, jobs, prayer times | `main.js`, `hamburger-menu.js`, `map-page.js`, `map-shared.js`, `map-init.js`, `map-businesses.js`, `map-navigation.js`, `map-prayer-quran.js`, `map-ads.js`, `map-stories.js`, `map-jobs.js`, `map-events.js`, `api/fingerprint.js`, `visitor-tracker-minimal.js` (conditional), `cookie-banner.js` (defer) | `map.css`, `cookie-banner.css`, `output.css` |
| `admin.php` | **Admin dashboard** — 14-tab SPA (businesses, users, analytics, compliance, etc.) | `main.js`, `admin-core.js`, `admin-analytics.js`, `admin-businesses.js`, `admin-reviews.js`, `admin-compliance.js`, `admin-users.js`, `admin-categories.js`, `admin-settings.js`, `admin-ads.js`, `admin-jobs.js`, `admin-events.js`, `admin-applications.js`, `admin-stories.js`, `admin-page.js`, `cookie-banner.js` (defer) | `admin.css`, `cookie-banner.css` |
| `user.php` | **User dashboard** — manage own businesses, ads, jobs, stories | `main.js`, `user-auth.js`, `user-dashboard.js`, `user-businesses.js`, `user-ads.js`, `user-jobs.js`, `user-profile.js`, `user-applications.js`, `user-stories.js`, `user-compliance.js`, `user-page.js`, `visitor-tracker-minimal.js` (conditional), `cookie-banner.js` (defer) | `user.css`, `user-dashboard.css`, `dashboard.css`, `cookie-banner.css` |
| `access.php` | **Unified user page** — auth (login, register, forgot, verify) + full user dashboard (businesses, ads, jobs, stories, compliance, etc.) | `access.js`, `visitor-tracker-minimal.js` | `access.css` |
| `dashboard.php` | **User dashboard** — manage own businesses, ads, jobs, stories | `main.js`, `user-dashboard.js`, `user-businesses.js`, `user-ads.js`, `user-jobs.js`, `user-profile.js`, `user-applications.js`, `user-stories.js`, `user-compliance.js`, `user-page.js`, `visitor-tracker-minimal.js` (conditional), `cookie-banner.js` (defer) | `main.css`, `forms.css`, `dashboard.css`, `user-dashboard.css`, `user.css`, `cookie-banner.css` |
| `submit.php` | Business/event submission form | `submit.js`, `visitor-tracker-minimal.js` | `submit.css` |
| `register.php` | Registration form | `register.js`, `visitor-tracker-minimal.js` | `register.css` |
| `verify.php` | Email verification | `verify.js` | `user-dashboard.css`, `verify.css` |
| `about.php` | About page (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `contact.php` | Contact form | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `faq.php` | FAQ page (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `pricing.php` | Pricing page (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `cookie-policy.php` | Cookie policy (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `impressum.php` | German legal imprint (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `privacy-policy.php` | Privacy policy (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |
| `terms-and-conditions.php` | Terms & conditions (static) | `public.js`, `cookie-banner.js` (defer) | `main.css`, `cookie-banner.css`, `public.css` |

### Page loading convention

Each app group (map, admin, user) follows this pattern:

1. **Shared libs** loaded first: `main.js` (theme, nav, utils)
2. **Module files** loaded middle: `map-*.js`, `admin-*.js`, `user-*.js`
3. **Entry point** loaded **last**: `map-page.js`, `admin-page.js`, `user-page.js`

---

## 3. API Layer (`api/`)

### 3.1 Endpoint inventory

All PHP files follow the same pattern: read `$_GET['action']` (or `$_SERVER['REQUEST_METHOD']`) to dispatch, return `Content-Type: application/json`.

#### Auth & Users

| File | Methods | Auth | Purpose |
|------|---------|------|---------|
| `auth.php` | GET, POST, PUT | Session | Login, logout, check session, forgot/reset password |
| `register.php` | POST | Public | User registration |
| `verify.php` | GET | Public | Email verification |
| `users.php` | GET, POST, PUT, DELETE | Admin | CRUD user accounts |
| `admin-check.php` | GET | Admin | Session validity check |
| `admin-users.php` | GET, PUT, DELETE | Admin | Admin-level user operations |
| `admin-approve.php` | POST | Admin | Approve/reject pending submissions |
| `seed-demo-users.php` | POST | Admin | Seed demo user accounts |

#### Core Data

| File | Methods | Auth | Storage |
|------|---------|------|---------|
| `businesses.php` | GET, POST, PUT, DELETE | Varies | `data/businesses.json` |
| `categories.php` | GET | Public | `data/categories.json` |
| `events.php` | GET, POST, PUT, DELETE | Varies | `data/events.json` |
| `jobs.php` | GET, POST, PUT, DELETE | Varies | `data/jobs.json` |
| `mosques.php` | GET, POST, PUT, DELETE | Varies | `data/mosques.json` |
| `ads.php` | GET, POST, PUT, DELETE | Varies | `data/ads.json` |
| `user-businesses.php` | GET, POST, PUT, DELETE | Varies | `data/user-businesses.json` |

#### Compliance (H+ System)

| File | Methods | Auth | Storage |
|------|---------|------|---------|
| `compliance.php` | GET, POST | Varies | SQLite `compliance_answers` |
| `compliance-questions.php` | GET, POST, PUT, DELETE | Admin | `data/compliance-questions.json` |
| `user-compliance.php` | GET, POST, PUT | User | `data/user-compliance-answers.json` |

#### Stories

| File | Methods | Auth | Storage | Status |
|------|---------|------|---------|--------|
| `stories.php` | GET, POST, PUT, DELETE | Varies | SQLite `stories` table | **Active** (new) |
| `business-stories.php` | GET, POST, PUT, DELETE | Varies | `data/business-stories.json` | **Legacy** (0 records, ready for removal) |
| `story-reports.php` | GET, POST, PUT | Public + Admin | `data/story-reports.json` | Active |

#### Feedback & Reviews

| File | Methods | Auth | Storage |
|------|---------|------|---------|
| `business-feedback.php` | GET, POST | Public | `data/business-feedback.json` |
| `reviews.php` | GET, POST | Public | `data/reviews.json` (legacy) |
| `mosque-feedback.php` | GET, POST | Public | `data/mosque-feedback.json` |

#### Analytics

| File | Methods | Auth | Storage |
|------|---------|------|---------|
| `analytics.php` | POST | Public | SQLite `analytics_events` |
| `analytics-report.php` | GET | Viewer+ | SQLite `analytics_monthly_reports` |
| `excluded-ips.php` | GET, POST, PUT, DELETE | Admin | SQLite `excluded_ips` |
| `page-stats.php` | GET | Viewer+ | SQLite (aggregated query) |
| `track-ad.php` | POST | Public | `data/ad-events.json` |

#### File Upload

| File | Methods | Auth | Purpose |
|------|---------|------|---------|
| `upload.php` | POST | Varies | Generic upload handler |
| `upload-logo.php` | POST | Varies | Business logo upload |
| `upload-photo.php` | POST | Varies | Business photo upload |
| `upload-business-photo.php` | POST | Varies | Business photo (alt route) |
| `upload-thumbnail.php` | POST | Varies | Thumbnail upload |
| `upload-license.php` | POST | Varies | License document upload |
| `upload-cv.php` | POST | Varies | CV/resume upload |
| `delete-photo.php` | DELETE | Varies | Delete business photo |
| `delete-thumbnail.php` | DELETE | Varies | Delete thumbnail |

#### Submissions & Notifications

| File | Methods | Auth | Purpose |
|------|---------|------|---------|
| `submissions.php` | GET, POST, PUT | Varies | Business/event submissions |
| `ad-requests.php` | GET, POST, PUT | Varies | Ad placement requests |
| `applications.php` | GET, POST, PUT | Varies | Job applications |
| `notifications.php` | GET, POST, PUT | User | In-app notifications |

#### Utilities

| File | Methods | Auth | Purpose |
|------|---------|------|---------|
| `config.php` | — | — | Constants (DB path, salt, TTL, allowlist) |
| `db.php` | — | — | SQLite schema init, `getDB()`, `requireAuth()`, IP helpers |
| `proxy.php` | GET | Public | CORS proxy for external APIs |
| `weather.php` | GET | Public | Weather data proxy |
| `search-suggestions.php` | GET | Public | Autocomplete |
| `reorder.php` | POST | Admin | Reorder businesses |
| `maintenance.php` | POST | Admin | Cleanup tasks |
| `cookie-consent.php` | POST | Public | GDPR consent recording |
| `mosque-promotions.php` | GET, POST, PUT | Varies | Mosque promotional content |
| `fingerprint.js` | — | — | Browser fingerprinting (served as JS from api/) |

### 3.2 Auth flow

```
Access page → login form → POST api/auth.php?action=login
  → PHP session created (admin) OR X-Session-Token issued (API)
  → requireAuth($minRole) in api/db.php checks permissions

Roles: admin > viewer > public
- admin: $_SESSION['admin_logged_in'] + admin.json credentials
- viewer: valid session token in DB
- public: no auth required
```

### 3.3 API convention

All endpoints:
- Read `$_GET['action']` for operation dispatch
- Return `Content-Type: application/json`
- Error responses: `http_response_code(4xx/5xx)` + `{ "error": "..." }`
- Auth: `requireAuth($minRole)` from `api/db.php`

---

## 4. Frontend JS Architecture

### 4.1 Module map

```
                  ┌──────────────────────┐
                  │      main.js          │  Theme toggle, nav, shared utils
                  └──────┬───────────────┘
                         │
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
   ┌──────────┐  ┌──────────┐  ┌──────────┐
   │ map-*.js │  │admin-*.js│  │user-*.js │
   │ (10)     │  │ (14)     │  │ (10)     │
   └────┬─────┘  └────┬─────┘  └────┬─────┘
        ▼              ▼              ▼
   map-page.js    admin-page.js   user-page.js
   (orchestrator) (orchestrator)  (orchestrator)
```

### 4.2 Map modules (`map-*.js`)

| File | Size | Responsibility |
|------|------|----------------|
| `map-page.js` | 3 KB | Entry point: wires DOM events, initialises modules |
| `map-shared.js` | 3 KB | Helpers: `escHtml()`, `displayAddress()`, `slugify()`, `__()` |
| `map-init.js` | 18 KB | MapLibre GL init, config (styles, center, zoom), tile layers |
| `map-businesses.js` | 49 KB | Business markers, popups, sidebar, story rings, weather widget |
| `map-navigation.js` | 21 KB | Geocoding, route calculation (OSRM), directions UI, journey mode |
| `map-prayer-quran.js` | 18 KB | Prayer times widget, Quran audio player |
| `map-ads.js` | 3 KB | Ad display on map, sponsored cards |
| `map-stories.js` | 38 KB | Instagram-style story viewer, navigation, report system |
| `map-jobs.js` | 10 KB | Jobs drawer, filtering, detail view |
| `map-events.js` | 17 KB | Events drawer, filtering, event cards |

### 4.3 Admin modules (`admin-*.js`)

| File | Responsibility |
|------|----------------|
| `admin-page.js` | Entry point: auth check, tab routing |
| `admin-core.js` | Core dashboard: tab switching, stats, auth, data loading |
| `admin-businesses.js` | Business CRUD: add/edit/delete businesses, photo management |
| `admin-analytics.js` | Analytics reports: charts, date ranges, export |
| `admin-reviews.js` | Review moderation: approve/reject/delete reviews |
| `admin-compliance.js` | Compliance management: questions, scoring |
| `admin-users.js` | User management: list, edit, delete, role assignment |
| `admin-categories.js` | Category editor: add/edit/delete categories & subcategories |
| `admin-settings.js` | Site settings: config, maintenance tasks |
| `admin-ads.js` | Ad management: create/edit/approve ads |
| `admin-jobs.js` | Job moderation: approve/reject/edit job listings |
| `admin-events.js` | Event management: CRUD events |
| `admin-applications.js` | Application review: review job applications |
| `admin-stories.js` | Story moderation: unified CRUD (business/event/demo) |

### 4.4 User modules (`user-*.js`)

| File | Responsibility |
|------|----------------|
| `user-page.js` | Entry point: tab routing, auth check |
| `user-auth.js` | Login/register/logout UI |
| `user-dashboard.js` | Dashboard overview: stats, recent activity |
| `user-businesses.js` | Manage own businesses: CRUD, photos |
| `user-ads.js` | Ad requests: create/manage ad placements |
| `user-jobs.js` | Job postings: create/manage job listings |
| `user-profile.js` | Profile editing: name, email, password |
| `user-applications.js` | View applications to user's jobs |
| `user-stories.js` | Story management: create stories for own businesses |
| `user-compliance.js` | Halal compliance self-assessment form |

### 4.5 Standalone page JS

| File | Page | Purpose |
|------|------|---------|
| `access.js` | `access.php` | Auth UI + session management (login, register, forgot password, email verification) |
| `verify.js` | `verify.php` | Email verification handling (`?token=` param) |
| `register.js` | `register.php` | Registration form validation + submit |
| `submit.js` | `submit.php` | Business/event submission form |
| `public.js` | `about.php`, `contact.php`, `faq.php`, `pricing.php`, `cookie-policy.php`, `impressum.php`, `privacy-policy.php`, `terms-and-conditions.php` | Theme initialization, FAQ accordion, contact form validation |

### 4.6 Shared JS

| File | Loaded on | Purpose |
|------|-----------|---------|
| `main.js` | All pages | Theme toggle, hamburger nav, scroll helpers |
| `cookie-banner.js` | All pages (defer) | GDPR cookie consent banner + settings modal |
| `visitor-tracker-minimal.js` | map.php, user.php (conditional) | Self-hosted analytics tracker |
| `hamburger-menu.js` | map.php | Mobile hamburger menu |
| `admin-init.js` | admin.php | Admin initialization (lucide icons) |

---

## 5. CSS Architecture

| File | Loaded on | Purpose |
|------|-----------|---------|
| `map.css` | `map.php` | Full map UI: markers, sidebar, drawers, overlays, popups |
| `admin.css` | `admin.php` | Admin dashboard: tables, forms, cards, modals |
| `user.css` | `user.php`, `dashboard.php` | User dashboard layout |
| `user-dashboard.css` | `user.php`, `dashboard.php`, `verify.php` | Dashboard stats cards |
| `dashboard.css` | `user.php`, `dashboard.php` | Dashboard grid/widget styles |
| `access.css` | `access.php` | Auth view styling (visitor card, forms, verify states) |
| `submit.css` | `submit.php` | Submission form |
| `register.css` | `register.php` | Registration form |
| `verify.css` | `verify.php` | Email verification page |
| `main.css` | All pages | Base reset, typography, CSS variables, utilities |
| `output.css` | `map.php` | Compiled utility classes (Tailwind-like) |
| `cookie-banner.css` | All pages | Cookie consent banner + floating settings button |
| `public.css` | `about.php`, `contact.php`, `faq.php`, `pricing.php`, `cookie-policy.php`, `impressum.php`, `privacy-policy.php`, `terms-and-conditions.php` | Public page styles |
| `forms.css` | `dashboard.php` | Generic form styles |
| `donation-modal.css` | **Dead** — not imported | Donation modal (unused) |
| `tooltips.css` | **Dead** — not imported | Tooltip styles (unused) |

---

## 6. Database Schema (SQLite)

File: `data/halal-map.db` — all tables created by `api/db.php` → `initSchema()`

| Table | Key columns | Purpose |
|-------|-------------|---------|
| `users` | id, username, password_hash, role, created_at | Auth users |
| `sessions` | id, user_id, token, ip, device_fingerprint, expires_at | API session tokens |
| `login_attempts` | id, ip, username, success, created_at | Brute-force detection |
| `blocked_ips` | id, ip, expires_at, reason | Temporarily blocked IPs |
| `duplicate_review_attempts` | id, api_identity_hash, place_id, place_type, ip | Prevent duplicate reviews |
| `excluded_ips` | id, ip, ip_hash, label, created_at | Analytics exclusion list |
| `analytics_events` | id, group_name, page_name, page_url, ip_address, country, city, device_info, browser_name, os, device_type, screen_res, latitude, longitude, language, referrer_url, traffic_source, session_id, session_start, consent_status, timestamp | Page visit analytics |
| `analytics_monthly_reports` | id, year_month, total_views, unique_visitors, top_pages, daily_breakdown, traffic_sources, generated_at | Pre-computed reports |
| `page_view_cooldown` | id, ip_hash, session_id, page_name, viewed_at | Anti-spam (30 min cooldown) |
| `security_log` | id, event_type, ip, endpoint, details, user_info, created_at | Security audit trail |
| `cookie_consents` | id, user_id, preferences, status, policy_version, consented_at, ip_address, page_url | GDPR consent records |
| `compliance_answers` | (managed by `compliance.php`) | H+ compliance scores |
| `stories` | id, business_id, event_id, type, story_type, title, description, media_urls, thumbnail_url, created_by_user_id, is_active, is_system, auto_hidden, expires_at, created_at, updated_at | Unified stories (business/event/demo) |

**Indexes:** 8 (analytics_events by group/page/timestamp/session/IP, page_view_cooldown lookup, excluded_ips unique ip_hash, duplicate_review_attempts unique identity+place)

**Migration pattern:** `ALTER TABLE ... ADD COLUMN` wrapped in try/catch for idempotent upgrades.

---

## 7. Data Storage Strategy

### Hybrid: JSON files + SQLite

| Storage | What lives there | Why |
|---------|-----------------|-----|
| `data/*.json` | Businesses, mosques, events, jobs, ads, categories, feedback, applications | Easy to inspect/edit manually, small datasets (<100 records each) |
| `data/halal-map.db` | Users, sessions, analytics, compliance scores, stories | Needs querying, relationships, indexing, security |
| `media/businesses/` | Uploaded images (logos, photos, thumbnails) | Binary files served directly |

### JSON file inventory

| File | Records | Written by | Status |
|------|---------|------------|--------|
| `businesses.json` | 20 | `businesses.php` | Active |
| `mosques.json` | 13 | `mosques.php` | Active |
| `users.json` | 22 | `users.php` | Active |
| `admin.json` | 1 admin | Manual | Active |
| `ads.json` | 9 | `ads.php` | Active |
| `jobs.json` | 7 | `jobs.php` | Active |
| `events.json` | 3 | `events.php` | Active |
| `categories.json` | 15 | Manual | Active |
| `business-feedback.json` | 12 | `business-feedback.php` | Active |
| `compliance-questions.json` | 8 | `compliance-questions.php` | Active |
| `compliance-answers.json` | 168 | `compliance.php` | Active |
| `ad-events.json` | 1,888 | `track-ad.php` | Active |
| `applications.json` | 1 | `applications.php` | Active |
| `user-businesses.json` | 1 | `user-businesses.php` | Active |
| `visitors.json` | 7 | `analytics.php` | Active (backup) |
| `reviews.json` | 0 | `reviews.php` | Dead (empty) |
| `mosque-feedback.json` | 0 | `mosque-feedback.php` | Dead (empty) |
| `business-stories.json` | 0 | `business-stories.php` | Dead (empty) |
| `user-compliance-answers.json` | 0 | `user-compliance.php` | Dead (empty) |
| `pending.json` | 0 | `submissions.php` | Dead (empty) |

---

## 8. External Dependencies

### CDN (required at runtime)

| Resource | Used by | Why |
|----------|---------|-----|
| `maplibre-gl@4` | map.html | Map rendering engine |
| `lucide` icons | map.html, admin.html | SVG icon set |
| `fonts.googleapis.com` (Poppins) | All pages | UI font |

### External APIs

| API | Endpoint | Used in | Purpose |
|-----|----------|---------|---------|
| OpenStreetMap Nominatim | `https://nominatim.openstreetmap.org/` | `map-navigation.js` | Geocoding (address → coords) |
| OSRM | `https://router.project-osrm.org/` | `map-navigation.js` | Route calculation |
| ip-api.com | `http://ip-api.com/json/` | `analytics.php` | IP geolocation |
| Aladhan | `https://api.aladhan.com/v1/timingsByCity` | `map-prayer-quran.js` | Prayer times |
| Quran.com | `https://api.quran.com/api/v4/` | `map-prayer-quran.js` | Quran audio verses |

---

## 9. Cleanup Checklist

### Dead files to delete

```
js/map.js          (207 KB — replaced by modular map-*.js files)
js/user.js         (85 KB — replaced by modular user-*.js files)
css/donation-modal.css  (not imported by any page)
css/tooltips.css   (not imported by any page)
deepseek_html_20260516_11b425.html  (AI artifact)
```

### Old story system (migration complete)

```
api/business-stories.php   (0 records — stories now in SQLite via api/stories.php)
data/business-stories.json (empty array)
media/business-stories/    (empty directory)
```

### Empty data files

```
data/reviews.json
data/mosque-feedback.json
data/user-compliance-answers.json
data/pending.json
```

### Empty directories

```
media/business-stories/hannover_biz_13/
media/cvs/
```

---

## 10. File Naming Conventions

| Layer | Pattern | Example |
|-------|---------|---------|
| PHP pages | `descriptive-name.php` | `access.php`, `cookie-policy.php` |
| API endpoints | `entity-name.php` | `businesses.php`, `analytics-report.php` |
| Map modules | `map-{module}.js` | `map-businesses.js`, `map-stories.js` |
| Admin modules | `admin-{module}.js` | `admin-users.js`, `admin-analytics.js` |
| User modules | `user-{module}.js` | `user-businesses.js`, `user-jobs.js` |
| Page CSS | `page-name.css` | `access.css`, `admin.css` |
| Data files | `entity-name.json` | `businesses.json`, `compliance-questions.json` |
| Media | `{type}_{id}.{ext}` | `logo_12.png`, `photo_3.jpg` |

---

## 11. Scaling Guidelines

1. **JSON → SQLite migration path:** When a JSON file grows beyond ~100 records or needs querying, move it to a SQLite table (see `stories.php` as reference — new system uses DB, old used JSON)

2. **New page:** Create `page-name.php`, `js/page-name.js`, `css/page-name.css`. Load JS last. Follow existing module convention. No inline CSS or JS in PHP files.

3. **New API endpoint:** Create `api/entity.php` with method+action dispatch pattern. Add `requireAuth()` for protected routes.

4. **New admin panel tab:** Create `js/admin-{tab}.js` with a render function, add tab switch to `admin-core.js`, add button to `admin.php` nav.

5. **Dependency rule:** Never add npm/webpack/bundler — the project intentionally uses CDN-loaded vanilla JS (easy deployment, no build step).

6. **Auth check:** Always use `requireAuth('admin')` for admin-only endpoints, `requireAuth('viewer')` for any authenticated user, no call for public.

7. **SQLite concurrency:** SQLite handles this project's scale fine (<100 concurrent writes). If scaling beyond that, migrate to MySQL/PostgreSQL — only `api/db.php` and `getDB()` need changes.
