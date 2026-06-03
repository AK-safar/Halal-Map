<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$usersFile = $dataDir . '/users.json';
$rawHost = $_SERVER['HTTP_HOST'] ?? 'localhost:8000';
// Validate host to prevent host header injection
if (!preg_match('/^[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?)*(\:[0-9]+)?$/', $rawHost)) {
    $rawHost = 'localhost:8000';
}
$baseUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on' ? 'https' : 'http')
  . '://' . $rawHost;

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadUsers() {
    global $usersFile;
    return loadJsonFile($usersFile);
}

function saveUsers($users) {
    global $usersFile;
    saveJsonFile($usersFile, $users);
}

// Load admin list from admin.json (normalized to indexed array)
function loadAdmins() {
    $adminFile = __DIR__ . '/../data/admin.json';
    $data = loadJsonFile($adminFile);
    if (!is_array($data)) return [];
    $keys = array_keys($data);
    if ($keys !== range(0, count($data) - 1)) $data = [$data];
    return $data;
}

function saveAdmins($data) {
    $adminFile = __DIR__ . '/../data/admin.json';
    saveJsonFile($adminFile, $data);
}

// Find a user by ID across users.json and admin.json
// Returns ['source' => 'users'|'admin', 'data' => &array] or null
function findProfileById($userId) {
    $users = loadUsers();
    foreach ($users as $i => $u) {
        if (($u['id'] ?? '') === $userId) {
            return ['source' => 'users', 'data' => &$users[$i], 'index' => $i, 'list' => &$users];
        }
    }
    unset($u);
    $admins = loadAdmins();
    foreach ($admins as $i => $a) {
        if (($a['id'] ?? '') === $userId) {
            return ['source' => 'admin', 'data' => &$admins[$i], 'index' => $i, 'list' => &$admins];
        }
    }
    unset($a);
    return null;
}

function saveProfile($record) {
    if ($record['source'] === 'users') {
        saveUsers($record['list']);
    } else {
        saveAdmins($record['list']);
    }
}

function getUserSession() {
    if (!isUser()) return null;
    $fullName = $_SESSION['user_name'] ?? '';
    return [
        'id' => $_SESSION['user_id'],
        'name' => $fullName,
        'first_name' => $_SESSION['user_first_name'] ?? '',
        'last_name' => $_SESSION['user_last_name'] ?? '',
        'email' => $_SESSION['user_email'],
        'role' => $_SESSION['user_role'] ?? 'business',
        'avatar' => $_SESSION['user_avatar'] ?? '',
        'display_name' => $fullName,
        'username' => $_SESSION['user_username'] ?? ''
    ];
}

function sendVerificationEmail($email, $name, $token) {
    global $baseUrl;
    $link = $baseUrl . '/verify.php?token=' . urlencode($token);
    $subject = 'Verify your email – Halal Map';
    $message = "Hallo $name,\n\n"
        . "Please verify your email address by clicking the link below:\n\n"
        . "$link\n\n"
        . "This link expires in 24 hours.\n\n"
        . "If you did not register, please ignore this email.\n\n"
        . "– Halal Map Team";
    $headers = 'From: noreply@halal-map.de' . "\r\n"
        . 'Reply-To: noreply@halal-map.de' . "\r\n"
        . 'X-Mailer: PHP/' . phpversion();

    // Try mail(), but if it fails, just log
    $sent = @mail($email, $subject, $message, $headers);
    if (!$sent) {
        error_log("Verification email could not be sent to $email. Token: $token");
    }
    return $sent;
}

$mediaDir = __DIR__ . '/../media';
$avatarDir = $mediaDir . '/avatars';
if (!is_dir($avatarDir)) mkdir($avatarDir, 0755, true);

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// === GET /api/users.php?action=check-username — check username availability ===
if ($method === 'GET' && $action === 'check-username') {
    $username = trim($_GET['username'] ?? '');
    if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $username)) {
        jsonResponse(['available' => false, 'error' => '3-30 chars, letters, numbers, underscores only']);
    }
    $currentId = $_SESSION['user_id'] ?? '';
    // Check users.json
    $users = loadUsers();
    foreach ($users as $u) {
        if (($u['username'] ?? '') === $username && ($u['id'] ?? '') !== $currentId) {
            jsonResponse(['available' => false, 'error' => 'Username taken']);
        }
    }
    // Check admin.json
    $admins = loadAdmins();
    foreach ($admins as $a) {
        if (($a['username'] ?? '') === $username && ($a['id'] ?? '') !== $currentId) {
            jsonResponse(['available' => false, 'error' => 'Username taken']);
        }
    }
    jsonResponse(['available' => true]);
}

// === GET /api/users.php?action=me — get current user profile ===
if ($method === 'GET' && $action === 'me') {
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }
    $record = findProfileById($_SESSION['user_id'] ?? '');
    if ($record) {
        $u = $record['data'];
        unset($u['password_hash'], $u['verify_token'], $u['verify_expires']);
        if (!isset($u['username'])) $u['username'] = '';
        if (!isset($u['display_name'])) $u['display_name'] = $u['name'] ?? '';
        if (!isset($u['first_name'])) $u['first_name'] = '';
        if (!isset($u['last_name'])) $u['last_name'] = '';
        if (!isset($u['bio'])) $u['bio'] = '';
        if (!isset($u['website'])) $u['website'] = '';
        if (!isset($u['location'])) $u['location'] = '';
        if (!isset($u['phone'])) $u['phone'] = '';
        if (!isset($u['company'])) $u['company'] = '';
        if (!isset($u['avatar'])) $u['avatar'] = $_SESSION['user_avatar'] ?? '';
        echo json_encode(['user' => $u]);
        exit;
    }
    http_response_code(404);
    echo json_encode(['error' => 'User not found']);
    exit;
}

// === GET /api/users.php?action=check — check session ===
if ($method === 'GET' && $action === 'check') {
    $csrf = generateCsrfToken();
    if (isUser()) {
        echo json_encode(['authenticated' => true, 'user' => getUserSession(), 'csrf_token' => $csrf]);
    } else {
        echo json_encode(['authenticated' => false, 'csrf_token' => $csrf]);
    }
    exit;
}

// === GET /api/users.php?action=logout ===
if ($method === 'GET' && $action === 'logout') {
    $_SESSION['user_logged_in'] = false;
    unset($_SESSION['user_id'], $_SESSION['user_name'], $_SESSION['user_email']);
    echo json_encode(['success' => true]);
    exit;
}

// === GET /api/users.php?action=list — list all users (admin only) ===
if ($method === 'GET' && $action === 'list') {
    if (!isAdmin()) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $users = loadUsers();
    foreach ($users as &$u) {
        unset($u['password_hash'], $u['verify_token'], $u['verify_expires']);
    }
    unset($u);
    echo json_encode($users);
    exit;
}

// === GET /api/users.php?action=verify — verify email via token ===
if ($method === 'GET' && $action === 'verify') {
    $token = trim($_GET['token'] ?? '');
    if (empty($token)) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing verification token']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    foreach ($users as &$u) {
        if (($u['verify_token'] ?? '') === $token) {
            $expires = strtotime($u['verify_expires'] ?? '');
            if ($expires > time()) {
                $u['email_verified'] = true;
                $u['status'] = 'active';
                unset($u['verify_token'], $u['verify_expires']);
                $found = true;
            } else {
                http_response_code(400);
                echo json_encode(['error' => 'Verification link has expired. Request a new one.', 'expired' => true, 'email' => $u['email']]);
                exit;
            }
            break;
        }
    }
    unset($u);

    if (!$found) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid verification token']);
        exit;
    }

    saveUsers($users);
    echo json_encode(['success' => true, 'message' => 'Email verified! You can now sign in.']);
    exit;
}

// === POST /api/users.php?action=register ===
if ($method === 'POST' && $action === 'register') {
    requireCsrf();
    enforceRateLimit('user_register', 3, 60);
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $firstName = trim($input['first_name'] ?? '');
    $lastName = trim($input['last_name'] ?? '');
    $name = trim($input['name'] ?? '');
    // Build full name from first+last if given, fall back to legacy name field
    if ($firstName || $lastName) {
        $name = trim($firstName . ' ' . $lastName);
    }
    $email = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';
    $phone = trim($input['phone'] ?? '');
    $company = trim($input['company'] ?? '');
    $role = trim($input['role'] ?? 'business');

    if (empty($name) || empty($email) || empty($password)) {
        http_response_code(400);
        echo json_encode(['error' => 'Name, email, and password required']);
        exit;
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid email']);
        exit;
    }
    if (strlen($password) < 6) {
        http_response_code(400);
        echo json_encode(['error' => 'Password must be at least 6 characters']);
        exit;
    }

    $users = loadUsers();
    foreach ($users as $u) {
        if (strtolower($u['email'] ?? '') === strtolower($email)) {
            http_response_code(409);
            echo json_encode(['error' => 'Email already registered']);
            exit;
        }
    }

    $token = bin2hex(random_bytes(32));
    $username = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', explode('@', $email)[0]));
    // Ensure unique username
    $existingUsers = loadUsers();
    $baseUsername = $username;
    $suffix = 1;
    while (true) {
        $found = false;
        foreach ($existingUsers as $eu) {
            if (($eu['username'] ?? '') === $username) { $found = true; break; }
        }
        if (!$found) break;
        $username = $baseUsername . '_' . $suffix;
        $suffix++;
    }

    $user = [
        'id' => 'user_' . time() . '_' . bin2hex(random_bytes(4)),
        'first_name' => $firstName,
        'last_name' => $lastName,
        'name' => $name,
        'display_name' => $name,
        'username' => $username,
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_BCRYPT),
        'phone' => $phone,
        'company' => $company,
        'role' => $role,
        'bio' => '',
        'website' => '',
        'location' => '',
        'email_verified' => false,
        'verify_token' => $token,
        'verify_expires' => date('c', time() + 86400),
        'status' => 'inactive',
        'created_at' => date('c')
    ];

    $users[] = $user;
    saveUsers($users);

    $sent = sendVerificationEmail($email, $name, $token);

    echo json_encode(['success' => true, 'message' => 'Registration successful. Check your email to verify your account.',
        'email' => $email, 'verification_link' => $baseUrl . '/verify.php?token=' . urlencode($token)]);
    exit;
}

// === POST /api/users.php?action=resend-verification ===
if ($method === 'POST' && $action === 'resend-verification') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $email = trim($input['email'] ?? '');

    if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid email required']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    $userName = '';
    foreach ($users as &$u) {
        if (strtolower($u['email'] ?? '') === strtolower($email)) {
            if (!empty($u['email_verified'])) {
                http_response_code(400);
                echo json_encode(['error' => 'Email is already verified']);
                exit;
            }
            $token = bin2hex(random_bytes(32));
            $u['verify_token'] = $token;
            $u['verify_expires'] = date('c', time() + 86400);
            $userName = $u['name'] ?? '';
            $found = true;
            break;
        }
    }
    unset($u);

    if (!$found) {
        echo json_encode(['success' => true, 'message' => 'If the email exists, a verification link has been sent.']);
        exit;
    }

    saveUsers($users);
    sendVerificationEmail($email, $userName, $token);
    echo json_encode(['success' => true, 'message' => 'Verification email sent.',
        'verification_link' => $baseUrl . '/verify.php?token=' . urlencode($token)]);
    exit;
}

// === POST /api/users.php?action=login ===
if ($method === 'POST' && $action === 'login') {
    requireCsrf();
    enforceRateLimit('user_login', 5, 15);
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $email = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';

    if (empty($email) || empty($password)) {
        http_response_code(400);
        echo json_encode(['error' => 'Email and password required']);
        exit;
    }

    $users = loadUsers();
    $found = null;
    foreach ($users as $u) {
        if (strtolower($u['email'] ?? '') === strtolower($email)) {
            if (password_verify($password, $u['password_hash'] ?? '')) {
                $found = $u;
                break;
            }
        }
    }

    if (!$found) {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid email or password']);
        exit;
    }

    if (empty($found['email_verified'])) {
        http_response_code(403);
        echo json_encode(['error' => 'Please verify your email before signing in.',
            'email_verified' => false, 'email' => $found['email']]);
        exit;
    }

    if (($found['status'] ?? 'active') !== 'active') {
        http_response_code(403);
        echo json_encode(['error' => 'Your account has been suspended. Please contact the administrator.']);
        exit;
    }

    session_regenerate_id(true);

    $_SESSION['user_logged_in'] = true;
    $_SESSION['user_id'] = $found['id'];
    $_SESSION['user_name'] = $found['display_name'] ?? $found['name'];
    $_SESSION['user_first_name'] = $found['first_name'] ?? '';
    $_SESSION['user_last_name'] = $found['last_name'] ?? '';
    $_SESSION['user_email'] = $found['email'];
    $_SESSION['user_role'] = $found['role'] ?? 'business';
    $_SESSION['user_avatar'] = $found['avatar'] ?? '';
    $_SESSION['user_username'] = $found['username'] ?? '';

    echo json_encode(['success' => true, 'user' => [
        'id' => $found['id'], 'name' => $found['display_name'] ?? $found['name'],
        'first_name' => $found['first_name'] ?? '',
        'last_name' => $found['last_name'] ?? '',
        'email' => $found['email'],
        'role' => $found['role'] ?? 'business',
        'avatar' => $found['avatar'] ?? '',
        'username' => $found['username'] ?? '',
        'display_name' => $found['display_name'] ?? $found['name']
    ]]);
    exit;
}

// === POST /api/users.php?action=forgot — forgot password ===
if ($method === 'POST' && $action === 'forgot') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $email = trim($input['email'] ?? '');
    if (empty($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        http_response_code(400);
        echo json_encode(['error' => 'Valid email required']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    foreach ($users as &$u) {
        if (strtolower($u['email'] ?? '') === strtolower($email)) {
            $token = bin2hex(random_bytes(32));
            $u['reset_token'] = $token;
            $u['reset_expires'] = date('c', time() + 3600);
            $found = true;
            break;
        }
    }
    unset($u);

    if (!$found) {
        echo json_encode(['success' => true, 'message' => 'If the email exists, a reset link has been sent.']);
        exit;
    }

    saveUsers($users);
    echo json_encode(['success' => true, 'message' => 'If the email exists, a reset link has been sent.']);
    exit;
}

// === POST /api/users.php?action=reset — reset password with token ===
if ($method === 'POST' && $action === 'reset') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $token = trim($input['token'] ?? '');
    $password = $input['password'] ?? '';

    if (empty($token) || empty($password)) {
        http_response_code(400);
        echo json_encode(['error' => 'Token and new password required']);
        exit;
    }
    if (strlen($password) < 6) {
        http_response_code(400);
        echo json_encode(['error' => 'Password must be at least 6 characters']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    foreach ($users as &$u) {
        if (($u['reset_token'] ?? '') === $token) {
            $expires = strtotime($u['reset_expires'] ?? '');
            if ($expires > time()) {
                $u['password_hash'] = password_hash($password, PASSWORD_BCRYPT);
                unset($u['reset_token'], $u['reset_expires']);
                $found = true;
                break;
            }
        }
    }
    unset($u);

    if (!$found) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid or expired token']);
        exit;
    }

    saveUsers($users);
    echo json_encode(['success' => true, 'message' => 'Password has been reset.']);
    exit;
}

// === PUT/POST /api/users.php?action=profile — update own profile ===
if (($method === 'PUT' || $method === 'POST') && $action === 'profile') {
    try {
        requireCsrf();
        if (!isUser()) {
            jsonResponse(['error' => 'Not authenticated'], 401);
        }

        // Support both JSON and multipart/form-data
        // PHP populates $_POST/$_FILES for POST+multipart; PUT+JSON reads from php://input
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (strpos($contentType, 'multipart/form-data') !== false) {
            $input = $_POST;
        } else {
            $input = json_decode(file_get_contents('php://input'), true);
        }
        if (!is_array($input)) {
            jsonResponse(['error' => 'Invalid request'], 400);
        }

        // Handle file upload — save to media/avatars/ with relative path
        $avatarUrl = $input['avatar'] ?? '';
        $logoUrl = $input['logo'] ?? '';
        if (isset($_FILES['avatar_file']) && $_FILES['avatar_file']['error'] === UPLOAD_ERR_OK) {
            $allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
            $mime = detectMimeType($_FILES['avatar_file']['tmp_name']);
            if (!in_array($mime, $allowed)) {
                jsonResponse(['error' => 'Invalid avatar image type. Allowed: JPEG, PNG, WebP, GIF'], 400);
            }
            $ext = pathinfo($_FILES['avatar_file']['name'], PATHINFO_EXTENSION);
            $safeExt = in_array(strtolower($ext), ['jpg','jpeg','png','gif','webp']) ? strtolower($ext) : 'jpg';
            $filename = 'avatar_' . $_SESSION['user_id'] . '_' . time() . '.' . $safeExt;
            $destPath = $avatarDir . '/' . $filename;
            if (move_uploaded_file($_FILES['avatar_file']['tmp_name'], $destPath)) {
                $avatarUrl = 'media/avatars/' . $filename;
            }
        }
        if (isset($_FILES['logo_file']) && $_FILES['logo_file']['error'] === UPLOAD_ERR_OK) {
            if ($_FILES['logo_file']['size'] > 10 * 1024 * 1024) {
                jsonResponse(['error' => 'File too large. Maximum 10MB'], 400);
            }
            $allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
            $mime = detectMimeType($_FILES['logo_file']['tmp_name']);
            if (!in_array($mime, $allowed)) {
                jsonResponse(['error' => 'Invalid image type. Allowed: JPEG, PNG, WebP, GIF'], 400);
            }
            $uploadDir = __DIR__ . '/../uploads/';
            if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
            $ext = strtolower(pathinfo($_FILES['logo_file']['name'], PATHINFO_EXTENSION));
            $safeExt = in_array($ext, ['jpg','jpeg','png','gif','webp']) ? $ext : 'jpg';
            $filename = 'logo_' . $_SESSION['user_id'] . '_' . time() . '.' . $safeExt;
            move_uploaded_file($_FILES['logo_file']['tmp_name'], $uploadDir . $filename);
            $logoUrl = 'uploads/' . $filename;
        }

        // Find user in users.json or admin.json
        $record = findProfileById($_SESSION['user_id'] ?? '');
        if (!$record && !empty($_SESSION['user_email'])) {
            // Fallback: search by email across both stores
            $all = loadUsers();
            foreach ($all as $i => $u) {
                if (strtolower($u['email'] ?? '') === strtolower($_SESSION['user_email'])) {
                    $record = ['source' => 'users', 'data' => &$all[$i], 'index' => $i, 'list' => &$all];
                    $_SESSION['user_id'] = $u['id'] ?? '';
                    break;
                }
            }
            unset($u);
            if (!$record) {
                $admins = loadAdmins();
                foreach ($admins as $i => $a) {
                    if (strtolower($a['email'] ?? '') === strtolower($_SESSION['user_email'])) {
                        $record = ['source' => 'admin', 'data' => &$admins[$i], 'index' => $i, 'list' => &$admins];
                        $_SESSION['user_id'] = $a['id'] ?? '';
                        break;
                    }
                }
                unset($a);
            }
        }
        if (!$record) {
            jsonResponse(['error' => 'User not found'], 404);
        }
        $u = &$record['data'];

        if (isset($input['name'])) { $u['name'] = trim($input['name']); $_SESSION['user_name'] = $u['name']; }
        if (isset($input['first_name'])) {
            $u['first_name'] = trim($input['first_name']);
            $u['last_name'] = trim($input['last_name'] ?? $u['last_name'] ?? '');
            $u['name'] = trim($u['first_name'] . ' ' . $u['last_name']);
            $_SESSION['user_name'] = $u['name'];
            $_SESSION['user_first_name'] = $u['first_name'];
            $_SESSION['user_last_name'] = $u['last_name'];
        }
        if (isset($input['last_name']) && !isset($input['first_name'])) {
            $u['last_name'] = trim($input['last_name']);
            $u['name'] = trim(($u['first_name'] ?? '') . ' ' . $u['last_name']);
            $_SESSION['user_name'] = $u['name'];
            $_SESSION['user_last_name'] = $u['last_name'];
        }
        if (isset($input['email'])) {
            $newEmail = trim($input['email']);
            if ($newEmail !== ($u['email'] ?? '')) {
                jsonResponse(['error' => 'Email cannot be changed'], 403);
            }
        }
        if (isset($input['phone'])) $u['phone'] = trim($input['phone']);
        if (isset($input['company'])) $u['company'] = trim($input['company']);
        if ($avatarUrl !== '') { $u['avatar'] = $avatarUrl; $_SESSION['user_avatar'] = $avatarUrl; }
        if ($logoUrl !== '') $u['logo'] = $logoUrl;

        if (isset($input['display_name'])) {
            $val = trim($input['display_name']);
            $u['display_name'] = $val;
            $u['name'] = $val;
            $_SESSION['user_name'] = $val;
            if (empty($u['first_name']) && empty($u['last_name'])) {
                $parts = explode(' ', $val, 2);
                $u['first_name'] = $parts[0] ?? '';
                $u['last_name'] = $parts[1] ?? '';
                $_SESSION['user_first_name'] = $u['first_name'];
                $_SESSION['user_last_name'] = $u['last_name'];
            }
        }
        if (isset($input['username'])) {
            $val = trim($input['username']);
            if (!preg_match('/^[a-zA-Z0-9_]{3,30}$/', $val)) {
                jsonResponse(['error' => 'Username: 3-30 chars, letters, numbers, underscores'], 400);
            }
            $allUsers = loadUsers();
            foreach ($allUsers as $other) {
                if (($other['username'] ?? '') === $val && ($other['id'] ?? '') !== $record['data']['id']) {
                    jsonResponse(['error' => 'Username already taken'], 409);
                }
            }
            $allAdmins = loadAdmins();
            foreach ($allAdmins as $other) {
                if (($other['username'] ?? '') === $val && ($other['id'] ?? '') !== $record['data']['id']) {
                    jsonResponse(['error' => 'Username already taken'], 409);
                }
            }
            $u['username'] = $val;
        }
        if (isset($input['bio'])) $u['bio'] = substr(trim($input['bio']), 0, 500);
        if (isset($input['website'])) {
            $w = trim($input['website']);
            $u['website'] = $w && !preg_match('#^https?://#i', $w) ? 'https://' . $w : $w;
        }
        if (isset($input['location'])) $u['location'] = substr(trim($input['location']), 0, 200);

        if (!empty($input['new_password'])) {
            if (empty($input['current_password']) || !password_verify($input['current_password'], $u['password_hash'] ?? '')) {
                jsonResponse(['error' => 'Current password is required to set a new password'], 400);
            }
            if (strlen($input['new_password']) < 6) {
                jsonResponse(['error' => 'New password must be at least 6 characters'], 400);
            }
            $u['password_hash'] = password_hash($input['new_password'], PASSWORD_BCRYPT);
        }

        saveProfile($record);
        $_SESSION['user_avatar'] = $avatarUrl !== '' ? $avatarUrl : ($_SESSION['user_avatar'] ?? '');
        jsonResponse(['success' => true, 'avatar' => $avatarUrl, 'logo' => $logoUrl]);
    } catch (Throwable $e) {
        $errMsg = $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine();
        error_log('users.php profile error: ' . $errMsg);
        jsonResponse(['error' => 'Server error: ' . $e->getMessage()], 500);
    }
}

// === PUT /api/users.php?action=admin-update — admin update user (admin only) ===
if ($method === 'PUT' && $action === 'admin-update') {
    requireCsrf();
    if (!isAdmin()) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    foreach ($users as &$u) {
        if (($u['id'] ?? '') === $input['id']) {
            if (isset($input['status'])) $u['status'] = $input['status'];
            if (isset($input['name'])) $u['name'] = trim($input['name']);
            if (isset($input['email'])) $u['email'] = trim($input['email']);
            $found = true;
            break;
        }
    }
    unset($u);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'User not found']);
        exit;
    }

    saveUsers($users);
    echo json_encode(['success' => true]);
    exit;
}

// === POST /api/users.php?action=admin-resend — admin resend verification (admin only) ===
if ($method === 'POST' && $action === 'admin-resend') {
    requireCsrf();
    if (!isAdmin()) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? '';
    if (empty($id)) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing user ID']);
        exit;
    }

    $users = loadUsers();
    $found = false;
    foreach ($users as &$u) {
        if (($u['id'] ?? '') === $id) {
            if (!empty($u['email_verified'])) {
                http_response_code(400);
                echo json_encode(['error' => 'Email already verified']);
                exit;
            }
            $token = bin2hex(random_bytes(32));
            $u['verify_token'] = $token;
            $u['verify_expires'] = date('c', time() + 86400);
            $found = true;
            break;
        }
    }
    unset($u);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'User not found']);
        exit;
    }

    saveUsers($users);
    $sent = sendVerificationEmail($u['email'], $u['name'] ?? '', $token);
    echo json_encode(['success' => true, 'message' => 'Verification email resent.',
        'verification_link' => $baseUrl . '/verify.php?token=' . urlencode($token)]);
    exit;
}

// === DELETE /api/users.php (admin only) ===
if ($method === 'DELETE') {
    requireCsrf();
    if (!isAdmin()) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing user ID']);
        exit;
    }
    $users = loadUsers();
    $users = array_values(array_filter($users, fn($u) => ($u['id'] ?? '') !== $id));
    saveUsers($users);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
