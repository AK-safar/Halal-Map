<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

secureSessionStart();

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function loadMosques() {
    $dataFile = __DIR__ . '/../data/mosques.json';
    return loadJsonFile($dataFile);
}

function saveMosques($mosques) {
    $dataFile = __DIR__ . '/../data/mosques.json';
    saveJsonFile($dataFile, $mosques);
}

// GET – return all non-commercial mosque promotions
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $mosques = loadMosques();
    $result = [];
    $mosqueId = $_GET['mosque_id'] ?? null;
    $type = $_GET['type'] ?? null;

    foreach ($mosques as $m) {
        if ($mosqueId && ($m['id'] ?? '') !== $mosqueId) continue;
        $promotions = $m['promotions'] ?? [];
        foreach ($promotions as $p) {
            if ($type && ($p['type'] ?? '') !== $type) continue;
            $p['mosque_id'] = $m['id'];
            $p['mosque_name'] = $m['name'];
            $p['mosque_city'] = $m['city'] ?? '';
            $result[] = $p;
        }
    }

    echo json_encode($result);
    exit;
}

// POST – add a promotion to a mosque
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['mosque_id'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing mosque_id']);
        exit;
    }

    $title = trim($input['title'] ?? '');
    if (empty($title)) {
        jsonResponse(['error' => 'Promotion title is required'], 400);
    }

    $allowedTypes = ['charity', 'volunteer', 'community', 'educational'];
    $type = $input['type'] ?? '';
    if (!in_array($type, $allowedTypes)) {
        jsonResponse(['error' => 'Invalid promotion type. Allowed: ' . implode(', ', $allowedTypes)], 400);
    }

    $mosques = loadMosques();
    $found = false;
    foreach ($mosques as &$m) {
        if (($m['id'] ?? '') === $input['mosque_id']) {
            $promotions = $m['promotions'] ?? [];
            $promotions[] = [
                'id' => 'promo_' . time() . '_' . bin2hex(random_bytes(4)),
                'type' => $type,
                'title' => $input['title'] ?? '',
                'description' => $input['description'] ?? '',
                'start_date' => $input['start_date'] ?? date('c'),
                'end_date' => $input['end_date'] ?? null,
                'contact' => $input['contact'] ?? '',
                'url' => $input['url'] ?? '',
                'created_at' => date('c')
            ];
            $m['promotions'] = $promotions;
            $found = true;
            break;
        }
    }
    unset($m);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Mosque not found']);
        exit;
    }

    saveMosques($mosques);
    echo json_encode(['success' => true]);
    exit;
}

// DELETE – remove a promotion
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAdmin();
    $input = json_decode(file_get_contents('php://input'), true);
    if (empty($input['mosque_id']) || empty($input['promotion_id'])) {
        jsonResponse(['error' => 'Missing mosque_id or promotion_id'], 400);
    }

    $mosques = loadMosques();
    $found = false;
    foreach ($mosques as &$m) {
        if (($m['id'] ?? '') === $input['mosque_id']) {
            $promotions = $m['promotions'] ?? [];
            $count = count($promotions);
            $promotions = array_values(array_filter($promotions, function($p) use ($input) {
                return ($p['id'] ?? '') !== $input['promotion_id'];
            }));
            if (count($promotions) !== $count) {
                $m['promotions'] = $promotions;
                $found = true;
            }
            break;
        }
    }
    unset($m);

    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Promotion not found']);
        exit;
    }

    saveMosques($mosques);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
