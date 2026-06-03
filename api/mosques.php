<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

secureSessionStart();

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/mosques.json';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

function loadMosques() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveMosques($mosques) {
    global $dataFile;
    saveJsonFile($dataFile, $mosques);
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
    $ctx = stream_context_create([
        'http' => [
            'header' => "User-Agent: AkramSafarWebsite/1.0 (https://www.akramsafar.de)\r\nReferer: https://www.akramsafar.de\r\n",
            'timeout' => 5,
        ]
    ]);
    $response = @file_get_contents($url, false, $ctx);
    if ($response === false) return null;
    $data = json_decode($response, true);
    if (!is_array($data) || count($data) === 0) return null;
    return [
        'latitude' => (float)$data[0]['lat'],
        'longitude' => (float)$data[0]['lon']
    ];
}

// GET – return all mosques, or single mosque by id
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $mosques = loadMosques();
    $id = $_GET['id'] ?? null;
    if ($id) {
        $found = null;
        foreach ($mosques as $m) {
            if (($m['id'] ?? '') === $id) { $found = $m; break; }
        }
        if ($found) {
            echo json_encode($found);
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'Mosque not found']);
        }
    } else {
        echo json_encode($mosques);
    }
    exit;
}

// POST – create or update
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid JSON body'], 400);
    }

    $name = trim($input['name'] ?? '');
    if (empty($name)) {
        jsonResponse(['error' => 'Mosque name is required'], 400);
    }

    $mosques = loadMosques();
    $isUpdate = !empty($input['id']);

    $existing = null;
    if ($isUpdate) {
        foreach ($mosques as $m) {
            if (($m['id'] ?? '') === $input['id']) { $existing = $m; break; }
        }
    }

    $from = function($key, $default = '') use ($input, $existing) {
        if (array_key_exists($key, $input)) return $input[$key];
        if ($existing !== null && array_key_exists($key, $existing)) return $existing[$key];
        return $default;
    };

    $mosque = [
        'id' => $from('id', 'mosque_' . time() . '_' . bin2hex(random_bytes(4))),
        'name' => $from('name', ''),
        'address' => $from('address', buildFullAddress($input)),
        'street' => $from('street', ''),
        'house_number' => $from('house_number', ''),
        'postal_code' => $from('postal_code', ''),
        'city' => $from('city', ''),
        'latitude' => $from('latitude', null),
        'longitude' => $from('longitude', null),
        'description' => $from('description', ''),
        'image' => $from('image', ''),
        'photos' => $from('photos', []),
        'video_url' => $from('video_url', ''),
        'website' => $from('website', ''),
        'prayer_method' => $from('prayer_method', 3),
        'promotions' => $from('promotions', []),
        'events' => $from('events', []),
        'created_at' => $from('created_at', date('c'))
    ];

    // Auto-geocode if lat/lng missing and address exists
    if (empty($mosque['latitude']) || empty($mosque['longitude'])) {
        if (!empty($mosque['address'])) {
            $coords = geocodeAddress($mosque['address']);
            if ($coords) {
                $mosque['latitude'] = $coords['latitude'];
                $mosque['longitude'] = $coords['longitude'];
            }
        }
    }

    if ($isUpdate) {
        $mosques = array_filter($mosques, function($item) use ($input) {
            return ($item['id'] ?? '') !== $input['id'];
        });
        $mosques = array_values($mosques);
    }

    $mosques[] = $mosque;
    saveMosques($mosques);

    echo json_encode(['success' => true, 'mosque' => $mosque]);
    exit;
}

// DELETE – remove by id
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? null;
    if (!$id) {
        jsonResponse(['error' => 'Missing mosque ID'], 400);
    }

    $mosques = loadMosques();
    $initialCount = count($mosques);
    $mosques = array_values(array_filter($mosques, function($item) use ($id) {
        return ($item['id'] ?? '') !== $id;
    }));

    if (count($mosques) === $initialCount) {
        http_response_code(404);
        echo json_encode(['error' => 'Mosque not found']);
        exit;
    }

    saveMosques($mosques);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
