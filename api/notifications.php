<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

// === GET — list notifications with filtering ===
if ($method === 'GET') {
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $all = loadNotifs();
    $userId = $_SESSION['user_id'] ?? '';

    // Each user sees only their own notifications
    $mine = array_values(array_filter($all, fn($n) => ($n['user_id'] ?? '') === $userId));

    // Sort newest first
    usort($mine, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));

    // Apply filters
    $category = $_GET['category'] ?? '';
    if ($category) {
        $catPrefixes = ['ads'=>'ad_','compliance'=>'compliance','review'=>'review','stories'=>'story','jobs'=>'job_','application'=>'application','reports'=>'report','business'=>'business','events'=>'evt_'];
        $prefix = $catPrefixes[$category] ?? null;
        $mine = array_values(array_filter($mine, function($n) use ($category, $prefix) {
            $nc = $n['category'] ?? '';
            if ($nc && $nc !== $category) return false;
            if ($nc === $category) return true;
            if ($prefix && str_starts_with($n['type'] ?? '', $prefix)) return true;
            return false;
        }));
    }

    $priority = $_GET['priority'] ?? '';
    if ($priority && in_array($priority, ['high','medium','low'])) {
        $mine = array_values(array_filter($mine, fn($n) => ($n['priority'] ?? 'low') === $priority));
    }

    $type = $_GET['type'] ?? '';
    if ($type) {
        $mine = array_values(array_filter($mine, fn($n) => ($n['type'] ?? '') === $type));
    }

    $search = $_GET['search'] ?? '';
    if ($search) {
        $search = strtolower($search);
        $mine = array_values(array_filter($mine, fn($n) =>
            str_contains(strtolower($n['title'] ?? ''), $search) ||
            str_contains(strtolower($n['message'] ?? ''), $search)
        ));
    }

    // Account type + account id filtering (admin only — others always see only their own)
    $accountType = $_GET['account_type'] ?? '';
    $accountId = $_GET['account_id'] ?? '';
    if ($accountType || $accountId) {
        $userMap = [];
        foreach (loadJsonFile(DATA_DIR . '/users.json') as $u) {
            $uid = $u['id'] ?? '';
            if ($uid) $userMap[$uid] = $u['role'] ?? 'user';
        }
        $adminData = loadJsonFile(DATA_DIR . '/admin.json');
        $adminList = is_array($adminData) ? (array_values($adminData) === $adminData ? $adminData : [$adminData]) : [];
        foreach ($adminList as $a) {
            $uid = $a['id'] ?? '';
            if ($uid) $userMap[$uid] = 'admin';
        }
        $mine = array_values(array_filter($mine, function($n) use ($accountType, $accountId, $userMap) {
            $uid = $n['user_id'] ?? '';
            if ($accountId && $uid !== $accountId) return false;
            if ($accountType) {
                $role = $userMap[$uid] ?? '';
                if ($role !== $accountType) return false;
            }
            return true;
        }));
    }

    // Date range filter
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';
    if ($dateFrom || $dateTo) {
        $mine = array_values(array_filter($mine, function($n) use ($dateFrom, $dateTo) {
            $d = $n['created_at'] ?? '';
            if (!$d) return false;
            $date = substr($d, 0, 10);
            if ($dateFrom && $date < $dateFrom) return false;
            if ($dateTo && $date > $dateTo) return false;
            return true;
        }));
    }

    $unreadOnly = $_GET['unread'] ?? '';
    if ($unreadOnly === '1') {
        $mine = array_values(array_filter($mine, fn($n) => empty($n['read'])));
    }

    // Pagination
    $page = max(1, (int)($_GET['page'] ?? 1));
    $limit = min(50, max(1, (int)($_GET['limit'] ?? 20)));
    $offset = ($page - 1) * $limit;
    $total = count($mine);
    $items = array_slice($mine, $offset, $limit);

    // Unread count
    $unreadCount = count(array_filter($mine, fn($n) => empty($n['read'])));

    echo json_encode([
        'items' => $items,
        'total' => $total,
        'page' => $page,
        'limit' => $limit,
        'unread_count' => $unreadCount
    ]);
    exit;
}

// === POST — create notification or mark as read ===
if ($method === 'POST') {
    requireCsrf();
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $action = $input['action'] ?? '';

    // Create notification (admin/system only)
    if ($action === 'create') {
        if (!isAdmin()) {
            http_response_code(403);
            echo json_encode(['error' => 'Unauthorized']);
            exit;
        }
        $userId = $input['user_id'] ?? '';
        $type = $input['type'] ?? 'system';
        $title = $input['title'] ?? '';
        $message = $input['message'] ?? '';
        $relatedId = $input['entity_id'] ?? '';
        $priority = $input['priority'] ?? 'medium';
        $category = $input['category'] ?? 'system';

        if (empty($userId) || empty($title)) {
            http_response_code(400);
            echo json_encode(['error' => 'user_id and title required']);
            exit;
        }

        createNotification($userId, $type, $title, $message, $relatedId, $priority, $category);
        echo json_encode(['success' => true]);
        exit;
    }

    // Mark single notification as read
    $id = $input['id'] ?? null;
    $all = loadNotifs();
    $changed = false;

    if ($id === null || $id === 'all') {
        // Mark all as read
        foreach ($all as &$n) {
            if (($n['user_id'] ?? '') === $_SESSION['user_id'] && empty($n['read'])) {
                $n['read'] = true;
                $changed = true;
            }
        }
        unset($n);
    } else {
        // Mark single as read
        foreach ($all as &$n) {
            if (($n['id'] ?? '') === $id && ($n['user_id'] ?? '') === $_SESSION['user_id']) {
                $n['read'] = true;
                $changed = true;
                break;
            }
        }
        unset($n);
    }

    if ($changed) saveNotifs($all);
    echo json_encode(['success' => true]);
    exit;
}

// === DELETE — delete notification ===
if ($method === 'DELETE') {
    requireCsrf();
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing ID']);
        exit;
    }

    $all = loadNotifs();
    $all = array_values(array_filter($all, fn($n) => ($n['id'] ?? '') !== $id));
    saveNotifs($all);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
