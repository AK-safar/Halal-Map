<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

secureSessionStart();

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/ads.json';
$bizFile = $dataDir . '/businesses.json';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

function loadAds() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveAds($ads) {
    global $dataFile;
    saveJsonFile($dataFile, $ads);
}

function businessExistsInMain($id) {
    global $bizFile;
    $biz = loadJsonFile($bizFile);
    foreach ($biz as $b) {
        if (($b['id'] ?? '') === $id) return true;
    }
    return false;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode(loadAds());
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    requireAdmin();

    $input = [];

    // Handle multipart/form-data (file uploads)
    if (!empty($_FILES['bannerImage']) || !empty($_FILES['companyLogo'])) {
        $uploadDir = __DIR__ . '/../media/ads/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

        if (!empty($_FILES['bannerImage'])) {
            $mime = detectMimeType($_FILES['bannerImage']['tmp_name']);
            if (!in_array($mime, $allowedMimes)) {
                jsonResponse(['error' => 'Invalid banner image type. Allowed: JPEG, PNG, WebP, GIF'], 400);
            }
            $ext = pathinfo($_FILES['bannerImage']['name'], PATHINFO_EXTENSION) ?: 'png';
            $filename = 'banner_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
            $dest = $uploadDir . $filename;
            if (move_uploaded_file($_FILES['bannerImage']['tmp_name'], $dest)) {
                $input['bannerImageUrl'] = 'media/ads/' . $filename;
            }
        }

        if (!empty($_FILES['companyLogo'])) {
            $mime = detectMimeType($_FILES['companyLogo']['tmp_name']);
            if (!in_array($mime, $allowedMimes)) {
                jsonResponse(['error' => 'Invalid logo image type. Allowed: JPEG, PNG, WebP, GIF'], 400);
            }
            $ext = pathinfo($_FILES['companyLogo']['name'], PATHINFO_EXTENSION) ?: 'png';
            $filename = 'logo_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
            $dest = $uploadDir . $filename;
            if (move_uploaded_file($_FILES['companyLogo']['tmp_name'], $dest)) {
                $input['companyLogoUrl'] = 'media/ads/' . $filename;
            }
        }

        if (!empty($_POST['data'])) {
            $parsed = json_decode($_POST['data'], true);
            if (is_array($parsed)) $input = array_merge($parsed, $input);
        }
    } else {
        $input = json_decode(file_get_contents('php://input'), true);
    }

    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid request data'], 400);
    }

    $title = trim($input['title'] ?? '');
    if (empty($title)) {
        jsonResponse(['error' => 'Ad title is required'], 400);
    }

    // Require business_id only for new ads; on update preserve the existing one
    $isUpdate = !empty($input['id']);
    $businessId = trim($input['business_id'] ?? '');
    if (!$isUpdate && empty($businessId)) {
        jsonResponse(['error' => 'business_id is required. Ads must be linked to an existing business.'], 400);
    }
    if (!empty($businessId) && !businessExistsInMain($businessId)) {
        jsonResponse(['error' => 'Linked business not found. Ads must be linked to an existing business.'], 404);
    }

    $ads = loadAds();
    $isUpdate = !empty($input['id']);

    $existing = null;
    if ($isUpdate) {
        foreach ($ads as $a) {
            if (($a['id'] ?? '') === $input['id']) { $existing = $a; break; }
        }
    }

    $from = function($key, $default = '') use ($input, $existing) {
        if (array_key_exists($key, $input)) return $input[$key];
        if ($existing !== null && array_key_exists($key, $existing)) return $existing[$key];
        return $default;
    };

    // On update, preserve existing business_id if not provided
    if ($isUpdate && empty($businessId) && $existing !== null && !empty($existing['business_id'] ?? '')) {
        $businessId = $existing['business_id'];
    }

    $ad = [
        'id' => $from('id', 'ad_' . time() . '_' . bin2hex(random_bytes(4))),
        'business_id' => $businessId,
        'title' => $from('title', ''),
        'description' => $from('description', ''),
        'shortDescription' => $from('shortDescription', ''),
        'bannerImageUrl' => $from('bannerImageUrl', ''),
        'companyLogoUrl' => $from('companyLogoUrl', ''),
        'ctaText' => $from('ctaText', ''),
        'ctaLink' => $from('ctaLink', ''),
        'expirationDate' => $from('expirationDate', ''),
        'targetCities' => $from('targetCities', []),
        'targetCategories' => $from('targetCategories', []),
        'targetSubcategories' => $from('targetSubcategories', []),
        'startDate' => $from('startDate', date('Y-m-d')),
        'endDate' => $from('endDate', ''),
        'priority' => (int)$from('priority', 3),
        'isSponsored' => (bool)$from('isSponsored', true),
        'status' => $from('status', 'active'),
        'businessName' => $from('businessName', ''),
        'category' => $from('category', ''),
        'subcategory' => $from('subcategory', ''),
        'city' => $from('city', ''),
        'state' => $from('state', ''),
        'image' => $from('image', ''),
        'website' => $from('website', ''),
        'phone' => $from('phone', ''),
        'color' => $from('color', '#06b6d4'),
        '_adreq_id' => $from('_adreq_id', ''),
        'created_at' => $from('created_at', date('c'))
    ];

    if (!is_array($ad['targetCities'])) $ad['targetCities'] = [];
    if (!is_array($ad['targetCategories'])) $ad['targetCategories'] = [];
    if (!is_array($ad['targetSubcategories'])) $ad['targetSubcategories'] = [];

    if ($isUpdate) {
        $ads = array_values(array_filter($ads, function($item) use ($input) {
            return ($item['id'] ?? '') !== $input['id'];
        }));
    }

    $ads[] = $ad;
    saveAds($ads);

    echo json_encode(['success' => true, 'ad' => $ad]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid JSON body'], 400);
    }

    $id = $input['id'] ?? null;
    if (!$id) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing ad ID']);
        exit;
    }

    $ads = loadAds();
    $found = false;
    foreach ($ads as &$a) {
        if (($a['id'] ?? '') === $id) {
            foreach ($input as $key => $val) {
                if ($key !== 'id') $a[$key] = $val;
            }
            $found = true;
            break;
        }
    }
    unset($a);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Ad not found']);
        exit;
    }

    saveAds($ads);
    echo json_encode(['success' => true]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing ad ID'], 400);
    }

    $ads = loadAds();
    $initialCount = count($ads);
    $ads = array_values(array_filter($ads, function($item) use ($id) {
        return ($item['id'] ?? '') !== $id;
    }));

    if (count($ads) === $initialCount) {
        http_response_code(404);
        echo json_encode(['error' => 'Ad not found']);
        exit;
    }

    saveAds($ads);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
