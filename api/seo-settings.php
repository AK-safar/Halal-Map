<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/../inc/seo.php';
secureSessionStart();
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $settings = getSeoSettings();
    echo json_encode([
        'success' => true,
        'settings' => $settings
    ]);
    exit;
}

if ($method === 'POST') {
    try {
        requireCsrf();
        requireAdmin();
    } catch (Exception $e) {
        jsonResponse(['error' => 'Auth error: ' . $e->getMessage()], 403);
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || !is_array($input)) {
        jsonResponse(['error' => 'Invalid request body'], 400);
    }

    try {
        updateSeoSettings($input);
        jsonResponse(['success' => true]);
    } catch (Exception $e) {
        jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
    }
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
