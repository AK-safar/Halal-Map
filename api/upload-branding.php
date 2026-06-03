<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

try {
    requireCsrf();
    requireAdmin();
} catch (Exception $e) {
    jsonResponse(['error' => 'Auth error: ' . $e->getMessage()], 403);
}

$uploadDir = __DIR__ . '/../media/branding/';
if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

$field = $_POST['field'] ?? '';
if (!$field || empty($_FILES['file'])) {
    jsonResponse(['error' => 'Missing field name or file'], 400);
}

$file = $_FILES['file'];
if ($file['error'] !== UPLOAD_ERR_OK) {
    jsonResponse(['error' => 'Upload error code: ' . $file['error']], 400);
}

$ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
$allowedExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'ico'];
if (!in_array($ext, $allowedExts)) {
    jsonResponse(['error' => 'Invalid file type: ' . $ext], 400);
}

$maxSize = 5 * 1024 * 1024;
if ($file['size'] > $maxSize) {
    jsonResponse(['error' => 'File too large (max 5MB)'], 400);
}

$filename = $field . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$dest = $uploadDir . $filename;

if (!move_uploaded_file($file['tmp_name'], $dest)) {
    jsonResponse(['error' => 'Failed to save file'], 500);
}

$url = 'media/branding/' . $filename;

// Delete old file for this field
try {
    $db = getDB();
    $stmt = $db->prepare("SELECT value FROM seo_settings WHERE key = :key");
    $stmt->bindValue(':key', $field, SQLITE3_TEXT);
    $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    if ($row && !empty($row['value']) && strpos($row['value'], 'media/branding/') === 0) {
        $oldPath = __DIR__ . '/../' . $row['value'];
        if (file_exists($oldPath)) @unlink($oldPath);
    }
} catch (Exception $e) {}

jsonResponse(['success' => true, 'url' => $url]);
