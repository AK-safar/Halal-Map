<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
require_once __DIR__ . "/config.php";
secureSessionStart();
header('Content-Type: application/json');

/**
 * Google Sign-In / Google OAuth Authentication
 * 
 * Flow:
 * 1. Frontend shows "Sign in with Google" button
 * 2. User clicks, Google OAuth popup appears
 * 3. Frontend receives ID token from Google
 * 4. Frontend POSTs token to this endpoint
 * 5. This endpoint verifies the token with Google
 * 6. Creates or finds user in users.json + SQLite
 * 7. Sets PHP session
 * 8. Returns user data + role
 */

$dataDir = __DIR__ . '/../data';
$usersFile = $dataDir . '/users.json';
if (!file_exists($usersFile)) file_put_contents($usersFile, json_encode([]), LOCK_EX);

function loadUsers() { global $usersFile; return loadJsonFile($usersFile); }
function saveUsers($u) { global $usersFile; saveJsonFile($usersFile, $u); }

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

requireCsrf();

$idToken = $input['id_token'] ?? '';
$requestedRole = $input['role'] ?? 'normal_user'; // normal_user, business_user
$action = $_GET['action'] ?? '';

// Verify ID token with Google's tokeninfo endpoint
$verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($idToken);
$ch = curl_init($verifyUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_SSL_VERIFYPEER => true,
]);
$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($httpCode !== 200 || !$response) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid Google token']);
    exit;
}

$payload = json_decode($response, true);
if (!$payload || !isset($payload['email'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid token payload']);
    exit;
}

// Verify the audience (client ID) matches our app
$clientId = defined('GOOGLE_CLIENT_ID') ? GOOGLE_CLIENT_ID : '';
if ($clientId && ($payload['aud'] ?? '') !== $clientId) {
    http_response_code(401);
    echo json_encode(['error' => 'Token audience mismatch']);
    exit;
}

$googleEmail = $payload['email'];
$googleName = $payload['name'] ?? $payload['email'];
$googleSub = $payload['sub'] ?? '';
$googlePicture = $payload['picture'] ?? '';

// Allowed email domains for admin auto-promotion
$adminDomains = [];
$adminEmails = [];
$adminFile = $dataDir . '/admin.json';
if (file_exists($adminFile)) {
    $adminList = loadJsonFile($adminFile);
    if (is_array($adminList)) {
        foreach ($adminList as $a) {
            if (!empty($a['email'])) $adminEmails[] = strtolower(trim($a['email']));
        }
    }
}

// Find or create user
$users = loadUsers();
$existingUser = null;
foreach ($users as &$u) {
    if (strtolower($u['email'] ?? '') === strtolower($googleEmail)) {
        $existingUser = &$u;
        break;
    }
}

// Split Google name into first/last
$nameParts = explode(' ', $googleName, 2);
$googleFirstName = $nameParts[0] ?? '';
$googleLastName = $nameParts[1] ?? '';
$baseUsername = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', explode('@', $googleEmail)[0]));

if ($existingUser) {
    // Update existing user with Google info
    $existingUser['google_id'] = $googleSub;
    $existingUser['google_picture'] = $googlePicture;
    $existingUser['name'] = $existingUser['name'] ?: $googleName;
    if (empty($existingUser['first_name'])) $existingUser['first_name'] = $googleFirstName;
    if (empty($existingUser['last_name'])) $existingUser['last_name'] = $googleLastName;
    if (empty($existingUser['display_name'])) $existingUser['display_name'] = $googleName;
    if (empty($existingUser['username'])) {
        $existingUser['username'] = $baseUsername;
    }
    $existingUser['email_verified'] = true;
    $existingUser['updated_at'] = date('c');
    $userId = $existingUser['id'];
    $userRole = $existingUser['role'] ?? 'normal_user';
} else {
    // Create new user
    $userId = 'user_' . time() . '_' . bin2hex(random_bytes(4));
    $userRole = $requestedRole;
    
    // Auto-promote to admin if email matches admin.json
    if (in_array(strtolower($googleEmail), $adminEmails)) {
        $userRole = 'admin';
    }
    
    $newUser = [
        'id' => $userId,
        'first_name' => $googleFirstName,
        'last_name' => $googleLastName,
        'name' => $googleName,
        'display_name' => $googleName,
        'username' => $baseUsername,
        'email' => $googleEmail,
        'password_hash' => '',
        'role' => $userRole,
        'avatar' => $googlePicture,
        'phone' => '',
        'company' => '',
        'bio' => '',
        'website' => '',
        'location' => '',
        'google_id' => $googleSub,
        'google_picture' => $googlePicture,
        'email_verified' => true,
        'status' => 'active',
        'created_at' => date('c'),
        'updated_at' => date('c'),
    ];
    $users[] = $newUser;
    $existingUser = &$users[count($users) - 1];
}
unset($existingUser);
saveUsers($users);

// Also ensure user exists in SQLite for token-based auth
$db = getDB();
$stmt = $db->prepare("SELECT id FROM users WHERE username = :u");
$stmt->bindValue(':u', $googleEmail, SQLITE3_TEXT);
$sqliteUser = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
if (!$sqliteUser) {
    $roleId = $userRole === 'admin' ? ROLE_ADMIN : ($userRole === 'business_user' ? ROLE_BUSINESS_USER : ROLE_NORMAL_USER);
    $stmt2 = $db->prepare("INSERT INTO users (username, password_hash, role_id, role, created_at) VALUES (:u, '', :r, :rl, datetime('now'))");
    $stmt2->bindValue(':u', $googleEmail, SQLITE3_TEXT);
    $stmt2->bindValue(':r', $roleId, SQLITE3_INTEGER);
    $stmt2->bindValue(':rl', $userRole, SQLITE3_TEXT);
    $stmt2->execute();
}

// Set PHP session
session_regenerate_id(true);
$_SESSION['user_logged_in'] = true;
$_SESSION['user_id'] = $userId;
$_SESSION['user_name'] = $googleName;
$_SESSION['user_first_name'] = $googleFirstName;
$_SESSION['user_last_name'] = $googleLastName;
$_SESSION['user_email'] = $googleEmail;
$_SESSION['user_role'] = $userRole;
$_SESSION['user_avatar'] = $googlePicture;
$_SESSION['user_username'] = $baseUsername;
$_SESSION['google_authenticated'] = true;

// If admin, also set admin session
if ($userRole === 'admin') {
    $_SESSION['admin_logged_in'] = true;
    $_SESSION['admin_username'] = $googleEmail;
    $_SESSION['admin_name'] = $googleName;
}

echo json_encode([
    'success' => true,
    'user' => [
        'id' => $userId,
        'name' => $googleName,
        'first_name' => $googleFirstName,
        'last_name' => $googleLastName,
        'display_name' => $googleName,
        'username' => $baseUsername,
        'email' => $googleEmail,
        'role' => $userRole,
        'avatar' => $googlePicture,
    ],
    'redirect' => $userRole === 'admin' ? 'admin.php' : 'dashboard.php',
]);
