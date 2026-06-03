<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/ad-requests.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadReqs() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveReqs($items) {
    global $dataFile;
    saveJsonFile($dataFile, $items);
}





$method = $_SERVER['REQUEST_METHOD'];

// === GET — list requests (user sees own, admin sees all) ===
if ($method === 'GET') {
    $all = loadReqs();
    if (isAdmin()) {
        echo json_encode($all);
    } elseif (isUser()) {
        $mine = array_values(array_filter($all, fn($r) => ($r['user_id'] ?? '') === $_SESSION['user_id']));
        echo json_encode($mine);
    } else {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
    }
    exit;
}

// === POST — create new ad request ===
if ($method === 'POST') {
    requireCsrf();
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $input = [];

    // Handle multipart/form-data (file upload)
    if (!empty($_FILES['banner_image'])) {
        $uploadDir = __DIR__ . '/../media/ads/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        $mime = detectMimeType($_FILES['banner_image']['tmp_name']);
        if (!in_array($mime, $allowedMimes)) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid banner image type. Allowed: JPEG, PNG, WebP, GIF']);
            exit;
        }
        $ext = pathinfo($_FILES['banner_image']['name'], PATHINFO_EXTENSION) ?: 'png';
        $filename = 'banner_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $dest = $uploadDir . $filename;
        if (move_uploaded_file($_FILES['banner_image']['tmp_name'], $dest)) {
            $input['banner_image'] = 'media/ads/' . $filename;
        }
        if (!empty($_POST['data'])) {
            $parsed = json_decode($_POST['data'], true);
            if (is_array($parsed)) {
                foreach ($parsed as $k => $v) {
                    if (!isset($input[$k])) $input[$k] = $v;
                }
            }
        }
    } else {
        $input = json_decode(file_get_contents('php://input'), true);
    }

    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request data']);
        exit;
    }

    $req = [
        'id' => 'adreq_' . time() . '_' . bin2hex(random_bytes(4)),
        'user_id' => $_SESSION['user_id'],
        'business_name' => trim($input['business_name'] ?? ''),
        'title' => trim($input['title'] ?? ''),
        'description' => trim($input['description'] ?? ''),
        'banner_image' => trim($input['banner_image'] ?? ''),
        'target_state' => trim($input['target_state'] ?? ''),
        'target_city' => trim($input['target_city'] ?? ''),
        'target_category' => trim($input['target_category'] ?? ''),
        'start_date' => trim($input['start_date'] ?? ''),
        'end_date' => trim($input['end_date'] ?? ''),
        'budget' => trim($input['budget'] ?? ''),
        'notes' => trim($input['notes'] ?? ''),
        'status' => 'pending',
        'admin_notes' => '',
        'created_at' => date('c'),
        'updated_at' => date('c')
    ];

    $all = loadReqs();
    $all[] = $req;
    saveReqs($all);

    echo json_encode(['success' => true, 'request' => $req]);
    exit;
}

// === PUT — update ad request ===
if ($method === 'PUT') {
    try {
    requireCsrf();

    // Parse input: support both multipart (with file) and JSON
    $input = [];
    if (!empty($_FILES['banner_image'])) {
        $uploadDir = __DIR__ . '/../media/ads/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        $mime = detectMimeType($_FILES['banner_image']['tmp_name']);
        if (!in_array($mime, $allowedMimes)) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid banner image type. Allowed: JPEG, PNG, WebP, GIF']);
            exit;
        }
        $ext = pathinfo($_FILES['banner_image']['name'], PATHINFO_EXTENSION) ?: 'png';
        $filename = 'banner_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $dest = $uploadDir . $filename;
        if (move_uploaded_file($_FILES['banner_image']['tmp_name'], $dest)) {
            $input['banner_image'] = 'media/ads/' . $filename;
        }
        if (!empty($_POST['data'])) {
            $parsed = json_decode($_POST['data'], true);
            if (is_array($parsed)) {
                foreach ($parsed as $k => $v) {
                    if (!isset($input[$k])) $input[$k] = $v;
                }
            }
        }
    } else {
        $input = json_decode(file_get_contents('php://input'), true);
    }

    if (!is_array($input) || empty($input['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $all = loadReqs();
    $found = false;
    $reqData = null;
    foreach ($all as &$r) {
        if (($r['id'] ?? '') === $input['id']) {
            $isOwner = isUser() && ($r['user_id'] ?? '') === $_SESSION['user_id'];

            // Permission check: admin can do anything, user can only edit pending own requests
            if (!isAdmin() && !$isOwner) {
                http_response_code(403);
                echo json_encode(['error' => 'Not authorized to edit this request']);
                exit;
            }
            $isDeletionReq = isset($input['deletion_requested']) && $input['deletion_requested'] === true;
            if (!isAdmin() && $r['status'] !== 'pending' && !$isDeletionReq) {
                http_response_code(403);
                echo json_encode(['error' => 'Can only edit pending requests']);
                exit;
            }

            // Allow owner to request deletion regardless of status
            if ($isDeletionReq && $isOwner) {
                $r['deletion_requested'] = true;
                $r['deletion_requested_at'] = date('c');
                $r['updated_at'] = date('c');
                $reqData = $r;
                $found = true;
                saveReqs($all);
                notifyAdmins('ad_deletion_request', 'Ad Deletion Requested', "A business user has requested deletion of ad \"{$r['title']}\".", $r['id'], 'medium', 'ads');
                echo json_encode(['success' => true]);
                exit;
            }

            // Admin approves deletion — remove the request + ads.json entry
            if (isAdmin() && isset($input['action']) && $input['action'] === 'approve_deletion') {
                $deletedUserId = $r['user_id'] ?? '';
                $deletedTitle = $r['title'] ?? 'Ad';
                $adsFile = __DIR__ . '/../data/ads.json';
                if (file_exists($adsFile)) {
                    $ads = json_decode(file_get_contents($adsFile), true);
                    if (is_array($ads)) {
                        $ads = array_values(array_filter($ads, fn($a) => ($a['_adreq_id'] ?? '') === $r['id']));
                        file_put_contents($adsFile, json_encode($ads, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
                    }
                }
                $all = array_values(array_filter($all, fn($x) => ($x['id'] ?? '') !== $r['id']));
                saveReqs($all);
                if ($deletedUserId) {
                    createNotification($deletedUserId, 'ad_deletion_approved', 'Ad Deletion Approved', "Your ad \"$deletedTitle\" has been deleted as requested.", $r['id'], 'medium', 'ads');
                }
                notifyAdmins('ad_deletion_approved', 'Ad Deletion Completed', "Ad \"$deletedTitle\" has been deleted after approval.", $r['id'], 'medium', 'ads');
                echo json_encode(['success' => true]);
                exit;
            }

            // Editable fields (admin can edit status + admin_notes; user edits data fields)
            $editableFields = ['business_name', 'title', 'description', 'banner_image', 'target_state', 'target_city', 'target_category', 'start_date', 'end_date', 'budget', 'notes'];
            foreach ($editableFields as $f) {
                if (isset($input[$f])) $r[$f] = trim($input[$f]);
            }
            if (isAdmin()) {
                if (isset($input['status'])) $r['status'] = $input['status'];
                if (isset($input['admin_notes'])) $r['admin_notes'] = $input['admin_notes'];
            }
            $r['updated_at'] = date('c');
            if (in_array($input['status'] ?? '', ['approved','rejected'])) {
                $r['reviewed_at'] = date('c');
                $r['reviewed_by'] = $_SESSION['admin_username'] ?? 'admin';
            }
            $reqData = $r;
            $found = true;
            break;
        }
    }
    unset($r);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Request not found']);
        exit;
    }

    saveReqs($all);

    // Copy to ads.json on approval or activation
    $newStatus = $input['status'] ?? '';
    if (isAdmin() && in_array($newStatus, ['approved', 'active'])) {
        $adsFile = __DIR__ . '/../data/ads.json';
        $ads = file_exists($adsFile) ? json_decode(file_get_contents($adsFile), true) : [];
        if (!is_array($ads)) $ads = [];
        // Check if already exists by adreq id
        $existingIdx = null;
        foreach ($ads as $i => $a) {
            if (($a['_adreq_id'] ?? '') === $reqData['id']) { $existingIdx = $i; break; }
        }
        $adEntry = [
            'id' => $existingIdx !== null ? $ads[$existingIdx]['id'] : 'ad_' . time() . '_' . bin2hex(random_bytes(4)),
            'business_id' => '',
            'title' => $reqData['title'] ?? '',
            'description' => $reqData['description'] ?? '',
            'shortDescription' => substr($reqData['description'] ?? '', 0, 100),
            'bannerImageUrl' => $reqData['banner_image'] ?? '',
            'companyLogoUrl' => '',
            'ctaText' => '',
            'ctaLink' => '',
            'expirationDate' => $reqData['end_date'] ?? '',
            'targetCities' => $reqData['target_city'] ? [$reqData['target_city']] : [],
            'targetCategories' => $reqData['target_category'] ? [$reqData['target_category']] : [],
            'targetSubcategories' => [],
            'startDate' => $reqData['start_date'] ?? '',
            'endDate' => $reqData['end_date'] ?? '',
            'priority' => 3,
            'isSponsored' => true,
            'status' => $newStatus === 'active' ? 'active' : 'inactive',
            'businessName' => $reqData['business_name'] ?? '',
            'category' => $reqData['target_category'] ?? '',
            'subcategory' => '',
            'city' => $reqData['target_city'] ?? '',
            'state' => $reqData['target_state'] ?? '',
            'image' => '',
            'website' => '',
            'phone' => '',
            'color' => '#06b6d4',
            'created_at' => $reqData['created_at'] ?? date('c'),
            '_adreq_id' => $reqData['id']
        ];
        if ($existingIdx !== null) {
            $ads[$existingIdx] = $adEntry;
        } else {
            $ads[] = $adEntry;
        }
        if (file_put_contents($adsFile, json_encode($ads, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) === false) {
            throw new RuntimeException("Failed to write $adsFile");
        }
    }

    // Sync field edits to ads.json if ad already exists there
    if (!isAdmin() || !in_array($newStatus, ['approved', 'active'])) {
        $adsFile = __DIR__ . '/../data/ads.json';
        if (file_exists($adsFile)) {
            $ads = json_decode(file_get_contents($adsFile), true);
            if (is_array($ads)) {
                foreach ($ads as &$a) {
                    if (($a['_adreq_id'] ?? '') === $reqData['id']) {
                        $a['title'] = $reqData['title'] ?? '';
                        $a['description'] = $reqData['description'] ?? '';
                        $a['shortDescription'] = substr($reqData['description'] ?? '', 0, 100);
                        if (!empty($reqData['banner_image'])) $a['bannerImageUrl'] = $reqData['banner_image'];
                        $a['targetCities'] = $reqData['target_city'] ? [$reqData['target_city']] : [];
                        $a['targetCategories'] = $reqData['target_category'] ? [$reqData['target_category']] : [];
                        $a['startDate'] = $reqData['start_date'] ?? '';
                        $a['endDate'] = $reqData['end_date'] ?? '';
                        $a['businessName'] = $reqData['business_name'] ?? '';
                        $a['category'] = $reqData['target_category'] ?? '';
                        $a['city'] = $reqData['target_city'] ?? '';
                        $a['state'] = $reqData['target_state'] ?? '';
                        break;
                    }
                }
                unset($a);
                if (file_put_contents($adsFile, json_encode($ads, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)) === false) {
                    throw new RuntimeException("Failed to write $adsFile");
                }
            }
        }
    }

    $status = $input['status'] ?? '';
    $title = $reqData['title'] ?? 'Ad Request';
    $userId = $reqData['user_id'] ?? '';
    if ($userId) {
        $msg = '';
        $type = '';
        if ($status === 'approved') { $msg = "Your ad request \"$title\" has been approved."; $type = 'ad_approved'; }
        elseif ($status === 'rejected') { $msg = "Your ad request \"$title\" was not approved."; $type = 'ad_rejected'; }
        elseif ($status === 'active') { $msg = "Your ad \"$title\" is now active!"; $type = 'ad_active'; }
        if ($msg) {
            createNotification($userId, $type, 'Advertisement ' . ucfirst($status), $msg, $input['id'], 'medium', 'ads');
        }
    }

    echo json_encode(['success' => true]);
    exit;
    } catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage(), 'file' => $e->getFile(), 'line' => $e->getLine(), 'trace' => $e->getTraceAsString()]);
    exit;
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAuth();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? '';
    if (!$id) {
        jsonResponse(['error' => 'Missing ad request ID'], 400);
    }
    $all = loadReqs();
    $found = false;
    foreach ($all as $k => $r) {
        if (($r['id'] ?? '') === $id) {
            if ($r['status'] !== 'rejected') {
                jsonResponse(['error' => 'Only rejected requests can be deleted'], 403);
            }
            $isOwner = isUser() && ($r['user_id'] ?? '') === $_SESSION['user_id'];
            if (!isAdmin() && !$isOwner) {
                jsonResponse(['error' => 'Not authorized to delete this request'], 403);
            }
            array_splice($all, $k, 1);
            $found = true;
            break;
        }
    }
    if (!$found) {
        jsonResponse(['error' => 'Ad request not found'], 404);
    }
    saveReqs($all);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
