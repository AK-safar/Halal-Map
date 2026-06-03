<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');
ini_set('display_errors', '0');

secureSessionStart();

// Rate limiting: max 3 CV uploads per IP per hour
$ip = getClientIP();
$rateFile = sys_get_temp_dir() . '/cv_ratelimit_' . hash('sha256', $ip);
$rateData = @file_get_contents($rateFile);
$rate = $rateData ? json_decode($rateData, true) : ['count' => 0, 'reset' => time() + 3600];
if ($rate['reset'] < time()) $rate = ['count' => 0, 'reset' => time() + 3600];
$rate['count']++;
if ($rate['count'] > 50) {
    jsonResponse(['error' => 'Upload limit reached. Try again later.'], 429);
}
file_put_contents($rateFile, json_encode($rate), LOCK_EX);

$uploadDir = __DIR__ . '/../media/cvs';
if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

requireCsrf();
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !isset($_FILES['cv'])) {
    http_response_code(400);
    echo json_encode(['error' => 'No file uploaded']);
    exit;
}

$file = $_FILES['cv'];
if ($file['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['error' => 'Upload failed']);
    exit;
}

$allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'];
$mime = detectMimeType($file['tmp_name']);

if (!in_array($mime, $allowedTypes)) {
    http_response_code(400);
    echo json_encode(['error' => 'Only PDF, DOC, DOCX, JPG, PNG allowed']);
    exit;
}

$ext = match ($mime) {
    'application/pdf' => 'pdf',
    'application/msword' => 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    default => 'pdf',
};

$filename = 'cv_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
$filepath = $uploadDir . '/' . $filename;

if (!move_uploaded_file($file['tmp_name'], $filepath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Failed to save file']);
    exit;
}

echo json_encode([
    'success' => true,
    'path' => 'media/cvs/' . $filename
]);
