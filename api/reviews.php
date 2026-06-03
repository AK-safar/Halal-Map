<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$reviewsFile = $dataDir . '/reviews.json';
$userBizFile = $dataDir . '/user-businesses.json';
$businessesFile = $dataDir . '/businesses.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadReviews() {
    global $reviewsFile;
    return loadJsonFile($reviewsFile);
}

function saveReviews($reviews) {
    global $reviewsFile;
    saveJsonFile($reviewsFile, $reviews);
}





function getUserSession() {
    if (!isUser()) return null;
    return [
        'id' => $_SESSION['user_id'],
        'name' => $_SESSION['user_name'],
        'email' => $_SESSION['user_email'],
    ];
}

function loadUserBiz() {
    global $userBizFile;
    if (!file_exists($userBizFile)) return [];
    $data = json_decode(file_get_contents($userBizFile), true);
    return is_array($data) ? $data : [];
}

function loadBusinesses() {
    global $businessesFile;
    if (!file_exists($businessesFile)) return [];
    $data = json_decode(file_get_contents($businessesFile), true);
    return is_array($data) ? $data : [];
}

function jsonOut($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// === GET ===
if ($method === 'GET') {
    $action = $_GET['action'] ?? '';

    // GET ?action=my-reviews — business user's received reviews
    if ($action === 'my-reviews') {
        if (!isUser()) jsonOut(['error' => 'Unauthorized'], 401);
        $user = getUserSession();
        $userBiz = loadUserBiz();
        $myBizIds = [];
        foreach ($userBiz as $b) {
            if (($b['user_id'] ?? '') === $user['id']) {
                $myBizIds[] = $b['id'];
            }
        }
        $allBusinesses = loadBusinesses();
        $reviews = loadReviews();
        $result = [];

        if (empty($myBizIds)) {
            // Normal user with no businesses — show reviews they wrote
            foreach ($reviews as $r) {
                if (($r['user_id'] ?? '') === $user['id']) {
                    $bizName = '';
                    foreach ($allBusinesses as $b) {
                        if (($b['id'] ?? '') === $r['business_id']) {
                            $bizName = $b['name'] ?? '';
                            break;
                        }
                    }
                    $r['business_name'] = $bizName;
                    $result[] = $r;
                }
            }
        } else {
            // Business user — show reviews their businesses received
            $fbFile = DATA_DIR . '/business-feedback.json';
            if (file_exists($fbFile)) {
                $feedback = loadJsonFile($fbFile);
                foreach ($feedback as $f) {
                    if (in_array($f['business_id'] ?? '', $myBizIds)) {
                        $r = [
                            'id' => $f['id'] ?? '',
                            'business_id' => $f['business_id'] ?? '',
                            'user_name' => $f['user_name'] ?? 'Anonymous',
                            'rating' => (int)($f['rating'] ?? 0),
                            'comment' => $f['comment'] ?? '',
                            'status' => !empty($f['approved']) ? 'approved' : 'pending',
                            'created_at' => $f['created_at'] ?? '',
                            'read_by_business' => $f['read_by_business'] ?? false,
                            '_source' => 'feedback'
                        ];
                        $bizName = '';
                        foreach ($allBusinesses as $b) {
                            if (($b['id'] ?? '') === $r['business_id']) {
                                $bizName = $b['name'] ?? '';
                                break;
                            }
                        }
                        if (!$bizName) {
                            foreach ($userBiz as $b) {
                                if (($b['id'] ?? '') === $r['business_id']) {
                                    $bizName = $b['name'] ?? '';
                                    break;
                                }
                            }
                        }
                        $r['business_name'] = $bizName;
                        $result[] = $r;
                    }
                }
            }

            foreach ($reviews as $r) {
                if (in_array($r['business_id'] ?? '', $myBizIds)) {
                    $bizName = '';
                    foreach ($allBusinesses as $b) {
                        if (($b['id'] ?? '') === $r['business_id']) {
                            $bizName = $b['name'] ?? '';
                            break;
                        }
                    }
                    if (!$bizName) {
                        foreach ($userBiz as $b) {
                            if (($b['id'] ?? '') === $r['business_id']) {
                                $bizName = $b['name'] ?? '';
                                break;
                            }
                        }
                    }
                    $r['business_name'] = $bizName;
                    $result[] = $r;
                }
            }
        }
        // sort newest first
        usort($result, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));
        jsonOut($result);
    }

    // GET ?action=unread-count — unread reviews count for business user
    if ($action === 'unread-count') {
        if (!isUser()) jsonOut(['error' => 'Unauthorized'], 401);
        $user = getUserSession();
        $userBiz = loadUserBiz();
        $myBizIds = [];
        foreach ($userBiz as $b) {
            if (($b['user_id'] ?? '') === $user['id']) {
                $myBizIds[] = $b['id'];
            }
        }
        $reviews = loadReviews();
        $unread = 0;
        foreach ($reviews as $r) {
            if (in_array($r['business_id'] ?? '', $myBizIds) && empty($r['read_by_business'])) {
                $unread++;
            }
        }
        // Also count unread feedback from business-feedback.json
        $fbFile = DATA_DIR . '/business-feedback.json';
        if (file_exists($fbFile)) {
            $feedback = loadJsonFile($fbFile);
            foreach ($feedback as $f) {
                if (in_array($f['business_id'] ?? '', $myBizIds) && empty($f['read_by_business'])) {
                    $unread++;
                }
            }
        }
        jsonOut(['count' => $unread]);
    }

    // GET ?action=mark-read — mark reviews as read for business user
    if ($action === 'mark-read') {
        if (!isUser()) jsonOut(['error' => 'Unauthorized'], 401);
        $user = getUserSession();
        $userBiz = loadUserBiz();
        $myBizIds = [];
        foreach ($userBiz as $b) {
            if (($b['user_id'] ?? '') === $user['id']) {
                $myBizIds[] = $b['id'];
            }
        }
        $reviews = loadReviews();
        $changed = false;
        foreach ($reviews as &$r) {
            if (in_array($r['business_id'] ?? '', $myBizIds) && empty($r['read_by_business'])) {
                $r['read_by_business'] = true;
                $changed = true;
            }
        }
        unset($r);
        if ($changed) saveReviews($reviews);
        // Also mark feedback as read
        $fbFile = DATA_DIR . '/business-feedback.json';
        if (file_exists($fbFile)) {
            $feedback = loadJsonFile($fbFile);
            $fbChanged = false;
            foreach ($feedback as &$f) {
                if (in_array($f['business_id'] ?? '', $myBizIds) && empty($f['read_by_business'])) {
                    $f['read_by_business'] = true;
                    $fbChanged = true;
                }
            }
            unset($f);
            if ($fbChanged) saveJsonFile($fbFile, $feedback);
        }
        jsonOut(['success' => true]);
    }

    // GET ?business_id=X — get approved reviews for a business (shown on sidebar/popup)
    // Rejected reviews are always hidden from public view regardless of admin role
    if (!empty($_GET['business_id'])) {
        $reviews = loadReviews();
        $reviews = array_values(array_filter($reviews, fn($r) =>
            ($r['business_id'] ?? '') === $_GET['business_id'] &&
            ($r['status'] ?? '') === 'approved'
        ));
        usort($reviews, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));
        jsonOut($reviews);
    }

    // GET (admin: all, public: approved only)
    $reviews = loadReviews();
    if (!isAdmin()) {
        $reviews = array_values(array_filter($reviews, fn($r) => ($r['status'] ?? '') === 'approved'));
    }
    usort($reviews, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));
    jsonOut($reviews);
}

// === POST — submit a review ===
if ($method === 'POST') {
    requireCsrf();
    enforceRateLimit('review_submit', 5, 1);
    if (!isUser()) jsonOut(['error' => 'Login required to submit a review'], 401);
    $user = getUserSession();

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) jsonOut(['error' => 'Invalid request'], 400);

    $businessId = sanitizeString($input['business_id'] ?? '', 100);
    $rating = (int)($input['rating'] ?? 0);
    $comment = sanitizeString($input['comment'] ?? '', 5000);

    if (empty($businessId) || $rating < 1 || $rating > 5) {
        jsonOut(['error' => 'Valid business_id and rating (1-5) required'], 400);
    }

    // Duplicate check: one review per user per business
    $reviews = loadReviews();
    foreach ($reviews as $r) {
        if (($r['business_id'] ?? '') === $businessId && ($r['user_id'] ?? '') === $user['id']) {
            jsonOut(['error' => 'You have already reviewed this business'], 409);
        }
    }

    $review = [
        'id' => 'rev_' . time() . '_' . bin2hex(random_bytes(4)),
        'business_id' => $businessId,
        'user_id' => $user['id'],
        'user_name' => $user['name'],
        'rating' => $rating,
        'comment' => $comment,
        'status' => isAdmin() ? 'approved' : 'pending',
        'read_by_business' => false,
        'read_by_admin' => false,
        'created_at' => date('c')
    ];

    $reviews[] = $review;
    saveReviews($reviews);

    notifyBusinessOwner($businessId, 'new_review', 'New Review', $user['name'] . ' left a ' . $rating . '-star review on your business', $businessId, 'medium', 'review');

    jsonOut(['success' => true, 'review' => $review]);
}

// === PUT — moderate review (admin only) ===
if ($method === 'PUT') {
    requireCsrf();
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) jsonOut(['error' => 'Missing review ID'], 400);

    $reviews = loadReviews();
    $found = false;
    foreach ($reviews as &$r) {
        if (($r['id'] ?? '') === $id) {
            if (isset($input['status'])) $r['status'] = $input['status'];
            if (isset($input['comment'])) $r['comment'] = sanitizeString($input['comment'], 5000);
            if (isset($input['rating'])) $r['rating'] = max(1, min(5, (int)$input['rating']));
            if (isset($input['user_name'])) $r['user_name'] = sanitizeString($input['user_name'], 200);
            $found = true;
            break;
        }
    }
    unset($r);
    if (!$found) jsonOut(['error' => 'Review not found'], 404);

    saveReviews($reviews);
    jsonOut(['success' => true]);
}

// === DELETE — delete review ===
if ($method === 'DELETE') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) jsonOut(['error' => 'Missing review ID'], 400);

    $reviews = loadReviews();
    $review = null;
    foreach ($reviews as $r) {
        if (($r['id'] ?? '') === $id) { $review = $r; break; }
    }
    if (!$review) jsonOut(['error' => 'Review not found'], 404);

    // Allow admin or the business owner to delete
    if (!isAdmin()) {
        $user = getUserSession();
        if (!$user) jsonOut(['error' => 'Unauthorized'], 401);
        $userBiz = loadUserBiz();
        $myBizIds = [];
        foreach ($userBiz as $b) {
            if (($b['user_id'] ?? '') === $user['id']) {
                $myBizIds[] = $b['id'];
            }
        }
        if (!in_array($review['business_id'] ?? '', $myBizIds)) {
            jsonOut(['error' => 'Unauthorized'], 401);
        }
    }

    $reviews = array_values(array_filter($reviews, fn($r) => ($r['id'] ?? '') !== $id));
    saveReviews($reviews);
    jsonOut(['success' => true]);
}

jsonOut(['error' => 'Method not allowed'], 405);
