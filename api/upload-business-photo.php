<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

secureSessionStart();

// Require admin or logged-in user
$user = getSessionUser();
if (!$user && empty($_SESSION['admin_logged_in']) && empty($_SESSION['user_logged_in'])) {
    jsonResponse(['error' => 'Authentication required'], 401);
}

$mediaDir = __DIR__ . '/../media/businesses';
if (!is_dir($mediaDir)) mkdir($mediaDir, 0755, true);

requireCsrf();
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !isset($_FILES['photo'])) {
    http_response_code(400);
    echo json_encode(['error' => 'No file uploaded']);
    exit;
}

$file = $_FILES['photo'];
if ($file['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['error' => 'Upload failed']);
    exit;
}

$allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
$mime = detectMimeType($file['tmp_name']);

if (!in_array($mime, $allowedTypes)) {
    http_response_code(400);
    echo json_encode(['error' => 'Only JPG, PNG, WebP, GIF allowed']);
    exit;
}

$ext = match ($mime) {
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
    default => 'jpg',
};

$filename = 'biz_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$filepath = $mediaDir . '/' . $filename;

if (!move_uploaded_file($file['tmp_name'], $filepath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Failed to save file']);
    exit;
}

echo json_encode([
    'success' => true,
    'path' => 'media/businesses/' . $filename
]);
