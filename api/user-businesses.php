<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/user-businesses.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadUserBiz() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveUserBiz($items) {
    global $dataFile;
    saveJsonFile($dataFile, $items);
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

function geocodeAddress($address) {
    $url = 'https://nominatim.openstreetmap.org/search?q=' . urlencode($address) . '&format=json&limit=1&accept-language=de';
    $ctx = stream_context_create([
        'http' => ['header' => "User-Agent: AkramSafarWebsite/1.0\r\n", 'timeout' => 5]
    ]);
    $response = @file_get_contents($url, false, $ctx);
    if ($response === false) return null;
    $data = json_decode($response, true);
    if (!is_array($data) || count($data) === 0) return null;
    return ['latitude' => (float)$data[0]['lat'], 'longitude' => (float)$data[0]['lon']];
}

$method = $_SERVER['REQUEST_METHOD'];

// === GET — list current user's businesses ===
if ($method === 'GET') {
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }
    $all = loadUserBiz();
    $mine = array_values(array_filter($all, fn($b) => ($b['user_id'] ?? '') === $_SESSION['user_id']));
    echo json_encode($mine);
    exit;
}

// === POST — create a new business (pending approval) ===
if ($method === 'POST') {
    requireCsrf();
    enforceRateLimit('business_submit', 3, 60);
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request data']);
        exit;
    }

    $all = loadUserBiz();

    $business = [
        'id' => 'ubiz_' . time() . '_' . bin2hex(random_bytes(4)),
        'user_id' => $_SESSION['user_id'],
        'name' => trim($input['name'] ?? ''),
        'category' => trim($input['category'] ?? ''),
        'subcategory' => trim($input['subcategory'] ?? ''),
        'shop_name' => trim($input['shop_name'] ?? ''),
        'street' => trim($input['street'] ?? ''),
        'house_number' => trim($input['house_number'] ?? ''),
        'postal_code' => trim($input['postal_code'] ?? ''),
        'city' => trim($input['city'] ?? ''),
        'state' => trim($input['state'] ?? ''),
        'country' => trim($input['country'] ?? 'Germany'),
        'address' => '',
        'latitude' => null,
        'longitude' => null,
        'description' => trim($input['description'] ?? ''),
        'website' => trim($input['website'] ?? ''),
        'video_url' => trim($input['video_url'] ?? ''),
        'halal_reason' => trim($input['halal_reason'] ?? ''),
        'trade_license' => '',
        'business_legal_type' => trim($input['business_legal_type'] ?? ''),
        'business_legal_type_custom' => trim($input['business_legal_type_custom'] ?? ''),
        'image' => '',
        'logo' => '',
        'thumbnail_image_url' => '',
        'photos' => [],
        'approval_status' => 'pending',
        'admin_notes' => '',
        'created_at' => date('c'),
        'updated_at' => date('c'),
        'rating' => 0,
        'qualified' => false
    ];

    $business['address'] = buildAddress($input);
    $coords = geocodeAddress($business['address']);
    if ($coords) {
        $business['latitude'] = $coords['latitude'];
        $business['longitude'] = $coords['longitude'];
    }

    $all[] = $business;
    saveUserBiz($all);

    // Notify admins and business user
    notifyAdmins('business_submitted', 'New Business Submitted', "A new business \"{$business['name']}\" has been submitted for approval.", $business['id'], 'medium', 'business');
    createNotification((string)$_SESSION['user_id'], 'business_submitted', 'Business Submitted', "Your business \"{$business['name']}\" has been submitted and is pending review.", $business['id'], 'medium', 'business');

    echo json_encode(['success' => true, 'business' => $business]);
    exit;
}

// === PUT — update own business ===
if ($method === 'PUT') {
    requireCsrf();
    if (!isUser()) {
        http_response_code(401);
        echo json_encode(['error' => 'Not authenticated']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request']);
        exit;
    }

    $all = loadUserBiz();
    $found = false;
    foreach ($all as &$b) {
        if (($b['id'] ?? '') === $input['id'] && ($b['user_id'] ?? '') === $_SESSION['user_id']) {
            $scalarFields = ['name','category','subcategory','shop_name','street','house_number',
                       'postal_code','city','state','country','description','website',
                       'video_url','halal_reason','trade_license',
                       'business_legal_type','business_legal_type_custom',
                       'image','logo','thumbnail_image_url'];
            foreach ($scalarFields as $f) {
                if (isset($input[$f])) $b[$f] = trim($input[$f]);
            }
            if (isset($input['photos']) && is_array($input['photos'])) {
                $b['photos'] = $input['photos'];
            }
            $b['address'] = buildAddress($b);
            $coords = geocodeAddress($b['address']);
            if ($coords) {
                $b['latitude'] = $coords['latitude'];
                $b['longitude'] = $coords['longitude'];
            }
            $b['approval_status'] = 'pending';
            $b['updated_at'] = date('c');
            $found = true;
            break;
        }
    }
    unset($b);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Business not found or access denied']);
        exit;
    }

    saveUserBiz($all);

    // Notify admins of updated business (needs re-review)
    $bizName = $b['name'] ?? 'Business';
    notifyAdmins('business_updated', 'Business Updated', "The business \"$bizName\" has been updated and needs re-review.", $input['id'], 'medium', 'business');

    // Compute updated business before syncing to main file
    $updated = null;
    foreach ($all as $b) {
        if ($b['id'] === $input['id']) { $updated = $b; break; }
    }

    // Sync changes to main businesses.json
    if ($updated) {
        require_once __DIR__ . '/sync-helpers.php';
        $syncFields = ['name','category','subcategory','shop_name','street','house_number','postal_code','city','state','country','address','description','website','video_url','halal_reason','trade_license','business_legal_type','business_legal_type_custom','image','logo','thumbnail_image_url','photos','latitude','longitude'];
        syncFieldsToBusinesses($updated['id'], $updated, $syncFields);
    }
    echo json_encode(['success' => true, 'business' => $updated]);
    exit;
}

// === DELETE — delete own business ===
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
        echo json_encode(['error' => 'Missing business ID']);
        exit;
    }

    $all = loadUserBiz();
    $count = count($all);
    $deletedBiz = null;
    foreach ($all as $b) {
        if (($b['id'] ?? '') === $id && ($b['user_id'] ?? '') === $_SESSION['user_id']) {
            $deletedBiz = $b;
            break;
        }
    }
    $all = array_values(array_filter($all, fn($b) =>
        !(($b['id'] ?? '') === $id && ($b['user_id'] ?? '') === $_SESSION['user_id'])
    ));

    if (count($all) === $count) {
        http_response_code(404);
        echo json_encode(['error' => 'Business not found or access denied']);
        exit;
    }

    saveUserBiz($all);

    // Also remove from main businesses.json if it exists there
    $mainFile = $dataDir . '/businesses.json';
    if ($deletedBiz && file_exists($mainFile)) {
        $main = loadJsonFile($mainFile);
        $main = array_values(array_filter($main, fn($mb) => ($mb['id'] ?? '') !== $id));
        saveJsonFile($mainFile, $main);
    }

    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
