<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$userBizFile = $dataDir . '/user-businesses.json';
$mainBizFile = $dataDir . '/businesses.json';
if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadUsers() {
    $f = __DIR__ . '/../data/users.json';
    return loadJsonFile($f);
}

$method = $_SERVER['REQUEST_METHOD'];

if (!isAdmin()) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

// === GET — list pending businesses and ad requests ===
if ($method === 'GET') {
    $action = $_GET['action'] ?? '';

    if ($action === 'pending-businesses') {
        $all = loadJsonFile($userBizFile);
        $pending = array_values(array_filter($all, fn($b) => ($b['approval_status'] ?? '') === 'pending'));
        echo json_encode($pending);
        exit;
    }

    if ($action === 'all-user-businesses') {
        $all = loadJsonFile($userBizFile);
        echo json_encode($all);
        exit;
    }

    $users = loadUsers();
    foreach ($users as &$u) unset($u['password_hash']);
    unset($u);
    echo json_encode($users);
    exit;
}

// === POST — approve or reject a user business ===
if ($method === 'POST') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $id = $input['id'];
    $newStatus = $input['status'] ?? '';
    $adminNotes = $input['admin_notes'] ?? '';

    if (!in_array($newStatus, ['approved', 'rejected'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Status must be approved or rejected']);
        exit;
    }

    // Update user-businesses.json
    $all = loadJsonFile($userBizFile);
    $found = false;
    $userBiz = null;
    foreach ($all as &$b) {
        if (($b['id'] ?? '') === $id) {
            $b['approval_status'] = $newStatus;
            $b['admin_notes'] = $adminNotes;
            $b['updated_at'] = date('c');
            $found = true;
            $userBiz = $b;
            break;
        }
    }
    unset($b);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Business not found']);
        exit;
    }
    saveJsonFile($userBizFile, $all);

    // If approved, copy to main businesses.json
    if ($newStatus === 'approved' && $userBiz) {
        $main = loadJsonFile($mainBizFile);
        // Check if already exists in main
        $exists = false;
        foreach ($main as &$mb) {
            if (($mb['id'] ?? '') === $userBiz['id']) { $exists = true; break; }
        }
        unset($mb);
        if (!$exists) {
            $entry = $userBiz;
            unset($entry['approval_status'], $entry['admin_notes'], $entry['updated_at']);
            $entry['qualified'] = !empty($entry['halal_reason']);
            $entry['sponsored'] = false;
            $main[] = $entry;
            saveJsonFile($mainBizFile, $main);
        }

        // Link user to business in user_businesses SQLite table
        $db = getDB();
        $userId = $userBiz['user_id'] ?? null;
        $businessId = $userBiz['id'] ?? $id;
        if ($userId && $businessId) {
            $check = $db->prepare("SELECT id FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
            $check->bindValue(':uid', $userId, SQLITE3_TEXT);
            $check->bindValue(':bid', $businessId, SQLITE3_TEXT);
            if (!$check->execute()->fetchArray()) {
                $link = $db->prepare("INSERT INTO user_businesses (user_id, business_id, role_in_business) VALUES (:uid, :bid, 'owner')");
                $link->bindValue(':uid', $userId, SQLITE3_TEXT);
                $link->bindValue(':bid', $businessId, SQLITE3_TEXT);
                $link->execute();
            }
        }
    }

    if ($newStatus === 'approved') {
        createNotification($userBiz['user_id'], 'business_approved',
            'Business Approved',
            'Your business "' . $userBiz['name'] . '" has been approved and is now visible on the map.',
            $id, 'medium', 'business');
    } else {
        createNotification($userBiz['user_id'], 'business_rejected',
            'Business Not Approved',
            'Your business "' . $userBiz['name'] . '" was not approved.' . ($adminNotes ? ' Note: ' . $adminNotes : ''),
            $id, 'medium', 'business');
    }

    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
