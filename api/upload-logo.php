<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$uploadDir = __DIR__ . '/../media/businesses/';
require_once __DIR__ . '/sync-helpers.php';
@ini_set('upload_max_filesize', '20M');
@ini_set('post_max_size', '20M');
if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);
if (!is_writable($uploadDir)) {
    http_response_code(500);
    echo json_encode(['error' => 'Upload directory is not writable']);
    exit;
}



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

$businessId = $_POST['business_id'] ?? '';
$source = $_POST['source'] ?? 'admin';

if (!$businessId) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing business_id']);
    exit;
}

// Handle remove action (JSON body)
$input = json_decode(file_get_contents('php://input'), true);
if (!empty($input['remove'])) {
    if ($source === 'user') {
        $filePath = $dataDir . '/user-businesses.json';
        $businesses = loadJson($filePath);
        $found = false;
        foreach ($businesses as &$b) {
            if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $_SESSION['user_id']) {
                if (!empty($b['logo'])) { $oldFile = __DIR__ . '/../' . $b['logo']; if (file_exists($oldFile)) @unlink($oldFile); }
                $b['logo'] = '';
                $found = true;
                break;
            }
        }
        unset($b);
        if (!$found) { http_response_code(404); echo json_encode(['error' => 'Business not found']); exit; }
        saveJson($filePath, $businesses);
        syncFieldToBusinesses($businessId, 'logo', '');
    }
    echo json_encode(['success' => true]);
    exit;
}

if (empty($_FILES['logo'])) {
    http_response_code(400);
    echo json_encode(['error' => 'No logo file uploaded']);
    exit;
}

$file = $_FILES['logo'];

if ($file['error'] !== UPLOAD_ERR_OK) {
    $errors = [
        UPLOAD_ERR_INI_SIZE => 'File exceeds server upload limit (' . ini_get('upload_max_filesize') . ')',
        UPLOAD_ERR_FORM_SIZE => 'File exceeds form size limit',
        UPLOAD_ERR_PARTIAL => 'File was only partially uploaded',
        UPLOAD_ERR_NO_FILE => 'No file was uploaded',
        UPLOAD_ERR_NO_TMP_DIR => 'Server missing temporary folder',
        UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk',
        UPLOAD_ERR_EXTENSION => 'File upload stopped by extension',
    ];
    $msg = $errors[$file['error']] ?? 'Unknown upload error (' . $file['error'] . ')';
    http_response_code(400);
    echo json_encode(['error' => $msg]);
    exit;
}

$ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
$allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

if (!in_array($ext, $allowed)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid file type. Allowed: ' . implode(', ', $allowed)]);
    exit;
}

$mime = detectMimeType($file['tmp_name']);
$allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
if (!in_array($mime, $allowedMimes)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid file content. Only images allowed.']);
    exit;
}

if ($file['size'] > 10 * 1024 * 1024) {
    http_response_code(400);
    echo json_encode(['error' => 'File too large. Maximum 10MB']);
    exit;
}

$filename = 'logo_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$dest = $uploadDir . $filename;

if (!move_uploaded_file($file['tmp_name'], $dest)) {
    $details = !is_writable($uploadDir) ? 'Directory not writable' : 'Unknown error';
    http_response_code(500);
    echo json_encode(['error' => 'Failed to save file: ' . $details]);
    exit;
}

$logoUrl = 'media/businesses/' . $filename;

if ($source === 'user') {
    $filePath = $dataDir . '/user-businesses.json';
    $businesses = loadJson($filePath);
    $found = false;
    foreach ($businesses as &$b) {
        if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $_SESSION['user_id']) {
            if (!empty($b['logo'])) { $oldFile = __DIR__ . '/../' . $b['logo']; if (file_exists($oldFile)) @unlink($oldFile); }
            $b['logo'] = $logoUrl;
            $found = true;
            break;
        }
    }
    unset($b);
    if (!$found) { @unlink($dest); http_response_code(404); echo json_encode(['error' => 'Business not found or access denied']); exit; }
    saveJson($filePath, $businesses);
    syncFieldToBusinesses($businessId, 'logo', $logoUrl);
} else {
    $filePath = $dataDir . '/businesses.json';
    $businesses = loadJson($filePath);
    $found = false;
    foreach ($businesses as &$b) {
        if (($b['id'] ?? '') === $businessId) {
            if (!empty($b['logo'])) { $oldFile = __DIR__ . '/../' . $b['logo']; if (file_exists($oldFile)) @unlink($oldFile); }
            $b['logo'] = $logoUrl;
            $found = true;
            break;
        }
    }
    unset($b);
    if (!$found) { @unlink($dest); http_response_code(404); echo json_encode(['error' => 'Business not found']); exit; }
    saveJson($filePath, $businesses);
    syncFieldToUserBiz($businessId, 'logo', $logoUrl);
}

echo json_encode(['success' => true, 'url' => $logoUrl]);
