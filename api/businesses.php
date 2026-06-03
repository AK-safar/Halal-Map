<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

secureSessionStart();

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/businesses.json';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

function loadBusinesses() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveBusinesses($businesses) {
    global $dataFile;
    saveJsonFile($dataFile, $businesses);
}

function buildFullAddress($input) {
    $parts = [];
    $street = trim($input['street'] ?? '');
    $number = trim($input['house_number'] ?? '');
    $zip = trim($input['postal_code'] ?? '');
    $city = trim($input['city'] ?? '');

    if ($street && $number) {
        $parts[] = "$street $number";
    } elseif ($street) {
        $parts[] = $street;
    }

    if ($zip && $city) {
        $parts[] = "$zip $city";
    } elseif ($city) {
        $parts[] = $city;
    }

    return implode(', ', $parts);
}

function geocodeAddress($address) {
    $url = 'https://nominatim.openstreetmap.org/search?q=' . urlencode($address) . '&format=json&limit=1&accept-language=de';
    $response = false;
    if (function_exists('curl_version')) {
        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
            CURLOPT_USERAGENT => 'AkramSafarWebsite/1.0 (https://www.akramsafar.de)',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($httpCode !== 200) $response = false;
    } else {
        // Fallback: file_get_contents with HTTP only
        $ctx = stream_context_create(['http' => [
            'header' => "User-Agent: AkramSafarWebsite/1.0 (https://www.akramsafar.de)\r\nReferer: https://www.akramsafar.de\r\n",
            'timeout' => 5,
        ]]);
        $response = @file_get_contents(str_replace('https://', 'http://', $url), false, $ctx);
    }
    if ($response === false) return null;
    $data = json_decode($response, true);
    if (!is_array($data) || count($data) === 0) return null;
    return [
        'latitude' => (float)$data[0]['lat'],
        'longitude' => (float)$data[0]['lon']
    ];
}

// GET – return all businesses (main + approved user businesses, deduplicated)
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $main = loadBusinesses();

    // Collect IDs already in main list to avoid duplicates
    $seenIds = [];
    foreach ($main as $b) {
        if (!empty($b['id'])) $seenIds[$b['id']] = true;
    }

    // Build set of deactivated user IDs
    $usersFile = $dataDir . '/users.json';
    $inactiveUsers = [];
    if (file_exists($usersFile)) {
        $allUsers = json_decode(file_get_contents($usersFile), true);
        if (is_array($allUsers)) {
            foreach ($allUsers as $u) {
                if (($u['status'] ?? 'active') !== 'active') {
                    $inactiveUsers[$u['id']] = true;
                }
            }
        }
    }
    // Also check admin.json for deactivated admin accounts
    $adminFile = __DIR__ . '/../data/admin.json';
    if (file_exists($adminFile)) {
        $adminList = json_decode(file_get_contents($adminFile), true);
        if (is_array($adminList)) {
            foreach ($adminList as $a) {
                if (($a['status'] ?? 'active') !== 'active') {
                    $inactiveUsers[$a['id'] ?? ''] = true;
                }
            }
        }
    }

    // Build business_id → user_id map from user businesses
    $userBizFile = __DIR__ . '/../data/user-businesses.json';
    $bizOwner = [];
    if (file_exists($userBizFile)) {
        $userBiz = json_decode(file_get_contents($userBizFile), true);
        if (is_array($userBiz)) {
            foreach ($userBiz as $ub) {
                if (!empty($ub['id']) && !empty($ub['user_id'])) {
                    $bizOwner[$ub['id']] = $ub['user_id'];
                }
            }
        }
    }

    // Remove main-list businesses owned by inactive users
    $main = array_values(array_filter($main, function($b) use ($bizOwner, $inactiveUsers) {
        $ownerId = $bizOwner[$b['id'] ?? ''] ?? null;
        // Also check user_id directly in the business entry (admin-created businesses)
        if (!$ownerId) $ownerId = $b['user_id'] ?? null;
        return !$ownerId || !isset($inactiveUsers[$ownerId]);
    }));
    // Rebuild seen IDs after filtering
    $seenIds = [];
    foreach ($main as $b) {
        if (!empty($b['id'])) $seenIds[$b['id']] = true;
    }

    // Merge approved user businesses (skip if already in main or owned by inactive user)
    if (file_exists($userBizFile)) {
        $userBiz = json_decode(file_get_contents($userBizFile), true);
        if (is_array($userBiz)) {
            foreach ($userBiz as $ub) {
                if (($ub['approval_status'] ?? '') === 'approved' && empty($seenIds[$ub['id'] ?? ''])) {
                    // Skip businesses owned by deactivated users
                    if (!empty($ub['user_id']) && isset($inactiveUsers[$ub['user_id']])) continue;
                    $entry = $ub;
                    unset($entry['user_id'], $entry['approval_status'], $entry['admin_notes'], $entry['updated_at']);
                    $entry['qualified'] = !empty($entry['halal_reason']);
                    $entry['sponsored'] = false;
                    if (!isset($entry['rating'])) $entry['rating'] = 0;
                    $main[] = $entry;
                }
            }
        }
    }

    echo json_encode($main);
    exit;
}

// POST – create or update (JSON body or multipart with logo upload)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
    requireCsrf();
    requireAdmin();
    $input = [];

    // Handle multipart/form-data (file uploads)
    $hasFiles = !empty($_FILES['logo']) || !empty($_FILES['thumbnail']) || !empty($_FILES['trade_license']) || !empty($_FILES['photo']);
    if ($hasFiles) {
        $uploadDir = __DIR__ . '/../media/businesses/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
        $imgMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

        // Standalone photo upload (admin adds a photo without saving full business)
        if (!empty($_FILES['photo']) && empty($_POST['data']) && empty($_POST['name'])) {
            $mime = detectMimeType($_FILES['photo']['tmp_name']);
            if (in_array($mime, $imgMimes)) {
                $ext = pathinfo($_FILES['photo']['name'], PATHINFO_EXTENSION) ?: 'png';
                $filename = 'photo_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                $dest = $uploadDir . $filename;
                if (move_uploaded_file($_FILES['photo']['tmp_name'], $dest)) {
                    jsonResponse(['success' => true, 'url' => 'media/businesses/' . $filename]);
                }
            }
            jsonResponse(['error' => 'Upload failed'], 400);
        }

        $uploadFile = function($field, $prefix, $allowedMimes) use ($uploadDir) {
            if (empty($_FILES[$field])) return null;
            $mime = detectMimeType($_FILES[$field]['tmp_name']);
            if (!in_array($mime, $allowedMimes)) return null;
            $ext = pathinfo($_FILES[$field]['name'], PATHINFO_EXTENSION) ?: 'png';
            $filename = $prefix . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
            $dest = $uploadDir . $filename;
            return move_uploaded_file($_FILES[$field]['tmp_name'], $dest) ? 'media/businesses/' . $filename : null;
        };

        if (!empty($_FILES['logo'])) {
            $path = $uploadFile('logo', 'logo', $imgMimes);
            if ($path) $input['logo'] = $path;
        }
        if (!empty($_FILES['thumbnail'])) {
            $path = $uploadFile('thumbnail', 'thumb', $imgMimes);
            if ($path) $input['thumbnail_image_url'] = $path;
        }
        if (!empty($_FILES['trade_license'])) {
            $pdfMimes = array_merge($imgMimes, ['application/pdf']);
            $path = $uploadFile('trade_license', 'license', $pdfMimes);
            if ($path) $input['trade_license'] = $path;
        }
        if (!empty($_FILES['photo'])) {
            $path = $uploadFile('photo', 'photo', $imgMimes);
            if ($path) {
                $existing = [];
                if (!empty($_POST['data'])) {
                    $parsed = json_decode($_POST['data'], true);
                    if (is_array($parsed)) $existing = $parsed['photos'] ?? [];
                }
                $existing[] = $path;
                $input['photos'] = $existing;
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
        http_response_code(400);
        echo json_encode(['error' => 'Invalid request data']);
        exit;
    }

    // Server-side validation
    $name = trim($input['name'] ?? $input['shop_name'] ?? '');
    if (empty($name)) {
        jsonResponse(['error' => 'Business name is required'], 400);
    }

    $businesses = loadBusinesses();
    $isUpdate = !empty($input['id']);

    $existing = null;
    if ($isUpdate) {
        foreach ($businesses as $b) {
            if (($b['id'] ?? '') === $input['id']) { $existing = $b; break; }
        }
    }

    $from = function($key, $default = '') use ($input, $existing) {
        if (array_key_exists($key, $input)) return $input[$key];
        if ($existing !== null && array_key_exists($key, $existing)) return $existing[$key];
        return $default;
    };

    $business = [
        'id' => $from('id', 'biz_' . time() . '_' . bin2hex(random_bytes(4))),
        'name' => $from('name', ''),
        'category' => $from('category', 'restaurant'),
        'subcategory' => $from('subcategory', ''),
        'country' => $from('country', 'Germany'),
        'state' => $from('state', ''),
        'sponsored' => $from('sponsored', false),
        'shop_name' => $from('shop_name', $input['name'] ?? ($existing['name'] ?? '')),
        'street' => $from('street', ''),
        'house_number' => $from('house_number', ''),
        'postal_code' => $from('postal_code', ''),
        'city' => $from('city', ''),
        'address' => $from('address', buildFullAddress($input)),
        'latitude' => $from('latitude', null),
        'longitude' => $from('longitude', null),
        'description' => $from('description', ''),
        'image' => $from('image', ''),
        'website' => $from('website', ''),
        'video_url' => $from('video_url', ''),
        'halal_reason' => $from('halal_reason', ''),
        'qualified' => $from('qualified', false),
        'rating' => $from('rating', 0),
        'logo' => $from('logo', ''),
        'thumbnail_image_url' => $from('thumbnail_image_url', ''),
        'photos' => $from('photos', []),
        'business_legal_type' => $from('business_legal_type', ''),
        'business_legal_type_custom' => $from('business_legal_type_custom', ''),
        'trade_license' => $from('trade_license', ''),
        'created_at' => $from('created_at', date('c'))
    ];

    // Preserve user_id from user-businesses.json if this is a user-owned business
    if ($isUpdate) {
        $userBizFile = __DIR__ . '/../data/user-businesses.json';
        if (file_exists($userBizFile)) {
            $userBiz = json_decode(file_get_contents($userBizFile), true);
            if (is_array($userBiz)) {
                foreach ($userBiz as $ub) {
                    if (($ub['id'] ?? '') === $input['id'] && !empty($ub['user_id'])) {
                        $business['user_id'] = $ub['user_id'];
                        break;
                    }
                }
            }
        }
    }
    // Fallback: if admin is logged in and no owner found, use admin's ID
    if (empty($business['user_id']) && !empty($_SESSION['admin_username'])) {
        $existingOwnerId = $existing['user_id'] ?? null;
        if (!$existingOwnerId) {
            $adminFile = __DIR__ . '/../data/admin.json';
            $adminList = json_decode(file_get_contents($adminFile), true);
            if (is_array($adminList)) {
                foreach ($adminList as $a) {
                    if (($a['username'] ?? '') === $_SESSION['admin_username']) {
                        $business['user_id'] = $a['id'] ?? null;
                        break;
                    }
                }
            }
        } else {
            $business['user_id'] = $existingOwnerId;
        }
    } elseif (empty($business['user_id']) && $existing && !empty($existing['user_id'])) {
        $business['user_id'] = $existing['user_id'];
    }

    // Re-geocode whenever address fields are provided or lat/lng missing
    $addrKeys = ['street', 'house_number', 'postal_code', 'city', 'state'];
    $addrChanged = $isUpdate && $existing && array_intersect($addrKeys, array_keys($input));
    if ($addrChanged || empty($business['latitude']) || empty($business['longitude'])) {
        $business['address'] = buildFullAddress($business);
        if (!empty($business['address'])) {
            $coords = geocodeAddress($business['address']);
            if ($coords) {
                $business['latitude'] = $coords['latitude'];
                $business['longitude'] = $coords['longitude'];
            }
        }
    }

    if ($isUpdate) {
        $businesses = array_filter($businesses, function($item) use ($input) {
            return ($item['id'] ?? '') !== $input['id'];
        });
        $businesses = array_values($businesses);
    }

    $businesses[] = $business;
    saveBusinesses($businesses);

    // Sync back to user-businesses.json if it exists there
    require_once __DIR__ . '/sync-helpers.php';
    $syncFields = ['name','category','subcategory','shop_name','street','house_number','postal_code','city','state','country','address','description','website','video_url','halal_reason','logo','thumbnail_image_url','photos','latitude','longitude','business_legal_type','business_legal_type_custom','trade_license','image','rating','qualified'];
    syncFieldsToUserBiz($business['id'], $business, $syncFields);

    echo json_encode(['success' => true, 'business' => $business]);
    exit;
    } catch (Throwable $e) {
        jsonResponse(['error' => 'PHP error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine()], 500);
    }
}

// PUT – partial update by id
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid JSON body'], 400);
    }

    // Server-side validation
    if (isset($input['name']) && empty(trim($input['name']))) {
        jsonResponse(['error' => 'Business name cannot be empty'], 400);
    }

    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing business ID'], 400);
    }

    $businesses = loadBusinesses();
    $found = false;
    foreach ($businesses as &$b) {
        if (($b['id'] ?? '') === $id) {
            foreach ($input as $key => $val) {
                if ($key !== 'id') $b[$key] = $val;
            }
            $found = true;
            break;
        }
    }
    unset($b);

    if (!$found) {
        jsonResponse(['error' => 'Business not found'], 404);
    }

    saveBusinesses($businesses);
    $updatedBiz = $businesses[array_search($id, array_column($businesses, 'id'))];
    require_once __DIR__ . '/sync-helpers.php';
    $syncFields = ['name','category','subcategory','shop_name','street','house_number','postal_code','city','state','country','address','description','website','video_url','halal_reason','logo','thumbnail_image_url','photos','latitude','longitude','business_legal_type','business_legal_type_custom','trade_license','image','rating','qualified'];
    syncFieldsToUserBiz($id, $updatedBiz, $syncFields);
    echo json_encode(['success' => true, 'business' => $updatedBiz]);
    exit;
}

// DELETE – remove by id
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing business ID'], 400);
    }

    $businesses = loadBusinesses();
    $found = false;
    $businesses = array_values(array_filter($businesses, function($item) use ($id, &$found) {
        if (($item['id'] ?? '') === $id) { $found = true; return false; }
        return true;
    }));
    if ($found) saveBusinesses($businesses);

    // Also remove from user-businesses.json if linked
    require_once __DIR__ . '/sync-helpers.php';
    $userBizFile = __DIR__ . '/../data/user-businesses.json';
    if (file_exists($userBizFile)) {
        $userBiz = json_decode(file_get_contents($userBizFile), true);
        if (is_array($userBiz)) {
            $newUserBiz = [];
            foreach ($userBiz as $item) {
                if (($item['id'] ?? '') === $id) { $found = true; continue; }
                $newUserBiz[] = $item;
            }
            if (count($newUserBiz) !== count($userBiz)) {
                saveJsonFile($userBizFile, $newUserBiz);
            }
        }
    }

    if (!$found) {
        jsonResponse(['error' => 'Business not found'], 404);
    }

    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
