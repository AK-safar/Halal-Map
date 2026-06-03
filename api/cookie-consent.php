<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON']);
    exit;
}

$db = getDB();

// Try to associate with logged-in user from session
$userId = null;
$user = getSessionUser();
if ($user && isset($user['user_id'])) {
    $userId = (int)$user['user_id'];
} elseif ($user && isset($user['id'])) {
    $userId = (int)$user['id'];
}

$preferences = isset($input['preferences']) ? json_encode($input['preferences']) : '{}';
$status = $input['status'] ?? 'accepted';
$policyVersion = $input['policyVersion'] ?? '1.0';
$consentedAt = $input['timestamp'] ?? date('c');
$url = $input['url'] ?? '';
$ip = getClientIP();

$stmt = $db->prepare("INSERT INTO cookie_consents (user_id, preferences, status, policy_version, consented_at, ip_address, page_url) VALUES (:uid, :prefs, :status, :version, :consented_at, :ip, :url)");
$stmt->bindValue(':uid', $userId, SQLITE3_INTEGER);
$stmt->bindValue(':prefs', $preferences, SQLITE3_TEXT);
$stmt->bindValue(':status', $status, SQLITE3_TEXT);
$stmt->bindValue(':version', $policyVersion, SQLITE3_TEXT);
$stmt->bindValue(':consented_at', $consentedAt, SQLITE3_TEXT);
$stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
$stmt->bindValue(':url', $url, SQLITE3_TEXT);
$stmt->execute();

echo json_encode(['success' => true]);
