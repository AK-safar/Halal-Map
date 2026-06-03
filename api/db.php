<?php
require_once __DIR__ . '/config.php';

function getDB() {
    static $db = null;
    if ($db !== null) return $db;

    if (!is_dir(DATA_DIR)) mkdir(DATA_DIR, 0755, true);

    $db = new SQLite3(DB_PATH);
    $db->enableExceptions(true);
    $db->exec('PRAGMA journal_mode=WAL');
    $db->exec('PRAGMA foreign_keys=ON');
    initSchema($db);
    return $db;
}

function initSchema($db) {
    $db->exec("CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin','viewer')),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    $db->exec("CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token TEXT UNIQUE NOT NULL,
        ip TEXT NOT NULL,
        device_fingerprint TEXT DEFAULT '',
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )");

    $db->exec("CREATE TABLE IF NOT EXISTS login_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip TEXT NOT NULL,
        username TEXT NOT NULL,
        success INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    $db->exec("CREATE TABLE IF NOT EXISTS blocked_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip TEXT UNIQUE NOT NULL,
        expires_at TEXT NOT NULL,
        reason TEXT DEFAULT ''
    )");

    $db->exec("CREATE TABLE IF NOT EXISTS duplicate_review_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        api_identity_hash TEXT NOT NULL,
        place_id TEXT NOT NULL,
        place_type TEXT NOT NULL DEFAULT 'business',
        ip TEXT NOT NULL,
        user_agent TEXT DEFAULT '',
        device_info TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_duplicate_review ON duplicate_review_attempts(api_identity_hash, place_id, place_type)");

    // Excluded IPs table for analytics
    $db->exec("CREATE TABLE IF NOT EXISTS excluded_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip TEXT UNIQUE NOT NULL,
        label TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    // Analytics monthly reports table
    $db->exec("CREATE TABLE IF NOT EXISTS analytics_monthly_reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        year_month TEXT NOT NULL UNIQUE,
        total_views INTEGER DEFAULT 0,
        unique_visitors INTEGER DEFAULT 0,
        top_pages TEXT DEFAULT '[]',
        daily_breakdown TEXT DEFAULT '[]',
        traffic_sources TEXT DEFAULT '{}',
        generated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    // Page view cooldown tracking (anti-spam)
    $db->exec("CREATE TABLE IF NOT EXISTS page_view_cooldown (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_hash TEXT NOT NULL,
        session_id TEXT NOT NULL,
        page_name TEXT NOT NULL,
        viewed_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_pvc_lookup ON page_view_cooldown(ip_hash, page_name, viewed_at)");

    $db->exec("CREATE TABLE IF NOT EXISTS security_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_type TEXT NOT NULL,
        ip TEXT NOT NULL,
        endpoint TEXT DEFAULT '',
        details TEXT DEFAULT '',
        user_info TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    $db->exec("CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_name TEXT NOT NULL,
        page_name TEXT NOT NULL,
        page_url TEXT,
        ip_address TEXT,
        country TEXT,
        city TEXT,
        device_info TEXT,
        browser_name TEXT,
        os TEXT DEFAULT '',
        device_type TEXT DEFAULT 'desktop',
        screen_res TEXT,
        latitude TEXT DEFAULT '',
        longitude TEXT DEFAULT '',
        language TEXT,
        referrer_url TEXT,
        traffic_source TEXT DEFAULT 'direct',
        session_id TEXT,
        session_start TEXT,
        consent_status TEXT DEFAULT 'accepted',
        timestamp TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    $db->exec("CREATE INDEX IF NOT EXISTS idx_ae_group ON analytics_events(group_name)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ae_page ON analytics_events(page_name)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ae_ts ON analytics_events(timestamp)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ae_session ON analytics_events(session_id)");
    $db->exec("CREATE INDEX IF NOT EXISTS idx_ae_ip ON analytics_events(ip_address)");

    // Migrations for existing tables
    try { $db->exec("ALTER TABLE analytics_events ADD COLUMN latitude TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $db->exec("ALTER TABLE analytics_events ADD COLUMN longitude TEXT DEFAULT ''"); } catch (Exception $e) {}

    // Migration: add ip_hash column to excluded_ips for storing hashed IP alongside original IP
    try { $db->exec("ALTER TABLE excluded_ips ADD COLUMN ip_hash TEXT DEFAULT ''"); } catch (Exception $e) {}
    try { $db->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_excluded_ip_hash ON excluded_ips(ip_hash)"); } catch (Exception $e) {}
    // Migrate existing records: fill ip_hash from existing hashed ip, copy label (original IP) into ip
    $count = $db->querySingle("SELECT COUNT(*) FROM excluded_ips WHERE ip_hash = '' OR ip_hash IS NULL");
    if ($count > 0) {
        $db->exec("UPDATE excluded_ips SET ip_hash = ip WHERE ip_hash = '' OR ip_hash IS NULL");
        // Recover original IP from label for both IPv4 (dot) and IPv6 (colon)
        $db->exec("UPDATE excluded_ips SET ip = label, label = '' WHERE ip_hash != '' AND label != '' AND (instr(label, '.') > 0 OR instr(label, ':') > 0)");
    }

    // ====== ROLE-BASED ACCESS MIGRATIONS ======

    // Create roles table
    $db->exec("CREATE TABLE IF NOT EXISTS roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        description TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");
    // Seed roles if empty
    $roleCount = $db->querySingle("SELECT COUNT(*) FROM roles");
    if ($roleCount == 0) {
        $db->exec("INSERT INTO roles (id, name, description) VALUES
            (1, 'admin', 'Full system access to all features and settings'),
            (2, 'business_user', 'Can own/manage businesses, post jobs, ads, and stories'),
            (3, 'normal_user', 'Can view the map, submit reviews, feedback, and apply to jobs')");
    }

    // Add role_id column to users (if not already present)
    try { $db->exec("ALTER TABLE users ADD COLUMN role_id INTEGER DEFAULT 3 REFERENCES roles(id)"); } catch (Exception $e) {}

    // Migrate existing users: map old role TEXT values to role_id
    $db->exec("UPDATE users SET role_id = 1 WHERE role = 'admin' AND (role_id IS NULL OR role_id != 1)");
    $db->exec("UPDATE users SET role_id = 3 WHERE role = 'viewer' AND (role_id IS NULL OR role_id != 3)");
    $db->exec("UPDATE users SET role_id = 3 WHERE role_id IS NULL");

    // Create user_businesses junction table
    $db->exec("CREATE TABLE IF NOT EXISTS user_businesses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        business_id TEXT NOT NULL,
        role_in_business TEXT NOT NULL DEFAULT 'owner' CHECK(role_in_business IN ('owner', 'manager', 'staff')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(user_id, business_id)
    )");
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_user_businesses_user ON user_businesses(user_id)"); } catch (Exception $e) {}
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_user_businesses_business ON user_businesses(business_id)"); } catch (Exception $e) {}

    // Ensure stories table exists
    $db->exec("CREATE TABLE IF NOT EXISTS stories (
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
    )");
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_stories_active ON stories(is_active, auto_hidden, expires_at)"); } catch (Exception $e) {}
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_stories_business ON stories(business_id)"); } catch (Exception $e) {}
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_stories_event ON stories(event_id)"); } catch (Exception $e) {}
    try { $db->exec("CREATE INDEX IF NOT EXISTS idx_stories_type ON stories(type)"); } catch (Exception $e) {}

    // ====== CMS PAGES ======
    $db->exec("CREATE TABLE IF NOT EXISTS cms_pages (
        slug TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        subtitle TEXT DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_by INTEGER
    )");

    // ====== SEO & BRANDING SETTINGS ======
    $db->exec("CREATE TABLE IF NOT EXISTS seo_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )");

    // ====== NOTIFICATIONS SYSTEM ======
    // Keep JSON file approach (consistent with the rest of the codebase)
    // Schema is defined in the notification helper functions
}

function logSecurityEvent($type, $ip, $endpoint = '', $details = '', $userInfo = '') {
    $db = getDB();
    $stmt = $db->prepare("INSERT INTO security_log (event_type, ip, endpoint, details, user_info) VALUES (:type, :ip, :endpoint, :details, :user_info)");
    $stmt->bindValue(':type', $type, SQLITE3_TEXT);
    $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
    $stmt->bindValue(':endpoint', $endpoint, SQLITE3_TEXT);
    $stmt->bindValue(':details', $details, SQLITE3_TEXT);
    $stmt->bindValue(':user_info', $userInfo, SQLITE3_TEXT);
    $stmt->execute();
}

function hashIP($ip) {
    // Normalize IPv6 to lowercase for consistent hashing
    $normalized = strtolower(trim($ip));
    return hash('sha256', 'ANALYTICS_HALAL_MAP_v1_' . $normalized);
}

function isIPExcluded($ip) {
    $db = getDB();
    $normalized = strtolower(trim($ip));
    $ipHash = hashIP($normalized);
    // Check raw IP match (new records store original IP in `ip` column)
    $stmt = $db->prepare("SELECT id FROM excluded_ips WHERE ip = :ip");
    $stmt->bindValue(':ip', $normalized, SQLITE3_TEXT);
    if ($stmt->execute()->fetchArray()) return true;
    // Check hashed IP match (legacy and new records store hash in `ip_hash`)
    $stmt2 = $db->prepare("SELECT id FROM excluded_ips WHERE ip_hash = :hash");
    $stmt2->bindValue(':hash', $ipHash, SQLITE3_TEXT);
    if ($stmt2->execute()->fetchArray()) return true;
    // Fallback: check legacy records where `ip` column still has the hash
    $stmt3 = $db->prepare("SELECT id FROM excluded_ips WHERE ip = :hash2 AND ip_hash = ''");
    $stmt3->bindValue(':hash2', $ipHash, SQLITE3_TEXT);
    return (bool)$stmt3->execute()->fetchArray();
}

function getClientIP() {
    // REMOTE_ADDR is the authoritative source; X-Forwarded-For is untrusted by default.
    if (!empty($_SERVER['REMOTE_ADDR'])) {
        return $_SERVER['REMOTE_ADDR'];
    }
    // Fallback chain for CLI/proxy environments — no trust assumptions.
    $fallbacks = ['HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'HTTP_CLIENT_IP'];
    foreach ($fallbacks as $h) {
        if (!empty($_SERVER[$h])) {
            $ips = explode(',', $_SERVER[$h]);
            return trim($ips[0]);
        }
    }
    return '0.0.0.0';
}

function computeIdentityHash($deviceFingerprint) {
    $ip = getClientIP();
    return hash('sha256', IDENTITY_SALT . $ip . $deviceFingerprint);
}

function isIPBlocked($ip) {
    $db = getDB();
    $stmt = $db->prepare("SELECT id FROM blocked_ips WHERE ip = :ip AND expires_at > datetime('now')");
    $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
    return (bool)$stmt->execute()->fetchArray();
}

function checkBruteForce($ip) {
    $db = getDB();
    $stmt = $db->prepare("SELECT COUNT(*) as cnt FROM login_attempts WHERE ip = :ip AND success = 0 AND created_at > datetime('now', '-" . LOGIN_BLOCK_MINUTES . " minutes')");
    $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
    $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    return (int)$row['cnt'] >= MAX_LOGIN_ATTEMPTS;
}

function cleanupExpiredBlocks() {
    $db = getDB();
    $db->exec("DELETE FROM blocked_ips WHERE expires_at <= datetime('now')");
    $db->exec("DELETE FROM sessions WHERE expires_at <= datetime('now')");
}

function checkIPAllowlist() {
    if (!ALLOWLIST_ENABLED) return true;
    $ip = getClientIP();
    if (in_array($ip, ALLOWED_IPS, true)) return true;
    logSecurityEvent('ip_not_allowed', $ip, $_SERVER['REQUEST_URI'] ?? '', 'IP not in allowlist');
    return false;
}

function jsonResponse($data, $code = 200) {
    while (ob_get_level()) ob_end_clean();
    if (!headers_sent()) {
        http_response_code($code);
        header('Content-Type: application/json');
    }
    echo json_encode($data);
    exit;
}

function requireMethod($method) {
    if ($_SERVER['REQUEST_METHOD'] !== $method) {
        jsonResponse(['error' => 'Method not allowed'], 405);
    }
}

function getJsonInput() {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input) jsonResponse(['error' => 'Invalid JSON'], 400);
    return $input;
}

function getSessionUser() {
    $headers = getallheaders();
    $token = $headers['X-Session-Token'] ?? $headers['x-session-token'] ?? $_COOKIE['session_token'] ?? null;
    if ($token) {
        $db = getDB();
        $stmt = $db->prepare("SELECT s.user_id, s.ip, u.username, u.role_id, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = :token AND s.expires_at > datetime('now')");
        $stmt->bindValue(':token', $token, SQLITE3_TEXT);
        $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        if ($row) {
            if ($row['ip'] !== getClientIP()) {
                $stmt2 = $db->prepare("DELETE FROM sessions WHERE token = :token");
                $stmt2->bindValue(':token', $token, SQLITE3_TEXT);
                $stmt2->execute();
                logSecurityEvent('session_ip_change', getClientIP(), '', 'Session invalidated due to IP mismatch', $row['username']);
                return null;
            }
            return $row;
        }
    }

    // Fallback to PHP session-based auth (business user)
    secureSessionStart();
    if (!empty($_SESSION['user_logged_in']) && !empty($_SESSION['user_id'])) {
        $role = $_SESSION['user_role'] ?? 'business';
        $roleId = $role === 'admin' ? 1 : ($role === 'moderator' ? 2 : 3);
        return [
            'id' => $_SESSION['user_id'],
            'user_id' => $_SESSION['user_id'],
            'ip' => getClientIP(),
            'username' => $_SESSION['user_username'] ?? $_SESSION['user_name'] ?? '',
            'role_id' => $roleId,
            'role' => $role
        ];
    }

    return checkOldAdminSession();
}

/**
 * Ensure the currently logged-in admin (via PHP session) has a 
 * corresponding record in the SQLite users table with the proper role.
 * Returns the SQLite user record or null.
 */
function ensureAdminInSqlite() {
    if (empty($_SESSION['admin_logged_in']) || empty($_SESSION['admin_username'])) {
        return null;
    }
    $username = $_SESSION['admin_username'];
    $db = getDB();
    
    // Try to find existing admin record
    $stmt = $db->prepare("SELECT id, username, role_id, role FROM users WHERE username = :u AND (role_id = 1 OR role = 'admin')");
    $stmt->bindValue(':u', $username, SQLITE3_TEXT);
    $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    if ($row) {
        return $row + ['role_id' => $row['role_id'] ?? ROLE_ADMIN];
    }
    
    // Not found — create one
    $stmt2 = $db->prepare("INSERT OR IGNORE INTO users (username, password_hash, role_id, role, created_at) VALUES (:u, '', 1, 'admin', datetime('now'))");
    $stmt2->bindValue(':u', $username, SQLITE3_TEXT);
    $stmt2->execute();
    
    // Fetch the newly created record
    $stmt3 = $db->prepare("SELECT id, username, role_id, role FROM users WHERE username = :u");
    $stmt3->bindValue(':u', $username, SQLITE3_TEXT);
    $row = $stmt3->execute()->fetchArray(SQLITE3_ASSOC);
    return $row ? $row + ['role_id' => $row['role_id'] ?? ROLE_ADMIN] : null;
}

function checkOldAdminSession() {
    if (!empty($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true) {
        $user = ensureAdminInSqlite();
        if ($user) return $user;
        return [
            'id' => 0,
            'username' => $_SESSION['admin_username'] ?? 'admin',
            'role_id' => ROLE_ADMIN,
            'role' => 'admin'
        ];
    }
    return null;
}

function requireAuth($minRole = 'viewer') {
    if (!checkIPAllowlist()) {
        jsonResponse(['error' => 'Access denied: IP not authorized'], 403);
    }
    $user = getSessionUser();
    if (!$user) jsonResponse(['error' => 'Unauthorized'], 401);

    // Check using role_id (new system) with fallback to old 'role' text
    $roleId = isset($user['role_id']) ? (int)$user['role_id'] : null;
    $roleText = $user['role'] ?? '';

    $roleHierarchy = [
        'normal_user' => 0, 'viewer' => 0,
        'business_user' => 1,
        'admin' => 2,
    ];

    $userLevel = $roleId !== null
        ? ($roleId === ROLE_ADMIN ? 2 : ($roleId === ROLE_BUSINESS_USER ? 1 : 0))
        : ($roleHierarchy[$roleText] ?? 0);

    $requiredLevel = $roleHierarchy[$minRole] ?? 0;

    if ($userLevel < $requiredLevel) {
        logSecurityEvent('unauthorized_access', getClientIP(), $_SERVER['REQUEST_URI'] ?? '', 'Insufficient role: ' . ($roleText ?: 'role_id=' . $roleId) . ' needed: ' . $minRole, $user['username']);
        jsonResponse(['error' => 'Forbidden'], 403);
    }

    return $user;
}

// ====== ROLE-BASED ACCESS CONSTANTS ======
// Matches the `roles` SQLite table: id 1=admin, 2=business_user, 3=normal_user
define('ROLE_ADMIN', 1);
define('ROLE_BUSINESS_USER', 2);
define('ROLE_NORMAL_USER', 3);

/**
 * Check if the given user (from getSessionUser()) has the admin role.
 * Usage: $user = getSessionUser(); if (isAdmin($user)) { ... }
 */
function isAdminRole($user) {
    return $user && isset($user['role_id']) && (int)$user['role_id'] === ROLE_ADMIN;
}

/**
 * Check if the given user is a normal_user (limited read-only access).
 */
function isNormalUser($user) {
    return $user && isset($user['role_id']) && (int)$user['role_id'] === ROLE_NORMAL_USER;
}

/**
 * Check whether a user is linked to a specific business in user_businesses
 * with any role (owner, manager, staff). Returns false if no link exists.
 */
function canManageBusiness($userId, $businessId) {
    $db = getDB();
    $stmt = $db->prepare(
        "SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid"
    );
    $stmt->bindValue(':uid', $userId, SQLITE3_INTEGER);
    $stmt->bindValue(':bid', $businessId, SQLITE3_TEXT);
    return (bool)$stmt->execute()->fetchArray();
}

// ====== CENTRALIZED AUTH MIDDLEWARE ======

function getJsonBody() {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) jsonResponse(['error' => 'Invalid JSON body'], 400);
    return $input;
}

// Backward-compatible auth helpers (replace individual isAdmin/isUser in each file)
function isAdmin() {
    secureSessionStart();
    return !empty($_SESSION['admin_logged_in']);
}

function isUser() {
    secureSessionStart();
    return !empty($_SESSION['user_logged_in']) || !empty($_SESSION['admin_logged_in']);
}

// CSRF token management
function generateCsrfToken() {
    secureSessionStart();
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function validateCsrfToken($token) {
    secureSessionStart();
    if (empty($_SESSION['csrf_token'])) return false;
    return hash_equals($_SESSION['csrf_token'], $token);
}

function requireCsrf() {
    $headers = getallheaders();
    $token = $headers['X-CSRF-Token'] ?? $headers['X-Csrf-Token'] ?? $headers['x-csrf-token'] ?? ($_POST['csrf_token'] ?? '');
    if (!validateCsrfToken($token)) {
        logSecurityEvent('csrf_failure', getClientIP(), $_SERVER['REQUEST_URI'] ?? '', 'Invalid or missing CSRF token');
        jsonResponse(['error' => 'Invalid CSRF token'], 403);
    }
}

// Safe MIME type detection with fallback when fileinfo extension is missing
function detectMimeType($filePath) {
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = finfo_file($finfo, $filePath);
        finfo_close($finfo);
        return $mime;
    }
    if (function_exists('mime_content_type')) {
        return mime_content_type($filePath);
    }
    if (function_exists('getimagesize')) {
        $info = getimagesize($filePath);
        return $info['mime'] ?? 'application/octet-stream';
    }
    // Last resort: guess from extension
    $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
    $map = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
            'gif' => 'image/gif', 'webp' => 'image/webp', 'pdf' => 'application/pdf'];
    return $map[$ext] ?? 'application/octet-stream';
}

function requireAdmin() {
    secureSessionStart();
    if (empty($_SESSION['admin_logged_in'])) {
        // Try token-based auth
        return requireAuth('admin');
    }
    return true;
}

function requireUser() {
    secureSessionStart();
    if (!empty($_SESSION['user_logged_in'])) return true;
    // Try token-based auth
    $user = getSessionUser();
    if (!$user) jsonResponse(['error' => 'Authentication required'], 401);
    return $user;
}

function sanitizeString($str, $maxLen = 1000) {
    if ($maxLen > 0) $str = (function_exists('mb_substr') ? mb_substr($str, 0, $maxLen) : substr($str, 0, $maxLen));
    return htmlspecialchars(strip_tags(trim($str)), ENT_QUOTES, 'UTF-8');
}

// Rate limiting: check if an IP/action combo exceeds max attempts in the time window
function checkRateLimit($action, $maxAttempts = 10, $windowMinutes = 1) {
    $ip = getClientIP();
    $db = getDB();
    $stmt = $db->prepare(
        "SELECT COUNT(*) as cnt FROM security_log WHERE event_type = :action AND ip = :ip AND created_at > datetime('now', :window)"
    );
    $stmt->bindValue(':action', 'rate_limit_' . $action, SQLITE3_TEXT);
    $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
    $stmt->bindValue(':window', '-' . (int)$windowMinutes . ' minutes', SQLITE3_TEXT);
    $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    return (int)$row['cnt'] < $maxAttempts;
}

function enforceRateLimit($action, $maxAttempts = 10, $windowMinutes = 1) {
    $ip = getClientIP();
    if (!checkRateLimit($action, $maxAttempts, $windowMinutes)) {
        logSecurityEvent('rate_limit_exceeded', $ip, $_SERVER['REQUEST_URI'] ?? '', "Rate limit exceeded for action: $action", '');
        jsonResponse(['error' => 'Too many requests. Please try again later.'], 429);
    }
    // Log this attempt
    $db = getDB();
    $stmt = $db->prepare("INSERT INTO security_log (event_type, ip, endpoint, details) VALUES (:action, :ip, :endpoint, '')");
    $stmt->bindValue(':action', 'rate_limit_' . $action, SQLITE3_TEXT);
    $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
    $stmt->bindValue(':endpoint', $_SERVER['REQUEST_URI'] ?? '', SQLITE3_TEXT);
    $stmt->execute();
}

function validateEmail($email) {
    return filter_var(trim($email), FILTER_VALIDATE_EMAIL);
}

function validateUrl($url) {
    return filter_var(trim($url), FILTER_VALIDATE_URL);
}

function loadJsonFile($filePath) {
    if (!file_exists($filePath)) return [];
    $fh = @fopen($filePath, 'r');
    if (!$fh) return [];
    flock($fh, LOCK_SH);
    $content = stream_get_contents($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    $data = json_decode($content, true);
    return is_array($data) ? $data : [];
}

function saveJsonFile($filePath, $data) {
    $dir = dirname($filePath);
    if (!is_dir($dir)) {
        if (!@mkdir($dir, 0755, true)) {
            throw new RuntimeException("Cannot create directory: $dir");
        }
    }
    $fh = @fopen($filePath, 'c');
    if (!$fh) {
        throw new RuntimeException("Cannot open file for writing: $filePath");
    }
    flock($fh, LOCK_EX);
    ftruncate($fh, 0);
    $encoded = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($encoded === false) {
        flock($fh, LOCK_UN);
        fclose($fh);
        throw new RuntimeException('Failed to encode data as JSON');
    }
    fwrite($fh, $encoded);
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return true;
}

// ====== NOTIFICATION HELPER FUNCTIONS ======

function loadNotifs() {
    return loadJsonFile(DATA_DIR . '/notifications.json');
}

function saveNotifs($items) {
    saveJsonFile(DATA_DIR . '/notifications.json', $items);
}

function createNotification($userId, $type, $title, $message, $relatedId = '', $priority = 'medium', $category = 'system', $senderId = '', $entityType = '', $actionUrl = '') {
    $all = loadNotifs();
    $all[] = [
        'id' => 'notif_' . time() . '_' . bin2hex(random_bytes(4)),
        'user_id' => $userId,
        'sender_id' => $senderId,
        'type' => $type,
        'title' => $title,
        'message' => $message,
        'entity_type' => $entityType,
        'entity_id' => $relatedId,
        'action_url' => $actionUrl,
        'priority' => $priority,
        'category' => $category,
        'read' => false,
        'created_at' => date('c')
    ];
    saveNotifs($all);
    return true;
}

function notifyAdmins($type, $title, $message, $relatedId = '', $priority = 'medium', $category = 'system', $senderId = '', $actionUrl = '') {
    $notified = [];
    $adminFile = DATA_DIR . '/admin.json';
    if (file_exists($adminFile)) {
        $adminsJson = loadJsonFile($adminFile);
        foreach ($adminsJson as $a) {
            if (!empty($a['id']) && !isset($notified[$a['id']])) {
                createNotification($a['id'], $type, $title, $message, $relatedId, $priority, $category, $senderId, 'admin', $actionUrl);
                $notified[$a['id']] = true;
            }
        }
    }
}

function notifyBusinessOwner($businessId, $type, $title, $message, $relatedId = '', $priority = 'medium', $category = 'business', $senderId = '', $actionUrl = '') {
    $userBiz = loadJsonFile(DATA_DIR . '/user-businesses.json');
    foreach ($userBiz as $b) {
        if (($b['id'] ?? '') === $businessId && !empty($b['user_id'])) {
            createNotification($b['user_id'], $type, $title, $message, $relatedId, $priority, $category, $senderId, 'business', $actionUrl);
            return true;
        }
    }
    return false;
}

// Send security headers once per request
static $securityHeadersSent = false;
if (!$securityHeadersSent) {
    $securityHeadersSent = true;
    sendSecurityHeaders();
}

