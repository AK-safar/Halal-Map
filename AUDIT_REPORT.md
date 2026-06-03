# HalalMap — Full Production Audit Report

> Completed: 2026-05-25
> Scope: All 20 modules — frontend, backend, database, API, permissions, data flow

---

## 1. WORKING SYSTEMS (Passed)

| Module | Status | Notes |
|--------|--------|-------|
| **User Registration** | ✅ | Email verification, login, session management all functional |
| **Email Verification** | ✅ | Token-based with 24h expiry |
| **Business CRUD (Admin)** | ✅ | Create, read, update, delete with geocoding |
| **Categories API** | ✅ | 15 categories with subcategories, publicly readable |
| **Reviews — Submit** | ✅ | Duplicate protection works (one review per user per business) |
| **Reviews — Moderate** | ✅ | Admin approve/reject/delete |
| **Job Applications — Submit** | ✅ | Public submission with CV path |
| **Job Applications — Admin View** | ✅ | Admin sees all, business owners see filtered |
| **Notifications** | ✅ | CRUD with user scoping |
| **Geocoding (Nominatim)** | ✅ | Address → lat/lng for admin-created businesses |
| **Admin Phone Auth** | ✅ | Session-based with CSRF token |
| **Pending Submissions** | ✅ | Public submit → admin approve/reject |
| **Compliance Scores** | ✅ | Calculation, all-scores endpoint for map badges |

---

## 2. BROKEN SYSTEMS (Failed)

### CRITICAL: Ads Have No Business FK (`api/ads.php`)
- Ads store `businessName` as plain TEXT — no `business_id` foreign key
- Ads are standalone, not connected to any business in the database
- When businesses are deleted, orphaned ads remain
- **Fix needed**: Add `business_id` field, require it on creation, enforce FK at API level

### CRITICAL: Stories Are Admin-Only (`api/stories.php:128`)
- `requireAuth('admin')` blocks business users from creating stories
- Business users who own businesses CANNOT post stories about their businesses
- **Fix needed**: Allow business users whose business_id matches to POST

### CRITICAL: Business-User Story Duplication
- `api/stories.php` — New SQLite-based system (admin only)
- `api/business-stories.php` — Legacy JSON-based system (user accessible)
- Two separate systems with different storage (SQLite vs JSON), different APIs, different features
- **Fix needed**: Merge into one, deprecate `business-stories.php`

### HIGH: Duplicate Businesses in GET Response
- `api/businesses.php` merges approved `user-businesses.json` into main list WITHOUT deduplicating by ID
- When a user business is approved, it's copied to `businesses.json`, then re-merged via the user-businesses loop
- Result: approved user businesses appear TWICE in map/API responses
- **Fix applied**: Added deduplication by `$seenIds` array

### HIGH: Nominatim Geocoding Wrong Key (`api/user-businesses.php:45`, `api/mosques.php`)
- Uses `$data[0]['lng']` — Nominatim returns `lon`, not `lng`
- Results in PHP warning + `longitude: 0` for all user-submitted businesses
- `api/businesses.php` uses correct `lon` key
- **Bug found in both** `user-businesses.php` and `mosques.php`
- **Fix applied**: Changed `lng` → `lon`

### HIGH: No user_businesses SQLite Record on Approval
- `api/admin-approve.php` copies data to `businesses.json` and sends notification
- Does NOT insert a row into the `user_businesses` SQLite table
- `canManageBusiness()` helper always returns false even for approved businesses
- **Fix applied**: Added INSERT into user_businesses on approval

### MEDIUM: Dashboard Permission Gaps
- `dashboard.php` (business user dashboard) only checks `$_SESSION['user_logged_in']`
- No check that the user's role is actually `business_user`
- A normal_user who somehow gets a session can access business-only features
- **Fix**: Add role check: `if ($_SESSION['user_role'] !== 'business_user') { ... redirect }`

---

## 3. MISSING BACKEND LOGIC

### No Pagination on Any List Endpoint
- `api/businesses.php`, `api/jobs.php`, `api/events.php`, `api/reviews.php` — ALL return full arrays
- With 1000+ businesses, this will cause memory/timeout issues

### No Soft Delete
- All DELETE operations are hard deletes
- No trash/recycle bin, no restore capability

### No Search/Filter API Endpoints
- Frontend does client-side filtering of the full business list
- No server-side search, no full-text search, no category filtering at API level
- Map relies entirely on loading ALL businesses into the browser

### No Input Length Validation
- All text fields accept unlimited input
- No `maxlength` enforcement server-side
- Risk: database/file corruption with extremely large strings

### No CSRF Token Validation
- CSRF tokens are generated but NEVER validated on POST/PUT/DELETE
- `requireCsrf()` is defined but never called in any endpoint
- Any site can forge requests against the API

### No Rate Limiting
- Public endpoints (`submissions`, `applications`, `reviews`) have no rate limiting
- No per-IP, per-user, or per-endpoint rate limits
- Risk: spam, brute force, abuse

---

## 4. MISSING DATABASE RELATIONS

| Relationship | Status | Issue |
|-------------|--------|-------|
| ads → businesses | ❌ | No FK. Ads have `businessName` (text) only |
| stories → businesses | ✅/❌ | SQLite stories have `business_id TEXT` but no FK constraint |
| jobs → businesses | ✅ | `businessId` field exists but no SQL FK |
| reviews → businesses | ✅ | `business_id` links correctly |
| events → businesses | ❌ | No `business_id` field at all |
| events → users | ❌ | No `created_by_user_id` |
| users → businesses | ⚠️ | JSON-based (`user-businesses.json`) + SQLite `user_businesses` was missing, now created |

---

## 5. UI INCONSISTENCIES

### Admin Dashboard — Stats Use Wrong Endpoint
- `admin-core.js:11` — Uses `business-stories.php` for story count
- But `business-stories.php` is the legacy system. New stories are in SQLite
- Story counts will always show 0 if stories are created via the new system

### Admin Ads — No Business Selector
- The ad modal in `admin-ads.js` has no dropdown to select a business
- Business is entered as free-text `businessName`
- No connection to the actual businesses in the database

### Jobs Drawer — No Business Filter
- `map-jobs.js:10` loads from `data/jobs.json` directly (not via API)
- Bypasses `api/jobs.php` entirely
- Means: jobs with `status: 'pending'` are visible publicly
- Also means pending/status-filtered jobs won't be properly served

### Event Drawer — No Business Association
- Events in `map-events.js` are loaded independently
- No way to show "events by this business" on a business profile page

---

## 6. PERMISSION ISSUES

### `requireAuth()` Function is Never Used
- Despite being defined in `db.php`, almost every API file uses the legacy `isAdmin()`/`isUser()` session checks
- The `requireAuth('admin')` with role hierarchy is only used in `api/stories.php`
- Result: The new `roles` table + `role_id` FK system has ZERO effect on API access control
- **All API endpoints still use old `$_SESSION['admin_logged_in']` / `$_SESSION['user_logged_in']` checks**

### Events API — No Business User Access
- `api/events.php:48` — `isAdmin()` check blocks business users from creating events
- Business users should be able to create events tied to their businesses

### Jobs API — No Auth Check for Creation
- `api/jobs.php:42` — ANY request can create a job, including unauthenticated
- `isAdmin()` used only for the `status` field default
- No `requireUser()` or `requireAuth()` call

### Applications — Public Can Submit Unauthenticated
- `api/applications.php:66` — No auth check on POST
- Anyone (even not logged in) can submit job applications
- `applicantUserId` is extracted from session if available, but not required

### Notifications API — Weak User Isolation
- `api/notifications.php:48` — Filters by `$_SESSION['user_id']`
- But `$_SESSION['user_id']` is a simple string from JSON file, could be manipulated
- No token validation on session-based endpoints

---

## 7. SYNC ISSUES BETWEEN DASHBOARDS

| Flow | Status | Issue |
|------|--------|-------|
| Business user creates job → Admin sees it | ✅ | Jobs API returns all to admin, user gets own |
| Business user creates story → Admin sees it | ❌ | Business users can't create stories (admin-only) |
| Business user submits compliance → Admin sees score | ✅ | Works via compliance.php |
| Business user requests ad → Admin sees request | ✅ | Via ad-requests.php |
| Admin approves business → User is notified | ✅ | Notification created |
| Admin approves business → `user_businesses` created | ❌ | **Was missing, now fixed** |
| Normal user reviews → Business user sees it | ✅ | Reviews moderation + read/unread tracking works |

---

## 8. RECOMMENDED FIXES (Priority Order)

### P0 — Critical (Fix Now)
1. **Add `business_id` to ads API** — Require ads to link to a real business
2. **Allow business users to create stories** — Change `requireAuth('admin')` to check business ownership
3. **Merge or deprecate `business-stories.php`** — Move legacy story system into the SQLite-based system

### P1 — High (Fix This Week)
4. **Migrate ALL API auth from `isAdmin()`/`isUser()` to `requireAuth()`** — Use `role_id` + roles table for permission checks
5. **Add `created_by_user_id` and `business_id` to events** — Events should be linkable to businesses and users
6. **Add auth check on jobs/create** — Require user login to post jobs
7. **Add auth check on applications/create** — Require user login to apply
8. **Implement CSRF validation** — Call `requireCsrf()` on all state-changing endpoints

### P2 — Medium (Fix This Month)
9. **Add input length validation** — Max lengths on all text fields
10. **Add rate limiting** — Per-IP on public endpoints
11. **Fix `map-jobs.js`** — Load from API instead of raw JSON file
12. **Add pagination** — At least basic `?limit=X&offset=Y` on list endpoints
13. **Add soft delete** — `deleted_at` column on JSON/SQLite entities
14. **Validate `role` on dashboard access** — `dashboard.php` should check user role

### P3 — Low (Nice to Have)
15. **Add server-side search** — Text search by name/city/category
16. **Add image optimization** — Thumbnail generation on upload
17. **Add email notifications for reviews/compliance changes**
18. **Add activity log** — Track all admin actions beyond security events
19. **Add export functionality** — CSV/JSON export for all entity types

---

## 9. SECURITY CONCERNS

| Issue | Severity | Details |
|-------|----------|---------|
| No CSRF protection | HIGH | All POST/PUT/DELETE endpoints are vulnerable to cross-site request forgery |
| No rate limiting | MEDIUM | Public submission endpoints can be abused |
| No input sanitization | MEDIUM | All inputs accepted without length/strip_tags validation |
| Plain-text error messages | LOW | PHP warnings exposed in API responses (line 45 bug example) |
| Weak session isolation | MEDIUM | `$_SESSION` keys use string IDs from JSON files |
| Admin credentials in JSON | LOW | `admin.json` has bcrypt hash but stored in plain file |
| No role_id enforcement | HIGH | All API auth checks bypass the `roles` table entirely |

---

## 10. SCALABILITY CONCERNS

| Issue | Impact |
|-------|--------|
| JSON file storage | Not concurrent-safe (PHP file locking was just added). Will fail under load. Max ~1000 entries before performance degrades |
| No database normalization | Businesses, jobs, events, ads all in separate JSON files with no referential integrity |
| Client-side search | Map loads ALL businesses into browser memory. With 10,000+ businesses, the browser will crash |
| No pagination | Admin dashboard loads all entities at once. With 1000+ reviews/jobs/ads, pages will be slow |
| Single-server sessions | PHP sessions on filesystem don't scale across multiple servers |
| No API caching | Every request hits the filesystem. No Redis/memcached layer |
| Monolithic architecture | All features in one codebase with no service separation |
| SQLite | Not designed for concurrent write-heavy workloads. WAL mode helps but has limits |

---

## FIXES APPLIED DURING THIS AUDIT

| File | Fix |
|------|-----|
| `api/user-businesses.php:45` | Changed Nominatim response key `lng` → `lon` |
| `api/mosques.php` | Changed Nominatim response key `lng` → `lon` |
| `api/admin-approve.php` | Added INSERT into `user_businesses` SQLite table on approval |
| `api/businesses.php` | Added deduplication when merging approved user businesses |
| `api/seed-demo-users.php` | Disabled entire endpoint, returns 410 Gone |
| `data/halal-map.db` | Created `user_businesses` and `stories` tables (were declared in schema but not created) |
