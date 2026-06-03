# HalalMap — Complete Database & Architecture Prompt for AI Diagram Tools

> Paste this prompt into dbdiagram.io AI, DrawSQL AI, Lucidchart AI, Whimsical AI, Chat2DB, or any database architecture AI tool to generate a full ERD and system architecture visualization.

---

## PLATFORM OVERVIEW

HalalMap is a community-driven, location-based directory platform connecting Muslims to Halal-friendly businesses, mosques, services, and events — primarily in Germany (currently Hannover). It combines an interactive map (Maplibre GL JS), business discovery, social features (stories, reviews), a job board, event listings, an advertising platform, a Halal+ (H+) compliance certification system, and a full admin dashboard.

The platform is currently a monolithic PHP + SQLite application with JSON file storage. The goal is to migrate to a modern, scalable relational database architecture suitable for multi-region expansion and SaaS multi-tenancy.

---

## DATABASE REQUIREMENTS — COMPLETE TABLES & ENTITIES

Generate a full PostgreSQL/MySQL relational schema. Normalize to 3NF where appropriate. Include ALL fields, types, constraints, defaults, indexes, and foreign keys.

---

### 1. users
Core user accounts (registered users who sign up via email/phone). Distinct from the admin system.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| name | VARCHAR(255) | NOT NULL |
| email | VARCHAR(255) | UNIQUE NOT NULL |
| phone | VARCHAR(50) | nullable |
| password_hash | VARCHAR(255) | NOT NULL |
| company | VARCHAR(255) | nullable |
| role | ENUM('user', 'business', 'admin', 'viewer') | NOT NULL DEFAULT 'user' |
| email_verified | BOOLEAN | NOT NULL DEFAULT false |
| verify_token | VARCHAR(64) | nullable |
| verify_expires | TIMESTAMP | nullable |
| reset_token | VARCHAR(64) | nullable |
| reset_expires | TIMESTAMP | nullable |
| status | ENUM('active', 'inactive', 'suspended') | NOT NULL DEFAULT 'active' |
| avatar_url | VARCHAR(500) | nullable |
| logo_url | VARCHAR(500) | nullable |
| last_login_at | TIMESTAMP | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** email (unique), status, role, created_at

---

### 2. categories
Business categories — 15 predefined categories mapping to business types.

| Field | Type | Constraints |
|-------|------|-------------|
| id | VARCHAR(50) | PK (slug, e.g. 'food_beverage') |
| label | VARCHAR(255) | NOT NULL |
| label_de | VARCHAR(255) | nullable (German translation) |
| color | VARCHAR(7) | NOT NULL (hex color, e.g. '#10b981') |
| icon | VARCHAR(100) | nullable |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Seed data (15 categories):** food_beverage, islamic_orgs, education, media_marketing, automotive, health_wellness, retail_shopping, professional_services, home_services, technology, travel_transport, real_estate, events_entertainment, beauty_personal_care, nonprofit_community

---

### 3. subcategories
Subcategories linked to parent categories.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| category_id | VARCHAR(50) | FK → categories(id) ON DELETE CASCADE |
| name | VARCHAR(255) | NOT NULL |
| name_de | VARCHAR(255) | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (category_id, name) UNIQUE

---

### 4. businesses
Main business listings — admin-managed and user-submitted (after approval). This is the core entity of the platform.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| name | VARCHAR(255) | NOT NULL |
| shop_name | VARCHAR(255) | nullable |
| slug | VARCHAR(255) | UNIQUE NOT NULL |
| description | TEXT | nullable |
| category_id | VARCHAR(50) | FK → categories(id) |
| subcategory_id | UUID | FK → subcategories(id) nullable |
| country | VARCHAR(100) | NOT NULL DEFAULT 'Germany' |
| state | VARCHAR(100) | nullable |
| city | VARCHAR(100) | NOT NULL |
| district | VARCHAR(100) | nullable |
| street | VARCHAR(255) | nullable |
| house_number | VARCHAR(50) | nullable |
| postal_code | VARCHAR(20) | nullable |
| address | TEXT | nullable |
| latitude | DECIMAL(10,7) | nullable |
| longitude | DECIMAL(10,7) | nullable |
| geo_location | GEOGRAPHY(POINT) | nullable (PostGIS) — for spatial queries |
| website | VARCHAR(500) | nullable |
| phone | VARCHAR(50) | nullable |
| email | VARCHAR(255) | nullable |
| video_url | VARCHAR(500) | nullable |
| halal_reason | TEXT | nullable |
| is_qualified | BOOLEAN | NOT NULL DEFAULT false |
| rating_avg | DECIMAL(2,1) | NOT NULL DEFAULT 0.0 |
| rating_count | INTEGER | NOT NULL DEFAULT 0 |
| business_legal_type | ENUM('Kleingewerbe','Einzelunternehmen','Freiberufler','GbR','UG','GmbH','GmbH & Co. KG','AG','Verein_eV','Stiftung','NGO','Mosque','LLC','Ltd','Inc','other') | nullable |
| business_legal_type_custom | VARCHAR(255) | nullable |
| is_sponsored | BOOLEAN | NOT NULL DEFAULT false |
| is_featured | BOOLEAN | NOT NULL DEFAULT false |
| status | ENUM('active', 'inactive', 'pending', 'rejected', 'archived') | NOT NULL DEFAULT 'active' |
| source | ENUM('admin', 'user_submitted') | NOT NULL DEFAULT 'admin' |
| submitted_by_user_id | UUID | FK → users(id) nullable |
| reviewed_by_admin_id | UUID | FK → users(id) nullable |
| reviewed_at | TIMESTAMP | nullable |
| admin_notes | TEXT | nullable |
| trade_license_url | VARCHAR(500) | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (city, state), category_id, is_sponsored, status, (latitude, longitude), geo_location (GIST index), slug (unique), rating_avg, created_at
**Full-text search index:** name, description, shop_name
**Spatial index:** geo_location (for radius-based map queries)

---

### 5. business_photos
Gallery images for businesses (1-N relationship).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE |
| url | VARCHAR(500) | NOT NULL |
| thumbnail_url | VARCHAR(500) | nullable |
| alt_text | VARCHAR(255) | nullable |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| is_primary | BOOLEAN | NOT NULL DEFAULT false |
| file_size_bytes | INTEGER | nullable |
| mime_type | VARCHAR(50) | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** business_id, is_primary

---

### 6. business_logos
Logo variations for businesses (1-1 relationship via business_photos with is_primary flag, or separate table for clarity).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE UNIQUE |
| url | VARCHAR(500) | NOT NULL |
| thumbnail_url | VARCHAR(500) | nullable |
| file_size_bytes | INTEGER | nullable |
| mime_type | VARCHAR(50) | nullable |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 7. users_businesses
Many-to-many relationship linking users to businesses they own/manage.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE |
| role | ENUM('owner', 'manager', 'staff') | NOT NULL DEFAULT 'owner' |
| is_verified_owner | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (user_id, business_id) UNIQUE, user_id, business_id

---

### 8. reviews
User-submitted reviews for businesses (with moderation).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE |
| user_id | UUID | FK → users(id) ON DELETE SET NULL (anonymous-capable) |
| user_name | VARCHAR(100) | nullable (for display if anonymous) |
| rating | TINYINT | NOT NULL CHECK(1-5) |
| comment | TEXT | nullable |
| identity_hash | VARCHAR(64) | nullable (anti-duplicate hash) |
| status | ENUM('pending', 'approved', 'rejected', 'flagged') | NOT NULL DEFAULT 'pending' |
| is_read_by_business | BOOLEAN | NOT NULL DEFAULT false |
| is_read_by_admin | BOOLEAN | NOT NULL DEFAULT false |
| moderated_by | UUID | FK → users(id) nullable |
| moderation_notes | TEXT | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (business_id, status), user_id, created_at, (identity_hash, business_id) UNIQUE — prevents duplicate reviews

---

### 9. business_feedback
Anonymous or lightly-identified public feedback (distinct from full reviews — simpler, less moderated).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE |
| user_name | VARCHAR(50) | NOT NULL |
| rating | TINYINT | NOT NULL CHECK(1-5) |
| comment | VARCHAR(500) | nullable |
| identity_hash | VARCHAR(32) | nullable |
| is_approved | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** business_id, is_approved

---

### 10. mosque_feedback
Same structure as business_feedback but for mosques.

---

### 11. compliance_questions
Halal+ (H+) compliance certification questions defined by admin.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| question_text | TEXT | NOT NULL |
| question_text_de | TEXT | nullable |
| weight | DECIMAL(3,2) | NOT NULL DEFAULT 1.00 |
| positive_answer | ENUM('yes', 'no') | NOT NULL DEFAULT 'yes' |
| is_required | BOOLEAN | NOT NULL DEFAULT false |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 12. compliance_answers
Business-specific answers to compliance questions — determines H+ score.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE |
| question_id | UUID | FK → compliance_questions(id) ON DELETE CASCADE |
| answer | ENUM('yes', 'no') | NOT NULL |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (business_id, question_id) UNIQUE — one answer per question per business

---

### 13. compliance_scores
Computed H+ compliance scores per business (materialized/cached).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE UNIQUE |
| total_questions | INTEGER | NOT NULL DEFAULT 0 |
| positive_answers | INTEGER | NOT NULL DEFAULT 0 |
| score | DECIMAL(5,2) | NOT NULL DEFAULT 0.00 |
| score_level | ENUM('bronze', 'silver', 'gold', 'platinum') | nullable |
| last_calculated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 14. user_compliance_answers
Individual user-level compliance self-assessment (separate from business).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| question_id | UUID | FK → compliance_questions(id) |
| answer | ENUM('yes', 'no') | NOT NULL |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (user_id, question_id) UNIQUE

---

### 15. stories
Instagram-style ephemeral content (24h expiry) associated with businesses or events.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE nullable |
| event_id | UUID | FK → events(id) ON DELETE CASCADE nullable |
| type | ENUM('business', 'event', 'demo', 'user') | NOT NULL |
| story_type | ENUM('photos', 'video') | NOT NULL DEFAULT 'photos' |
| title | VARCHAR(255) | nullable |
| description | TEXT | nullable |
| thumbnail_url | VARCHAR(500) | nullable |
| created_by_user_id | UUID | FK → users(id) nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| is_system | BOOLEAN | NOT NULL DEFAULT false (demo/system stories) |
| auto_hidden | BOOLEAN | NOT NULL DEFAULT false (hidden after 3+ reports) |
| expires_at | TIMESTAMP | NOT NULL (24h from creation) |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (business_id, is_active, expires_at), (event_id, is_active, expires_at), type, created_at

---

### 16. story_media
Media files within a story (1-N).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| story_id | UUID | FK → stories(id) ON DELETE CASCADE |
| url | VARCHAR(500) | NOT NULL |
| type | ENUM('image', 'video') | NOT NULL |
| file_size_bytes | INTEGER | nullable |
| duration_seconds | INTEGER | nullable (for video, max 30) |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** story_id, sort_order

---

### 17. story_reports
User reports against stories (moderation system).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| story_id | UUID | FK → stories(id) ON DELETE CASCADE |
| reported_by_user_id | UUID | FK → users(id) nullable |
| reported_by_name | VARCHAR(255) | nullable |
| reason | ENUM('inappropriate_content','non_halal','offensive_language','hate_speech','spam_scam','misleading','copyright_violation','violence','illegal_activity','other') | NOT NULL |
| comment | VARCHAR(500) | nullable |
| status | ENUM('pending', 'reviewed', 'dismissed', 'story_removed') | NOT NULL DEFAULT 'pending' |
| reviewed_by_admin_id | UUID | FK → users(id) nullable |
| reviewed_at | TIMESTAMP | nullable |
| admin_notes | TEXT | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** story_id, status, reported_by_user_id, (story_id, reported_by_user_id) UNIQUE

---

### 18. events
Community events — admin-managed.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| title | VARCHAR(255) | NOT NULL |
| slug | VARCHAR(255) | UNIQUE NOT NULL |
| organizer | VARCHAR(255) | nullable |
| description | TEXT | nullable |
| category_id | VARCHAR(50) | FK → categories(id) nullable |
| subcategory_id | UUID | FK → subcategories(id) nullable |
| website | VARCHAR(500) | nullable |
| contact_email | VARCHAR(255) | nullable |
| phone | VARCHAR(50) | nullable |
| country | VARCHAR(100) | NOT NULL DEFAULT 'Germany' |
| state | VARCHAR(100) | nullable |
| city | VARCHAR(100) | NOT NULL |
| street | VARCHAR(255) | nullable |
| house_number | VARCHAR(50) | nullable |
| postal_code | VARCHAR(20) | nullable |
| address | TEXT | nullable |
| latitude | DECIMAL(10,7) | nullable |
| longitude | DECIMAL(10,7) | nullable |
| geo_location | GEOGRAPHY(POINT) | nullable |
| start_date | DATE | NOT NULL |
| end_date | DATE | nullable |
| start_time | TIME | nullable |
| end_time | TIME | nullable |
| thumbnail_url | VARCHAR(500) | nullable |
| logo_url | VARCHAR(500) | nullable |
| video_url | VARCHAR(500) | nullable |
| is_qualified | BOOLEAN | NOT NULL DEFAULT false |
| is_featured | BOOLEAN | NOT NULL DEFAULT false |
| status | ENUM('active', 'draft', 'cancelled', 'expired') | NOT NULL DEFAULT 'active' |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (city, state), status, start_date, end_date, category_id, is_featured, geo_location (GIST)
**Full-text search index:** title, description, organizer

---

### 19. event_photos
Gallery photos for events (same structure as business_photos).

---

### 20. mosques
Mosque directory listings.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| name | VARCHAR(255) | NOT NULL |
| slug | VARCHAR(255) | UNIQUE NOT NULL |
| description | TEXT | nullable |
| country | VARCHAR(100) | NOT NULL DEFAULT 'Germany' |
| state | VARCHAR(100) | nullable |
| city | VARCHAR(100) | NOT NULL |
| street | VARCHAR(255) | nullable |
| house_number | VARCHAR(50) | nullable |
| postal_code | VARCHAR(20) | nullable |
| address | TEXT | nullable |
| latitude | DECIMAL(10,7) | nullable |
| longitude | DECIMAL(10,7) | nullable |
| geo_location | GEOGRAPHY(POINT) | nullable |
| image_url | VARCHAR(500) | nullable |
| video_url | VARCHAR(500) | nullable |
| website | VARCHAR(500) | nullable |
| phone | VARCHAR(50) | nullable |
| email | VARCHAR(255) | nullable |
| prayer_method | TINYINT | NOT NULL DEFAULT 3 (Muslim World League) |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_by_admin_id | UUID | FK → users(id) nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** city, state, is_active, geo_location (GIST)
**Full-text search index:** name, description

---

### 21. mosque_promotions
Charity/volunteer/community/educational promotions linked to mosques.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| mosque_id | UUID | FK → mosques(id) ON DELETE CASCADE |
| type | ENUM('charity', 'volunteer', 'community', 'educational') | NOT NULL |
| title | VARCHAR(255) | NOT NULL |
| description | TEXT | nullable |
| contact | VARCHAR(255) | nullable |
| url | VARCHAR(500) | nullable |
| start_date | DATE | nullable |
| end_date | DATE | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** mosque_id, type, is_active

---

### 22. mosque_photos
Gallery photos for mosques (same structure as business_photos).

---

### 23. jobs
Job listings posted by businesses.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| business_id | UUID | FK → businesses(id) ON DELETE CASCADE nullable |
| business_name | VARCHAR(255) | NOT NULL |
| title | VARCHAR(255) | NOT NULL |
| description | TEXT | NOT NULL |
| employment_type | ENUM('full_time','part_time','internship','minijob','freelance','volunteer') | NOT NULL |
| location | VARCHAR(255) | NOT NULL |
| category_id | VARCHAR(50) | FK → categories(id) nullable |
| salary_range | VARCHAR(100) | nullable |
| is_remote | BOOLEAN | NOT NULL DEFAULT false |
| is_featured | BOOLEAN | NOT NULL DEFAULT false |
| status | ENUM('active', 'inactive', 'pending', 'filled', 'expired') | NOT NULL DEFAULT 'pending' |
| submitted_by_user_id | UUID | FK → users(id) ON DELETE SET NULL |
| business_owner_email | VARCHAR(255) | nullable |
| expires_at | TIMESTAMP | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** business_id, status, employment_type, category_id, is_featured, created_at
**Full-text search index:** title, description, business_name, location

---

### 24. job_applications
User applications to job listings.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| job_id | UUID | FK → jobs(id) ON DELETE CASCADE |
| applicant_user_id | UUID | FK → users(id) ON DELETE SET NULL |
| applicant_name | VARCHAR(255) | NOT NULL |
| applicant_email | VARCHAR(255) | NOT NULL |
| applicant_phone | VARCHAR(50) | nullable |
| applicant_city | VARCHAR(100) | nullable |
| current_job_title | VARCHAR(255) | nullable |
| years_experience | VARCHAR(50) | nullable |
| skills | TEXT | nullable |
| cover_message | TEXT | nullable |
| cv_file_url | VARCHAR(500) | nullable |
| portfolio_url | VARCHAR(500) | nullable |
| status | ENUM('new', 'reviewed', 'shortlisted', 'rejected', 'hired') | NOT NULL DEFAULT 'new' |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** job_id, applicant_user_id, status, created_at

---

### 25. ads
Ad campaigns — admin-created or approved from user requests.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| title | VARCHAR(255) | NOT NULL |
| description | TEXT | nullable |
| short_description | VARCHAR(255) | nullable |
| business_id | UUID | FK → businesses(id) ON DELETE SET NULL nullable |
| business_name | VARCHAR(255) | nullable |
| banner_image_url | VARCHAR(500) | nullable |
| company_logo_url | VARCHAR(500) | nullable |
| offer_details | TEXT | nullable |
| cta_text | VARCHAR(100) | nullable |
| cta_link | VARCHAR(500) | nullable |
| website | VARCHAR(500) | nullable |
| phone | VARCHAR(50) | nullable |
| category_id | VARCHAR(50) | FK → categories(id) nullable |
| subcategory_id | UUID | FK → subcategories(id) nullable |
| city | VARCHAR(100) | nullable |
| state | VARCHAR(100) | nullable |
| accent_color | VARCHAR(7) | NOT NULL DEFAULT '#06b6d4' |
| priority | TINYINT | NOT NULL DEFAULT 3 CHECK(1-5) |
| is_sponsored | BOOLEAN | NOT NULL DEFAULT false |
| status | ENUM('active', 'inactive', 'pending', 'expired', 'rejected') | NOT NULL DEFAULT 'pending' |
| start_date | DATE | NOT NULL |
| end_date | DATE | NOT NULL |
| max_impressions | INTEGER | nullable |
| max_clicks | INTEGER | nullable |
| created_by_user_id | UUID | FK → users(id) nullable |
| source | ENUM('admin', 'user_request') | NOT NULL DEFAULT 'admin' |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** status, priority, start_date, end_date, category_id, city, is_sponsored

---

### 26. ad_requests
User-submitted requests to place ads (pending approval workflow).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| business_name | VARCHAR(255) | NOT NULL |
| title | VARCHAR(255) | NOT NULL |
| description | TEXT | nullable |
| banner_image_url | VARCHAR(500) | nullable |
| target_city | VARCHAR(100) | nullable |
| target_category | VARCHAR(50) | nullable |
| start_date | DATE | nullable |
| end_date | DATE | nullable |
| budget | VARCHAR(100) | nullable |
| notes | TEXT | nullable |
| status | ENUM('pending', 'approved', 'rejected', 'active') | NOT NULL DEFAULT 'pending' |
| admin_notes | TEXT | nullable |
| reviewed_by_admin_id | UUID | FK → users(id) nullable |
| reviewed_at | TIMESTAMP | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** user_id, status

---

### 27. ad_events
Tracking events for ad performance (impressions, clicks).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| ad_id | UUID | FK → ads(id) ON DELETE CASCADE |
| action | ENUM('impression', 'click') | NOT NULL |
| business_id | UUID | FK → businesses(id) ON DELETE SET NULL nullable |
| page | VARCHAR(50) | NOT NULL DEFAULT 'map' |
| ip_address | VARCHAR(45) | nullable |
| user_agent | TEXT | nullable |
| session_id | VARCHAR(255) | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** ad_id, action, created_at, (ad_id, action, DATE(created_at)) for daily aggregation

---

### 28. notifications
In-app notification system for user alerts.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| type | ENUM('ad_approved','ad_rejected','ad_active','business_approved','business_rejected','review_received','application_received','application_status_changed','story_reported','system') | NOT NULL |
| title | VARCHAR(255) | NOT NULL |
| message | TEXT | NOT NULL |
| related_entity_type | VARCHAR(50) | nullable (e.g. 'business', 'ad', 'job', 'application') |
| related_entity_id | VARCHAR(255) | nullable |
| is_read | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (user_id, is_read), created_at, type

---

### 29. favorites / saved_items
User bookmarks for businesses, events, mosques, jobs.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| entity_type | ENUM('business', 'event', 'mosque', 'job') | NOT NULL |
| entity_id | UUID | NOT NULL |
| notes | TEXT | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (user_id, entity_type, entity_id) UNIQUE, (user_id, entity_type), entity_type

---

### 30. sessions
API token-based session management for authenticated users.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE CASCADE |
| token | VARCHAR(255) | UNIQUE NOT NULL |
| ip_address | VARCHAR(45) | NOT NULL |
| device_fingerprint | VARCHAR(255) | nullable |
| user_agent | TEXT | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| expires_at | TIMESTAMP | NOT NULL |
| last_activity_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** token (unique), user_id, expires_at, (user_id, is_active)

---

### 31. login_attempts
Security audit for login attempts (brute-force protection).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| ip_address | VARCHAR(45) | NOT NULL |
| username_or_email | VARCHAR(255) | NOT NULL |
| user_id | UUID | FK → users(id) ON DELETE SET NULL nullable |
| is_success | BOOLEAN | NOT NULL DEFAULT false |
| failure_reason | VARCHAR(100) | nullable |
| user_agent | TEXT | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** ip_address, created_at, user_id, is_success

---

### 32. blocked_ips
Temporarily blocked IPs due to excessive failed attempts.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| ip_address | VARCHAR(45) | UNIQUE NOT NULL |
| reason | VARCHAR(255) | nullable |
| blocked_by_user_id | UUID | FK → users(id) nullable |
| expires_at | TIMESTAMP | NOT NULL |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** ip_address (unique), expires_at

---

### 33. security_log
Comprehensive security audit log for admin actions and system events.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| event_type | VARCHAR(50) | NOT NULL |
| ip_address | VARCHAR(45) | NOT NULL |
| user_id | UUID | FK → users(id) ON DELETE SET NULL nullable |
| endpoint | VARCHAR(255) | nullable |
| details | TEXT | nullable |
| severity | ENUM('info', 'warning', 'critical') | NOT NULL DEFAULT 'info' |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** event_type, ip_address, user_id, created_at, severity

---

### 34. analytics_events
Page view tracking and analytics data.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| group_name | VARCHAR(50) | NOT NULL |
| page_name | VARCHAR(255) | NOT NULL |
| page_url | VARCHAR(500) | nullable |
| ip_address | VARCHAR(45) | nullable |
| country | VARCHAR(100) | nullable |
| city | VARCHAR(100) | nullable |
| device_type | ENUM('desktop', 'mobile', 'tablet', 'unknown') | NOT NULL DEFAULT 'unknown' |
| device_info | TEXT | nullable |
| browser_name | VARCHAR(100) | nullable |
| os | VARCHAR(100) | nullable |
| screen_resolution | VARCHAR(20) | nullable |
| language | VARCHAR(10) | nullable |
| referrer_url | VARCHAR(500) | nullable |
| traffic_source | VARCHAR(50) | DEFAULT 'direct' |
| session_id | VARCHAR(255) | nullable |
| session_start | TIMESTAMP | nullable |
| consent_status | VARCHAR(20) | DEFAULT 'accepted' |
| latitude | VARCHAR(20) | nullable |
| longitude | VARCHAR(20) | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** group_name, page_name, created_at, session_id, ip_address, traffic_source

---

### 35. analytics_monthly_reports
Pre-aggregated monthly analytics summaries.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| year_month | VARCHAR(7) | UNIQUE NOT NULL (e.g. '2026-05') |
| total_views | BIGINT | NOT NULL DEFAULT 0 |
| unique_visitors | BIGINT | NOT NULL DEFAULT 0 |
| top_pages | JSONB | DEFAULT '[]' |
| daily_breakdown | JSONB | DEFAULT '[]' |
| traffic_sources | JSONB | DEFAULT '{}' |
| device_breakdown | JSONB | DEFAULT '{}' |
| generated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 36. excluded_ips
IPs excluded from analytics tracking (admin/internal).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| ip_address | VARCHAR(45) | UNIQUE NOT NULL |
| ip_hash | VARCHAR(64) | nullable |
| label | VARCHAR(255) | nullable |
| created_by_user_id | UUID | FK → users(id) nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 37. duplicate_review_attempts
Prevents duplicate reviews from same user/identity.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| identity_hash | VARCHAR(64) | NOT NULL |
| place_id | VARCHAR(255) | NOT NULL |
| place_type | VARCHAR(50) | NOT NULL DEFAULT 'business' |
| ip_address | VARCHAR(45) | NOT NULL |
| user_agent | TEXT | nullable |
| device_info | TEXT | nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (identity_hash, place_id, place_type) UNIQUE

---

### 38. cookie_consents
GDPR cookie consent records.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| user_id | UUID | FK → users(id) ON DELETE SET NULL nullable |
| visitor_id | VARCHAR(255) | nullable |
| preferences | JSONB | NOT NULL |
| status | ENUM('accepted', 'rejected', 'partial') | NOT NULL |
| policy_version | VARCHAR(10) | NOT NULL DEFAULT '1.0' |
| ip_address | VARCHAR(45) | nullable |
| page_url | VARCHAR(500) | nullable |
| consented_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** visitor_id, user_id

---

### 39. page_view_cooldown
Rate-limiting table to prevent analytics tracking abuse.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| ip_hash | VARCHAR(64) | NOT NULL |
| session_id | VARCHAR(255) | NOT NULL |
| page_name | VARCHAR(255) | NOT NULL |
| viewed_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (ip_hash, page_name, viewed_at)

---

### 40. country / region (future multi-region expansion)
For scaling beyond Germany to multiple countries.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| code | VARCHAR(2) | UNIQUE NOT NULL (ISO 3166-1 alpha-2) |
| name | VARCHAR(100) | NOT NULL |
| name_local | VARCHAR(100) | nullable |
| flag_emoji | VARCHAR(10) | nullable |
| currency_code | VARCHAR(3) | nullable |
| phone_code | VARCHAR(10) | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 41. regions
States/provinces/districts within countries.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| country_id | UUID | FK → countries(id) ON DELETE CASCADE |
| code | VARCHAR(10) | nullable |
| name | VARCHAR(100) | NOT NULL |
| name_local | VARCHAR(100) | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (country_id, name) UNIQUE

---

### 42. cities
Cities within regions/states.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| region_id | UUID | FK → regions(id) ON DELETE CASCADE |
| country_id | UUID | FK → countries(id) ON DELETE CASCADE |
| name | VARCHAR(100) | NOT NULL |
| name_local | VARCHAR(100) | nullable |
| latitude | DECIMAL(10,7) | nullable |
| longitude | DECIMAL(10,7) | nullable |
| is_active | BOOLEAN | NOT NULL DEFAULT true |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (region_id, name), country_id, (country_id, name)

---

### 43. admin_settings
Key-value store for system configuration.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| key | VARCHAR(100) | UNIQUE NOT NULL |
| value | TEXT | NOT NULL |
| type | ENUM('string', 'integer', 'boolean', 'json') | NOT NULL DEFAULT 'string' |
| description | TEXT | nullable |
| updated_by_user_id | UUID | FK → users(id) nullable |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |
| updated_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

---

### 44. media_files
Centralized media/file management (normalized — all uploads reference this).

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK |
| entity_type | VARCHAR(50) | NOT NULL (e.g. 'business_photo', 'story_media', 'cv', 'license', 'logo', 'event_photo', 'mosque_photo', 'ad_banner') |
| entity_id | UUID | NOT NULL |
| user_id | UUID | FK → users(id) ON DELETE SET NULL nullable |
| file_name | VARCHAR(255) | NOT NULL |
| file_path | VARCHAR(500) | NOT NULL |
| file_size_bytes | INTEGER | NOT NULL |
| mime_type | VARCHAR(50) | NOT NULL |
| extension | VARCHAR(10) | NOT NULL |
| width | INTEGER | nullable |
| height | INTEGER | nullable |
| duration_seconds | INTEGER | nullable (for video) |
| alt_text | VARCHAR(255) | nullable |
| sort_order | INTEGER | NOT NULL DEFAULT 0 |
| is_primary | BOOLEAN | NOT NULL DEFAULT false |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

**Indexes:** (entity_type, entity_id), user_id, mime_type, created_at

---

## ENTITY RELATIONSHIPS (ER)

```
users 1──N businesses (submitted_by)
users 1──N business_photos (uploaded by)
users 1──N reviews
users 1──N notifications
users 1──N ad_requests
users 1──N job_applications
users 1──N stories
users 1──N story_reports (reported_by)
users 1──N sessions
users 1──N favorites
users 1──N user_compliance_answers
users 1──N media_files (uploaded by)
users M─N businesses (via users_businesses — ownership)

businesses 1──N reviews
businesses 1──N business_photos
businesses 1──1 business_logos
businesses 1──N business_feedback
businesses 1──N compliance_answers
businesses 1──1 compliance_scores
businesses 1──N stories
businesses 1──N jobs
businesses 1──N ads
businesses 1──N ad_events (tracking)
businesses 1──N favorite_entries (entity_type='business')
businesses N──1 categories
businesses N──1 subcategories

categories 1──N subcategories
categories 1──N businesses
categories 1──N events
categories 1──N jobs
categories 1──N ads

events 1──N event_photos
events 1──N stories
events 1──N favorite_entries (entity_type='event')

mosques 1──N mosque_promotions
mosques 1──N mosque_photos
mosques 1──N mosque_feedback
mosques 1──N favorite_entries (entity_type='mosque')

jobs 1──N job_applications
jobs 1──N favorite_entries (entity_type='job')

ads 1──N ad_events (tracking)
ad_requests N──1 users
ad_requests N──1 ads (when approved, may link)

stories 1──N story_media
stories 1──N story_reports

compliance_questions 1──N compliance_answers
compliance_questions 1──N user_compliance_answers

countries 1──N regions
regions 1──N cities
countries 1──N cities (denormalized for direct lookups)

sessions N──1 users
login_attempts N──1 users (when identifiable)
```

---

## USER ROLES & PERMISSIONS MATRIX

| Permission | Public | User | Business Owner | Admin | Sysadmin |
|------------|--------|------|---------------|-------|----------|
| View map & businesses | ✓ | ✓ | ✓ | ✓ | ✓ |
| View stories | ✓ | ✓ | ✓ | ✓ | ✓ |
| Submit business suggestion | ✓ | ✓ | ✓ | ✓ | ✓ |
| Submit feedback | ✓ | ✓ | ✓ | ✓ | ✓ |
| Register account | ✓ | N/A | N/A | N/A | N/A |
| Login | ✗ | ✓ | ✓ | ✓ | ✓ |
| Manage own profile | ✗ | ✓ | ✓ | ✓ | ✓ |
| Submit review | ✗ | ✓ | ✓ | ✓ | ✓ |
| Create business listing | ✗ | ✓ | ✓ | N/A | N/A |
| Manage own businesses | ✗ | ✗ | ✓ | ✗ | ✗ |
| View own notifications | ✗ | ✓ | ✓ | ✓ | ✗ |
| Submit ad request | ✗ | ✓ | ✓ | ✓ | ✗ |
| Post jobs | ✗ | ✗ | ✓ | ✓ | ✗ |
| Apply to jobs | ✗ | ✓ | ✓ | ✓ | ✗ |
| Manage own stories | ✗ | ✗ | ✓ | ✓ | ✗ |
| Submit compliance answers | ✗ | ✗ | ✓ | ✗ | ✗ |
| Moderate reviews | ✗ | ✗ | ✗ | ✓ | ✓ |
| Approve/reject businesses | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage all businesses | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage all users | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage ads & campaigns | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage categories | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage events | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage mosques | ✗ | ✗ | ✗ | ✓ | ✓ |
| View analytics | ✗ | ✗ | ✗ | ✓ | ✓ |
| View security logs | ✗ | ✗ | ✗ | ✓ | ✓ |
| System configuration | ✗ | ✗ | ✗ | ✓ | ✓ |
| Manage compliance questions | ✗ | ✗ | ✗ | ✓ | ✓ |
| Moderate stories/reports | ✗ | ✗ | ✗ | ✓ | ✓ |
| IP exclusion management | ✗ | ✗ | ✗ | ✓ | ✓ |
| Seed demo data | ✗ | ✗ | ✗ | ✓ | ✓ |

---

## BACKEND / API ARCHITECTURE RECOMMENDATIONS

### Recommended Stack (Modern)
- **API Framework:** Laravel (PHP) or Node.js/NestJS (TypeScript) — RESTful + GraphQL option
- **Database:** PostgreSQL 15+ with PostGIS extension (for spatial/location queries)
- **Authentication:** JWT-based (Laravel Sanctum/Passport or NestJS Passport)
- **Caching:** Redis (for session cache, query cache, rate limiting, prayer times cache)
- **Queue:** Redis Bull / Laravel Horizon (for async jobs: email, story expiry, analytics aggregation)
- **File Storage:** S3-compatible (DigitalOcean Spaces, MinIO, AWS S3) — local dev fallback
- **Search Engine:** MeiliSearch or Elasticsearch (for full-text business/mosque/event/job search)
- **Email:** Mailgun / SendGrid (transactional emails for verification, notifications)

### API Design
```
/api/v1/
├── auth/
│   ├── POST /register
│   ├── POST /login
│   ├── POST /forgot-password
│   ├── POST /reset-password
│   ├── POST /verify-email
│   ├── POST /resend-verification
│   └── POST /logout
├── users/
│   ├── GET /me
│   ├── PUT /me
│   ├── PUT /me/password
│   └── GET / (admin)
├── businesses/
│   ├── GET / (list w/ filters, pagination, radius search)
│   ├── GET /:id
│   ├── POST / (admin + business owner)
│   ├── PUT /:id (admin + owner)
│   ├── DELETE /:id (admin + owner)
│   ├── GET /:id/reviews
│   ├── GET /:id/stories
│   ├── GET /:id/compliance
│   └── GET /:id/photos
├── categories/ (GET /, GET /:id)
├── subcategories/ (GET /)
├── events/
│   ├── GET / (list w/ filters)
│   ├── GET /:id
│   ├── POST / (admin)
│   ├── PUT /:id (admin)
│   └── DELETE /:id (admin)
├── mosques/
│   ├── GET / (list w/ filters)
│   ├── GET /:id
│   ├── GET /:id/promotions
│   ├── POST / (admin)
│   ├── PUT /:id (admin)
│   └── DELETE /:id (admin)
├── jobs/
│   ├── GET / (list w/ filters)
│   ├── GET /:id
│   ├── POST / (business owner + admin)
│   ├── PUT /:id (owner + admin)
│   ├── DELETE /:id (owner + admin)
│   └── GET /:id/applications
├── applications/
│   ├── POST / (apply to job)
│   ├── GET / (my applications)
│   ├── PUT /:id (owner + admin — update status)
│   └── DELETE /:id (admin)
├── ads/
│   ├── GET / (active, targeted)
│   ├── GET /:id
│   ├── POST / (admin)
│   ├── PUT /:id (admin)
│   └── DELETE /:id (admin)
├── ad-requests/
│   ├── POST / (user submit)
│   ├── GET / (user: my requests, admin: all)
│   └── PUT /:id (admin approve/reject)
├── stories/
│   ├── GET / (active stories)
│   ├── GET /:id
│   ├── POST / (business owner + admin)
│   ├── DELETE /:id (owner + admin)
│   └── POST /:id/report (user report)
├── reviews/
│   ├── GET / (business_id filter)
│   ├── POST / (user submit)
│   ├── PUT /:id (admin moderate)
│   └── DELETE /:id (admin)
├── compliance/
│   ├── GET /questions
│   ├── GET /business/:id/answers
│   ├── POST /business/:id/answers (business owner)
│   └── GET /business/:id/score
├── notifications/
│   ├── GET / (user)
│   ├── POST /:id/read
│   └── DELETE /:id
├── favorites/
│   ├── GET / (user)
│   ├── POST / (add)
│   └── DELETE /:id (remove)
├── analytics/
│   ├── POST /events (track page view)
│   ├── GET /summary (admin)
│   ├── GET /realtime (admin)
│   ├── GET /monthly (admin)
│   └── GET /export (admin)
├── media/
│   ├── POST /upload (single)
│   ├── POST /upload-multiple
│   └── DELETE /:id
└── admin/
    ├── GET /dashboard (stats overview)
    ├── GET /pending-businesses
    ├── POST /approve-business
    ├── GET /security-logs
    ├── GET /excluded-ips
    ├── POST /excluded-ips
    └── GET /settings
```

---

## GEOGRAPHY / LOCATION OPTIMIZATION

1. **PostGIS Extension** — Store all location data as `GEOGRAPHY(POINT, 4326)` for:
   - Radius queries: `ST_DWithin(location, ST_MakePoint(lon, lat)::geography, radius_meters)`
   - Distance sorting: `ST_Distance(location, ST_MakePoint(lon, lat)::geography)`
   - Bounding box queries for map tiles
2. **Spatial Indexes** — GIST indexes on all geo columns
3. **Geocoding Pipeline** — OpenStreetMap Nominatim → auto-geocode on create/update address
4. **City/State Prefill** — Pre-populated cities table for autocomplete
5. **Map Tile Caching Strategy** — Pre-compute business clusters at zoom levels
6. **Search by Radius** — Primary map query pattern: "find all active businesses within X km of center point"

---

## MEDIA HANDLING ARCHITECTURE

1. **Centralized media_files table** — Normalize all upload references. Every photo, video, logo, thumbnail, CV, license links to this table via polymorphic (entity_type, entity_id).
2. **Storage Strategy:**
   - Local dev: `storage/app/media/`
   - Production: S3-compatible object storage
   - CDN: CloudFront / Cloudflare for delivery
3. **Image Optimization Pipeline:**
   - On upload: generate thumbnails (150×150, 300×300, 800×800)
   - WebP conversion for modern browsers
   - Lazy loading with blur placeholder
4. **File Validation:**
   - Images: JPEG, PNG, WebP, GIF — max 10MB
   - Documents: PDF, DOC, DOCX — max 10MB
   - Video: MP4, max 30s duration, 50MB max
5. **Storage Path Pattern:** `media/{entity_type}/{year}/{month}/{uuid}.{ext}`

---

## SCALABLE SAAS ARCHITECTURE RECOMMENDATIONS

### Multi-Tenancy (Future)
- **Approach:** Row-level tenant isolation via `tenant_id` column on all entities
- **Tenant model:** Each region/city set can be a tenant, or create an `organizations` table
- **Database:** Shared database, shared schema, tenant-scoped queries (middleware enforces)
- **Domain:** `hannover.halalmap.com`, `berlin.halalmap.com` or subfolder-based

### Performance Optimization
1. **Caching Layers:**
   - Redis: Business list cache, category list, story feed, prayer times (external API)
   - Database query cache for frequent read queries
   - Full-text search via MeiliSearch (dedicated index)
2. **Database Optimization:**
   - Partition large tables (analytics_events, ad_events) by month
   - Materialized views for dashboard analytics
   - Connection pooling (PgBouncer)
3. **API Optimization:**
   - Pagination (cursor-based for large collections)
   - Sparse fieldsets (`?fields=id,name,latitude,longitude`)
   - Conditional requests (ETag, If-Modified-Since)
   - Rate limiting per user/IP

### Queue Jobs (Async)
- Story expiry cleanup (cron + queue)
- Analytics aggregation (real-time + hourly rollups)
- Email notifications (approve/reject/verify)
- Geocoding address updates
- Compliance score recalculation
- Story auto-hide (after 3 reports)

### Search Architecture
- **Primary:** MeiliSearch (fast typo-tolerant, instant results)
- **Indexes:** businesses, events, mosques, jobs
- **Filter attributes:** category, city, state, is_sponsored, rating range
- **Sort attributes:** rating, distance, created_at, sponsored (priority)

---

## DATA FLOW DIAGRAM (TEXT)

```
[BROWSER / MAP APP]
       │
       ▼
[API GATEWAY / LOAD BALANCER]
       │
       ├──▶ [AUTH MIDDLEWARE] ──▶ JWT validation → Redis session cache
       │
       ├──▶ [RATE LIMITER] ──▶ Redis
       │
       ├──▶ [REQUEST HANDLER / CONTROLLER]
       │       │
       │       ├──▶ [VALIDATION] ──▶ Form request / DTO validation
       │       │
       │       ├──▶ [SERVICE LAYER]
       │       │       │
       │       │       ├──▶ [DATABASE] ──▶ PostgreSQL + PostGIS
       │       │       ├──▶ [CACHE] ──▶ Redis
       │       │       ├──▶ [STORAGE] ──▶ S3 / MinIO
       │       │       ├──▶ [SEARCH] ──▶ MeiliSearch
       │       │       └──▶ [QUEUE] ──▶ Redis Queue / Bull
       │       │
       │       └──▶ [RESPONSE] ──▶ JSON response (paginated, filtered)
       │
       ├──▶ [EXTERNAL APIS]
       │       ├──▶ OpenStreetMap Nominatim (geocoding)
       │       ├──▶ OSRM (routing / directions)
       │       ├──▶ Aladhan API (prayer times)
       │       └──▶ Quran.com API (Quran audio)
       │
       └──▶ [ASYNC QUEUE]
               ├──▶ Email service (Mailgun/SendGrid)
               ├──▶ Analytics aggregator
               ├──▶ Image optimizer
               └──▶ Notification dispatcher
```

---

## NORMALIZATION & MODULAR STRUCTURE SUMMARY

The database design follows these principles:
- **3NF normalization** — no redundant data; derived fields (rating_avg, compliance_score) are computed/cached
- **Polymorphic pattern** — media_files, favorites use entity_type/entity_id for clean extensibility
- **Spatial-first** — PostGIS geography types for all location queries
- **Soft deletes** — `status` and `is_active` flags throughout (no hard deletes of business-critical data)
- **Audit trail** — `created_at`/`updated_at` on every table, security_log for admin actions
- **Scalable growth** — countries/regions/cities tables ready for multi-region expansion
- **JSONB for analytics** — flexible schema for monthly report data (daily_breakdown, device_breakdown, top_pages)

---

## WHAT TO GENERATE

Please generate:

1. **Complete ERD diagram** showing all 44+ tables with their fields, types, and relationships
2. **Visual relationship map** between modules (User ↔ Business ↔ Stories ↔ Jobs ↔ Events ↔ Ads ↔ Compliance)
3. **Database schema SQL** (PostgreSQL CREATE TABLE statements with all constraints, indexes, FKs)
4. **Migration plan** from current JSON+SQLite to normalized PostgreSQL
5. **Index strategy** document showing query patterns and which indexes serve them
6. **API-to-DB mapping** showing how API endpoints map to database queries
7. **Data flow visualization** showing how data moves through the system

Focus on making the relationships visually clear so the entire HalalMap ecosystem can be understood at a glance.
