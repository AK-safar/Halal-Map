-- ============================================================
-- HalalMap: Role-Based Access Migration
-- Adds: roles table, role_id FK on users, user_businesses table
-- Drops: old `role` TEXT column on users (SQLite 3.35+)
-- Fixes: removes duplicate columns, merges redundant tables
-- ============================================================

-- ============================================================
-- STEP 1: Create roles lookup table (only if not exists)
-- ============================================================
CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- STEP 2: Seed the three roles (if not already seeded)
-- ============================================================
INSERT OR IGNORE INTO roles (id, name, description) VALUES 
    (1, 'admin',         'Full system access to all features and settings'),
    (2, 'business_user', 'Can own/manage businesses, post jobs, ads, and stories'),
    (3, 'normal_user',   'Can view the map, submit reviews, feedback, and apply to jobs');

-- Reset the autoincrement sequence for roles (in case of mixed inserts)
DELETE FROM sqlite_sequence WHERE name = 'roles';

-- ============================================================
-- STEP 3: Add role_id FK column to users (if not already present)
-- ============================================================
-- SQLite ignores duplicate ADD COLUMN — use try/catch in PHP runner
ALTER TABLE users ADD COLUMN role_id INTEGER DEFAULT 3 REFERENCES roles(id);

-- ============================================================
-- STEP 4: Migrate existing users from old `role` TEXT to new `role_id` FK
-- Mapping: 'admin' → 1 (admin), 'viewer' → 3 (normal_user)
-- ============================================================
UPDATE users SET role_id = 1 WHERE role = 'admin';
UPDATE users SET role_id = 3 WHERE role = 'viewer';
UPDATE users SET role_id = 3 WHERE role_id IS NULL;

-- ============================================================
-- STEP 5: Drop the old `role` TEXT column (requires SQLite 3.35.0+)
-- If your SQLite version is older, skip this and keep old column
-- as deprecated (will be unused once PHP code switches to role_id).
-- ============================================================
-- SQLite 3.35.0+ supports:
ALTER TABLE users DROP COLUMN role;

-- ============================================================
-- STEP 6: Create user_businesses junction table (only if not exists)
-- Links business_user accounts to the businesses they own/manage.
-- Role-based: 'owner', 'manager', or 'staff' within a business.
-- ============================================================
CREATE TABLE IF NOT EXISTS user_businesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    business_id TEXT NOT NULL,
    role_in_business TEXT NOT NULL DEFAULT 'owner' CHECK(role_in_business IN ('owner', 'manager', 'staff')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, business_id)
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_businesses_user     ON user_businesses(user_id);
CREATE INDEX IF NOT EXISTS idx_user_businesses_business  ON user_businesses(business_id);

-- ============================================================
-- STEP 7: Ensure stories table exists (created at runtime by
-- api/stories.php — declare here for schema completeness).
-- ============================================================
CREATE TABLE IF NOT EXISTS stories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id TEXT,
    event_id TEXT,
    type TEXT NOT NULL DEFAULT 'business' CHECK(type IN ('business','event','demo')),
    story_type TEXT NOT NULL DEFAULT 'photos' CHECK(story_type IN ('photos','video')),
    title TEXT DEFAULT '',
    description TEXT DEFAULT '',
    media_urls TEXT DEFAULT '[]',
    thumbnail_url TEXT DEFAULT '',
    created_by_user_id TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    is_system INTEGER NOT NULL DEFAULT 0,
    auto_hidden INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_stories_active   ON stories(is_active, auto_hidden, expires_at);
CREATE INDEX IF NOT EXISTS idx_stories_business ON stories(business_id);
CREATE INDEX IF NOT EXISTS idx_stories_event    ON stories(event_id);
CREATE INDEX IF NOT EXISTS idx_stories_type     ON stories(type);

-- ============================================================
-- VERIFICATION QUERIES (run after migration)
-- ============================================================
-- SELECT r.name AS role_name, COUNT(u.id) AS user_count
-- FROM roles r LEFT JOIN users u ON u.role_id = r.id
-- GROUP BY r.id, r.name;
--
-- SELECT * FROM user_businesses LIMIT 10;
