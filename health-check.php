<?php
$dbOk = false;
try {
    $db = new SQLite3(__DIR__ . '/data/halal-map.db', SQLITE3_OPEN_READONLY);
    $dbOk = true;
} catch (Exception $e) {}

$dataWritable = is_writable(__DIR__ . '/data');

header('Content-Type: application/json');
http_response_code($dbOk && $dataWritable ? 200 : 503);
echo json_encode([
    'status' => $dbOk && $dataWritable ? 'ok' : 'degraded',
    'db' => $dbOk ? 'ok' : 'error',
    'data_writable' => $dataWritable ? 'ok' : 'not writable',
]);
