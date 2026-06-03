<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/pending.json';
$businessesFile = $dataDir . '/businesses.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadPending() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function savePending($items) {
    global $dataFile;
    saveJsonFile($dataFile, $items);
}

function loadBusinesses() {
    global $businessesFile;
    return loadJsonFile($businessesFile);
}

function saveBusinesses($businesses) {
    global $businessesFile;
    saveJsonFile($businessesFile, $businesses);
}



function buildAddress($input) {
    $parts = [];
    $street = trim($input['street'] ?? '');
    $number = trim($input['house_number'] ?? '');
    $zip = trim($input['postal_code'] ?? '');
    $city = trim($input['city'] ?? '');
    if ($street && $number) $parts[] = "$street $number";
    elseif ($street) $parts[] = $street;
    if ($zip && $city) $parts[] = "$zip $city";
    elseif ($city) $parts[] = $city;
    return implode(', ', $parts);
}

$method = $_SERVER['REQUEST_METHOD'];

// GET — list pending submissions (admin: all; public: own by submitter_id)
if ($method === 'GET') {
    $pending = loadPending();
    if (!isAdmin()) {
        $pending = array_values(array_filter($pending, fn($p) => ($p['status'] ?? '') === 'pending'));
    }
    echo json_encode($pending);
    exit;
}

// POST — submit a new business (public) or create as admin
if ($method === 'POST') {
    requireCsrf();
    enforceRateLimit('pending_submit', 3, 60);
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid request'], 400);
    }

    $name = sanitizeString($input['name'] ?? '', 200);
    if (empty($name)) {
        jsonResponse(['error' => 'Business name required'], 400);
    }

    $entry = [
        'id' => 'pending_' . time() . '_' . bin2hex(random_bytes(4)),
        'status' => isAdmin() ? 'approved' : 'pending',
        'submitted_by' => sanitizeString($input['submitted_by'] ?? '', 200),
        'submitted_name' => sanitizeString($input['submitted_name'] ?? '', 200),
        'created_at' => date('c'),
        'reviewed_at' => null,
        'reviewed_by' => null,
        'rejection_reason' => '',
        'data' => [
            'name' => $name,
            'category' => sanitizeString($input['category'] ?? 'food_beverage', 100),
            'subcategory' => sanitizeString($input['subcategory'] ?? '', 100),
            'shop_name' => sanitizeString($input['shop_name'] ?? $name, 200),
            'street' => sanitizeString($input['street'] ?? '', 200),
            'house_number' => sanitizeString($input['house_number'] ?? '', 50),
            'postal_code' => sanitizeString($input['postal_code'] ?? '', 20),
            'city' => sanitizeString($input['city'] ?? '', 100),
            'address' => sanitizeString($input['address'] ?? buildAddress($input), 500),
            'latitude' => !empty($input['latitude']) ? (float)$input['latitude'] : null,
            'longitude' => !empty($input['longitude']) ? (float)$input['longitude'] : null,
            'description' => sanitizeString($input['description'] ?? '', 5000),
            'website' => sanitizeString($input['website'] ?? '', 500),
            'halal_reason' => sanitizeString($input['halal_reason'] ?? '', 2000)
        ]
    ];

    $pending = loadPending();
    $pending[] = $entry;
    savePending($pending);

    if (!isAdmin()) {
        notifyAdmins('new_business', 'New Business Submission', $name . ' submitted for approval', $entry['id'], 'medium', 'moderation');
    }

    // Auto-approve if admin
    if (isAdmin()) {
        $businesses = loadBusinesses();
        $biz = $entry['data'];
        $biz['id'] = 'biz_' . time() . '_' . bin2hex(random_bytes(4));
        $biz['image'] = '';
        $biz['video_url'] = '';
        $biz['qualified'] = false;
        $biz['rating'] = 0;
        $biz['logo'] = '';
        $biz['photos'] = [];
        $biz['created_at'] = date('c');
        $biz['country'] = 'Germany';
        $biz['state'] = 'Niedersachsen';
        $biz['sponsored'] = false;
        $businesses[] = $biz;
        saveBusinesses($businesses);
        $entry['status'] = 'approved';
        savePending($pending);
    }

    echo json_encode(['success' => true, 'entry' => $entry]);
    exit;
}

// PUT — approve, reject, or edit submission (admin only)
if ($method === 'PUT') {
    requireCsrf();
    if (!isAdmin()) {
        jsonResponse(['error' => 'Unauthorized'], 401);
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    $action = $input['action'] ?? '';
    if (!$id || !$action) {
        jsonResponse(['error' => 'Missing id or action'], 400);
    }

    $pending = loadPending();
    $found = false;
    foreach ($pending as &$p) {
        if (($p['id'] ?? '') === $id) {
            $found = true;
            if ($action === 'approve') {
                // Move to businesses
                $businesses = loadBusinesses();
                $biz = $p['data'];
                $biz['id'] = 'biz_' . time() . '_' . bin2hex(random_bytes(4));
                $biz['image'] = $biz['image'] ?? '';
                $biz['video_url'] = $biz['video_url'] ?? '';
                $biz['qualified'] = $input['qualified'] ?? false;
                $biz['rating'] = $input['rating'] ?? 0;
                $biz['logo'] = $input['logo'] ?? ($biz['logo'] ?? '');
                $biz['photos'] = $biz['photos'] ?? [];
                $biz['created_at'] = date('c');
                $biz['country'] = $biz['country'] ?? 'Germany';
                $biz['state'] = $biz['state'] ?? 'Niedersachsen';
                $biz['sponsored'] = false;
                // Merge admin edits if provided
                if (!empty($input['data'])) {
                    foreach ($input['data'] as $k => $v) {
                        $biz[$k] = $v;
                    }
                }
                $businesses[] = $biz;
                saveBusinesses($businesses);
                $p['status'] = 'approved';
                $p['reviewed_at'] = date('c');
            } elseif ($action === 'reject') {
                $p['status'] = 'rejected';
                $p['rejection_reason'] = trim($input['reason'] ?? '');
                $p['reviewed_at'] = date('c');
            } elseif ($action === 'edit') {
                // Admin edits submission data in-place
                if (!empty($input['data'])) {
                    foreach ($input['data'] as $k => $v) {
                        $p['data'][$k] = $v;
                    }
                }
            }
            break;
        }
    }
    unset($p);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Submission not found']);
        exit;
    }

    savePending($pending);
    echo json_encode(['success' => true]);
    exit;
}

// DELETE — delete pending entry (admin only)
if ($method === 'DELETE') {
    requireCsrf();
    if (!isAdmin()) {
        jsonResponse(['error' => 'Unauthorized'], 401);
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing submission ID'], 400);
    }
    $pending = loadPending();
    $pending = array_values(array_filter($pending, fn($p) => ($p['id'] ?? '') !== $id));
    savePending($pending);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
