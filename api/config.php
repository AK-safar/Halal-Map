<?php
define('DATA_DIR', __DIR__ . '/../data');
define('DB_PATH', DATA_DIR . '/halal-map.db');
define('IDENTITY_SALT', getenv('IDENTITY_SALT') ?: '2f5d8e5ff5708ea84dc14b492395a4b9f0aa8a622642df2d7f64517046b45bb9');
define('SESSION_TTL', 3600);
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOGIN_BLOCK_MINUTES', 15);
define('BLOCKED_IPS_CLEANUP_MINUTES', 60);

define('SYSADMIN_USERNAME', 'sysadmin');

// Google OAuth
define('GOOGLE_CLIENT_ID', '');

define('ALLOWLIST_ENABLED', false);
define('ALLOWED_IPS', [
]);

// ====== SECURE SESSION START ======
function secureSessionStart() {
    if (session_status() === PHP_SESSION_ACTIVE) return;

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https')
        || (!empty($_SERVER['SERVER_PORT']) && $_SERVER['SERVER_PORT'] == 443);

    session_set_cookie_params([
        'lifetime' => SESSION_TTL,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    session_start();

    // Regenerate session ID periodically to prevent fixation
    if (empty($_SESSION['_created'])) {
        $_SESSION['_created'] = time();
    } else if (time() - $_SESSION['_created'] > SESSION_TTL) {
        session_regenerate_id(true);
        $_SESSION['_created'] = time();
    }
}

// ====== SECURITY HEADERS ======
function sendSecurityHeaders() {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');

    // HSTS — only when HTTPS is active
    if ($isHttps) {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains; preload');
    }

    header('X-Frame-Options: SAMEORIGIN');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: geolocation=(self "https://*.akramsafar.de"), microphone=(), camera=(), payment=()');

    // Content-Security-Policy
    $nonce = '';
    if (session_status() !== PHP_SESSION_ACTIVE) {
        secureSessionStart();
    }
    if (empty($_SESSION['_csp_nonce'])) {
        $_SESSION['_csp_nonce'] = bin2hex(random_bytes(16));
    }
    $nonce = $_SESSION['_csp_nonce'];

    $csp = "default-src 'self'; "
        . "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.tile.openstreetmap.org https://unpkg.com https://cdn.jsdelivr.net https://cdn.tailwindcss.com; "
        . "style-src 'self' 'unsafe-inline' https://*.googleapis.com https://cdn.jsdelivr.net https://cdn.tailwindcss.com https://unpkg.com; "
        . "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.googleapis.com https://*.gstatic.com https://*.google.com https://unpkg.com https://*.cartocdn.com https://i.ytimg.com; "
        . "font-src 'self' https://*.gstatic.com; "
        . "connect-src 'self' https://*.googleapis.com https://*.tile.openstreetmap.org https://nominatim.openstreetmap.org https://*.cartocdn.com https://api.aladhan.com https://ipinfo.io https://wttr.in https://unpkg.com https://router.project-osrm.org; "
        . "worker-src 'self' blob:; "
        . "frame-src 'self' https://*.google.com https://www.youtube.com https://www.youtube-nocookie.com; "
        . "media-src 'self' blob: data:; "
        . "object-src 'none'; "
        . "base-uri 'self'; "
        . "form-action 'self'";

    // Note: app uses many inline scripts, so 'unsafe-inline'/'unsafe-eval' are still needed.
    // Future work: migrate to nonce-based strict CSP.
    header("Content-Security-Policy: $csp");
}

if (!defined('SECURITY_HEADERS_SENT')) {
    sendSecurityHeaders();
    define('SECURITY_HEADERS_SENT', true);
}
