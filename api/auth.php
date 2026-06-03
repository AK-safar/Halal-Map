<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$adminFile = $dataDir . '/admin.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadAdmin() {
    global $adminFile;
    $data = loadJsonFile($adminFile);
    // Support both single-object and array formats
    if (is_array($data)) {
        // Check if it's an associative array (single admin) or indexed (multiple)
        $keys = array_keys($data);
        if ($keys !== range(0, count($data) - 1)) {
            // Associative — single admin format, convert to array
            $data = [$data];
            saveJsonFile($adminFile, $data);
        }
    }
    return is_array($data) ? $data : null;
}

function saveAdmin($data) {
    global $adminFile;
    saveJsonFile($adminFile, $data);
}

// Initialize default admin if not exists
if (!file_exists($adminFile) || filesize($adminFile) < 5) {
    saveAdmin([[
        'id' => 'admin_' . bin2hex(random_bytes(4)),
        'username' => 'admin',
        'password_hash' => password_hash('admin', PASSWORD_BCRYPT),
        'name' => 'Admin',
        'email' => '',
        'role' => 'admin',
        'created_at' => date('c')
    ]]);
}

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// GET /api/auth.php?action=check — check if logged in
if ($method === 'GET' && ($_GET['action'] ?? '') === 'check') {
    if (!empty($_SESSION['admin_logged_in']) && $_SESSION['admin_logged_in'] === true) {
        // Sync user session variables for backward compat with old sessions
        // (sessions created before user_logged_in/user_id/etc were added to auth.php login)
        if (empty($_SESSION['user_logged_in']) || empty($_SESSION['user_id']) || empty($_SESSION['user_email'])) {
            $_SESSION['user_logged_in'] = true;
            $admins = loadAdmin();
            $adminUser = null;
            $username = $_SESSION['admin_username'] ?? '';
            $adminName = $_SESSION['admin_name'] ?? '';
            foreach ($admins as $a) {
                if (($a['username'] ?? '') === $username || ($a['name'] ?? '') === $adminName) {
                    $adminUser = $a;
                    break;
                }
            }
            if (!$adminUser && count($admins) > 0) {
                $adminUser = $admins[0];
            }
            if ($adminUser) {
                $_SESSION['user_id'] = $adminUser['id'] ?? 'admin';
                $_SESSION['user_name'] = $adminUser['name'] ?? $adminName ?: 'Admin';
                $_SESSION['user_first_name'] = $adminUser['first_name'] ?? '';
                $_SESSION['user_last_name'] = $adminUser['last_name'] ?? '';
                $_SESSION['user_email'] = $adminUser['email'] ?? '';
                $_SESSION['user_avatar'] = $adminUser['avatar'] ?? '';
                $_SESSION['user_role'] = 'admin';
                $_SESSION['admin_name'] = $adminUser['name'] ?? $adminName ?: 'Admin';
            } else {
                $_SESSION['user_id'] = $_SESSION['admin_username'] ?? 'admin';
                $_SESSION['user_email'] = $_SESSION['admin_email'] ?? '';
                $_SESSION['user_role'] = 'admin';
            }
        }
        echo json_encode([
            'authenticated' => true,
            'username' => $_SESSION['admin_username'] ?? 'admin',
            'name' => $_SESSION['admin_name'] ?? $_SESSION['admin_username'] ?? 'Admin',
            'csrf_token' => generateCsrfToken()
        ]);
    } else {
        echo json_encode(['authenticated' => false, 'csrf_token' => generateCsrfToken()]);
    }
    exit;
}

// GET /api/auth.php?action=csrf — get CSRF token
if ($method === 'GET' && ($_GET['action'] ?? '') === 'csrf') {
    echo json_encode(['csrf_token' => generateCsrfToken()]);
    exit;
}

// GET /api/auth.php?action=admins — list admin accounts (admin only)
if ($method === 'GET' && ($_GET['action'] ?? '') === 'admins') {
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $adminList = loadAdmin();
    // Load business links from user-businesses.json
    $userBizFile = __DIR__ . '/../data/user-businesses.json';
    $userBiz = [];
    if (file_exists($userBizFile)) {
        $raw = json_decode(file_get_contents($userBizFile), true);
        if (is_array($raw)) $userBiz = $raw;
    }
    // Also load from businesses.json for admin-created businesses
    $bizFile = __DIR__ . '/../data/businesses.json';
    $allBiz = [];
    if (file_exists($bizFile)) {
        $raw = json_decode(file_get_contents($bizFile), true);
        if (is_array($raw)) $allBiz = $raw;
    }
    // Strip password hashes
    $safe = [];
    foreach ($adminList as $a) {
        $adminId = $a['id'] ?? '';
        $businesses = [];
        foreach ($userBiz as $ub) {
            if (($ub['user_id'] ?? '') === $adminId) {
                $businesses[] = $ub['name'] ?? 'Unnamed';
            }
        }
        // Also include admin-created businesses from businesses.json
        foreach ($allBiz as $b) {
            if (($b['user_id'] ?? '') === $adminId) {
                $name = $b['name'] ?? 'Unnamed';
                if (!in_array($name, $businesses)) $businesses[] = $name;
            }
        }
        $safe[] = [
            'id' => $adminId,
            'username' => $a['username'] ?? '',
            'name' => $a['name'] ?? '',
            'email' => $a['email'] ?? '',
            'role' => $a['role'] ?? 'admin',
            'status' => $a['status'] ?? 'active',
            'created_at' => $a['created_at'] ?? '',
            'businesses' => $businesses
        ];
    }
    echo json_encode($safe);
    exit;
}

// GET /api/auth.php?action=logout — logout
if ($method === 'GET' && ($_GET['action'] ?? '') === 'logout') {
    $_SESSION = [];
    session_destroy();
    echo json_encode(['success' => true]);
    exit;
}

// POST /api/auth.php?action=forgot — admin forgot password
if ($method === 'POST' && $action === 'forgot') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }
    $username = trim($input['username'] ?? '');
    if ($username === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Username required']);
        exit;
    }

    $adminList = loadAdmin();
    $found = false;
    foreach ($adminList as &$a) {
        if (($a['username'] ?? '') === $username) {
            $token = bin2hex(random_bytes(32));
            $a['reset_token'] = $token;
            $a['reset_expires'] = date('c', time() + 3600);
            $found = true;
            logSecurityEvent('reset_token_generated', getClientIP(), '/api/auth.php', 'Admin reset token generated for: ' . $username, '');
            break;
        }
    }
    unset($a);
    if ($found) saveAdmin($adminList);
    echo json_encode([
        'success' => true,
        'message' => 'If the account exists, a reset token has been generated.'
    ]);
    exit;
}

// POST /api/auth.php?action=reset — admin reset password with token
if ($method === 'POST' && $action === 'reset') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }
    $token = trim($input['token'] ?? '');
    $password = $input['password'] ?? '';
    if ($token === '' || $password === '') {
        http_response_code(400);
        echo json_encode(['error' => 'Token and password required']);
        exit;
    }
    if (strlen($password) < 4) {
        http_response_code(400);
        echo json_encode(['error' => 'Password too short']);
        exit;
    }

    $adminList = loadAdmin();
    $found = false;
    foreach ($adminList as &$a) {
        if (($a['reset_token'] ?? '') === $token) {
            $expires = strtotime($a['reset_expires'] ?? '');
            if (!$expires || $expires < time()) {
                http_response_code(400);
                echo json_encode(['error' => 'Invalid or expired token']);
                exit;
            }
            $a['password_hash'] = password_hash($password, PASSWORD_BCRYPT);
            unset($a['reset_token'], $a['reset_expires']);
            $found = true;
            break;
        }
    }
    unset($a);
    if ($found) {
        saveAdmin($adminList);
        echo json_encode(['success' => true, 'message' => 'Admin password reset successful.']);
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid or expired token']);
    }
    exit;
}

// POST /api/auth.php — login
if ($method === 'POST' && ($action === '' || $action === 'login')) {
    requireCsrf();
    enforceRateLimit('admin_login', 5, 15);
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $username = trim($input['username'] ?? '');
    $password = $input['password'] ?? '';

    $adminList = loadAdmin();
    if (!$adminList || !is_array($adminList) || count($adminList) === 0) {
        http_response_code(500);
        echo json_encode(['error' => 'Admin configuration missing']);
        exit;
    }

    // Ensure adminList is an indexed array
    if (!isset($adminList[0])) $adminList = [$adminList];

    $loggedIn = false;
    foreach ($adminList as $a) {
        $match = $username === ($a['username'] ?? '') || strtolower($username) === strtolower($a['email'] ?? '');
        if ($match && password_verify($password, $a['password_hash'] ?? '')) {
            if (($a['status'] ?? 'active') !== 'active') {
                http_response_code(403);
                echo json_encode(['error' => 'Your admin account has been deactivated.']);
                exit;
            }
            session_regenerate_id(true);

            $_SESSION['admin_logged_in'] = true;
            $_SESSION['admin_username'] = $username;
            $_SESSION['admin_name'] = $a['name'] ?? $username;
            // Sync user session so user-facing APIs (reviews, etc.) use correct identity
            $_SESSION['user_logged_in'] = true;
            $_SESSION['user_id'] = $a['id'] ?? 'admin_' . $username;
            $_SESSION['user_name'] = $a['name'] ?? $username;
            $_SESSION['user_first_name'] = $a['first_name'] ?? '';
            $_SESSION['user_last_name'] = $a['last_name'] ?? '';
            $_SESSION['user_email'] = $a['email'] ?? '';
            $_SESSION['user_role'] = 'admin';
            $_SESSION['user_avatar'] = $a['avatar'] ?? '';
            $loggedIn = true;
            break;
        }
    }
    if ($loggedIn) {
        echo json_encode(['success' => true, 'username' => $username]);
    } else {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid credentials']);
    }
    exit;
}

// POST /api/auth.php?action=create-admin — create new admin (existing admin only)
if ($method === 'POST' && ($_GET['action'] ?? '') === 'create-admin') {
    requireCsrf();
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $username = trim($input['username'] ?? '');
    $password = $input['password'] ?? '';
    $name = trim($input['name'] ?? $username);
    $email = trim($input['email'] ?? '');
    if (empty($username) || strlen($password) < 4) {
        http_response_code(400);
        echo json_encode(['error' => 'Username required and password must be at least 4 characters']);
        exit;
    }
    $adminList = loadAdmin();
    foreach ($adminList as $a) {
        if (($a['username'] ?? '') === $username) {
            http_response_code(409);
            echo json_encode(['error' => 'Admin username already exists']);
            exit;
        }
    }
    $adminList[] = [
        'id' => 'admin_' . bin2hex(random_bytes(4)),
        'username' => $username,
        'password_hash' => password_hash($password, PASSWORD_BCRYPT),
        'name' => $name,
        'email' => $email,
        'role' => 'admin',
        'created_at' => date('c')
    ];
    saveAdmin($adminList);
    echo json_encode(['success' => true]);
    exit;
}

// POST /api/auth.php?action=toggle-admin-status — toggle admin active/inactive
if ($method === 'POST' && ($_GET['action'] ?? '') === 'toggle-admin-status') {
    requireCsrf();
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $adminId = trim($input['id'] ?? '');
    $newStatus = trim($input['status'] ?? '');
    if ($newStatus !== 'active' && $newStatus !== 'inactive') {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid status']);
        exit;
    }
    $adminList = loadAdmin();
    $found = false;
    foreach ($adminList as &$a) {
        if (($a['id'] ?? '') === $adminId) {
            // Prevent deactivating yourself
            if ($newStatus === 'inactive' && $a['username'] === $_SESSION['admin_username']) {
                http_response_code(400);
                echo json_encode(['error' => 'Cannot deactivate your own account']);
                exit;
            }
            $a['status'] = $newStatus;
            $found = true;
            break;
        }
    }
    unset($a);
    if ($found) {
        saveAdmin($adminList);
        echo json_encode(['success' => true]);
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'Admin not found']);
    }
    exit;
}

// POST /api/auth.php?action=delete-admin — delete admin account
if ($method === 'POST' && ($_GET['action'] ?? '') === 'delete-admin') {
    requireCsrf();
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $adminId = trim($input['id'] ?? '');
    $adminList = loadAdmin();
    $found = false;
    $newList = [];
    foreach ($adminList as $a) {
        if (($a['id'] ?? '') === $adminId) {
            // Prevent deleting yourself
            if ($a['username'] === $_SESSION['admin_username']) {
                http_response_code(400);
                echo json_encode(['error' => 'Cannot delete your own account']);
                exit;
            }
            $found = true;
            continue;
        }
        $newList[] = $a;
    }
    if ($found) {
        saveAdmin($newList);
        echo json_encode(['success' => true]);
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'Admin not found']);
    }
    exit;
}

// POST /api/auth.php?action=update-admin — update admin name/email
if ($method === 'POST' && ($_GET['action'] ?? '') === 'update-admin') {
    requireCsrf();
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $adminId = trim($input['id'] ?? '');
    $name = trim($input['name'] ?? '');
    $email = trim($input['email'] ?? '');
    if (empty($name)) {
        http_response_code(400);
        echo json_encode(['error' => 'Name is required']);
        exit;
    }
    $adminList = loadAdmin();
    $found = false;
    foreach ($adminList as &$a) {
        if (($a['id'] ?? '') === $adminId) {
            $a['name'] = $name;
            $a['email'] = $email;
            // Update session if editing yourself
            if ($a['username'] === $_SESSION['admin_username']) {
                $_SESSION['admin_name'] = $name;
                $_SESSION['user_name'] = $name;
            }
            $found = true;
            break;
        }
    }
    unset($a);
    if ($found) {
        saveAdmin($adminList);
        echo json_encode(['success' => true]);
    } else {
        http_response_code(404);
        echo json_encode(['error' => 'Admin not found']);
    }
    exit;
}

// PUT /api/auth.php — update password (updates current user)
if ($method === 'PUT') {
    requireCsrf();
    if (empty($_SESSION['admin_logged_in'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $newPassword = $input['password'] ?? '';
    if (strlen($newPassword) < 4) {
        http_response_code(400);
        echo json_encode(['error' => 'Password too short']);
        exit;
    }
    $adminList = loadAdmin();
    $updated = false;
    foreach ($adminList as &$a) {
        if (($a['username'] ?? '') === $_SESSION['admin_username']) {
            $a['password_hash'] = password_hash($newPassword, PASSWORD_BCRYPT);
            $updated = true;
            break;
        }
    }
    unset($a);
    if ($updated) saveAdmin($adminList);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
