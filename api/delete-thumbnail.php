<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
require_once __DIR__ . '/sync-helpers.php';



function loadJson($file) {
    if (!file_exists($file)) return [];
    $data = json_decode(file_get_contents($file), true);
    return is_array($data) ? $data : [];
}
function saveJson($file, $data) {
    file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

requireCsrf();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

if (!isAdmin() && !isUser()) {
    http_response_code(401);
    echo json_encode(['error' => 'Not authenticated']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON body']);
    exit;
}

$businessId = $input['business_id'] ?? '';
$source = $input['source'] ?? 'admin';

if (!$businessId) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing business_id']);
    exit;
}

if ($source === 'user') {
    $filePath = $dataDir . '/user-businesses.json';
    $businesses = loadJson($filePath);
    $found = false;
    foreach ($businesses as &$b) {
        if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $_SESSION['user_id']) {
            // Delete the physical file
            if (!empty($b['thumbnail_image_url'])) {
                $oldFile = __DIR__ . '/../' . $b['thumbnail_image_url'];
                if (file_exists($oldFile)) @unlink($oldFile);
            }
            $b['thumbnail_image_url'] = '';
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
    saveJson($filePath, $businesses);
    syncFieldToBusinesses($businessId, 'thumbnail_image_url', '');
} else {
    // Admin
    $filePath = $dataDir . '/businesses.json';
    $businesses = loadJson($filePath);
    $found = false;
    foreach ($businesses as &$b) {
        if (($b['id'] ?? '') === $businessId) {
            if (!empty($b['thumbnail_image_url'])) {
                $oldFile = __DIR__ . '/../' . $b['thumbnail_image_url'];
                if (file_exists($oldFile)) @unlink($oldFile);
            }
            $b['thumbnail_image_url'] = '';
            $found = true;
            break;
        }
    }
    unset($b);
    if (!$found) {
        http_response_code(404);
        echo json_encode(['error' => 'Business not found']);
        exit;
    }
    saveJson($filePath, $businesses);
    syncFieldToUserBiz($businessId, 'thumbnail_image_url', '');
}

echo json_encode(['success' => true]);
