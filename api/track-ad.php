<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

// Only accept POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

// Simple IP-based rate limiting: max 60 requests per minute per IP
$ip = getClientIP();
$rateFile = sys_get_temp_dir() . '/ad_track_' . hash('sha256', $ip);
$rateData = @file_get_contents($rateFile);
$rate = $rateData ? json_decode($rateData, true) : ['count' => 0, 'reset' => time() + 60];
if ($rate['reset'] < time()) $rate = ['count' => 0, 'reset' => time() + 60];
$rate['count']++;
if ($rate['count'] > 60) {
    jsonResponse(['error' => 'Rate limit exceeded'], 429);
}
file_put_contents($rateFile, json_encode($rate), LOCK_EX);

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/ad-events.json';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0755, true);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    jsonResponse(['error' => 'Invalid JSON'], 400);
}

$events = [];
if (file_exists($dataFile)) {
    $events = json_decode(file_get_contents($dataFile), true);
    if (!is_array($events)) $events = [];
}

$events[] = [
    'business_id' => substr(trim($input['business_id'] ?? ''), 0, 100),
    'action' => substr(trim($input['action'] ?? ''), 0, 50),
    'ts' => $input['ts'] ?? date('c'),
    'page' => substr(trim($input['page'] ?? 'map'), 0, 50),
    'server_ts' => date('c')
];

// Keep only last 10000 events
if (count($events) > 10000) {
    $events = array_slice($events, -10000);
}

file_put_contents($dataFile, json_encode($events, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);

echo json_encode(['success' => true]);
