<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$file = $dataDir . '/categories.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function load() {
    global $file;
    return loadJsonFile($file);
}

function save($data) {
    global $file;
    saveJsonFile($file, $data);
}



$method = $_SERVER['REQUEST_METHOD'];

// GET — list all categories
if ($method === 'GET') {
    echo json_encode(load());
    exit;
}

// POST — save all categories (admin only)
if ($method === 'POST') {
    requireCsrf();
    if (!isAdmin()) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'Invalid data']);
        exit;
    }
    // validate each entry
    foreach ($input as &$cat) {
        if (empty($cat['id']) || empty($cat['label'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Each category needs id and label']);
            exit;
        }
        if (!isset($cat['subcategories']) || !is_array($cat['subcategories'])) {
            $cat['subcategories'] = [];
        }
    }
    unset($cat);
    save($input);
    echo json_encode(['success' => true, 'categories' => $input]);
    exit;
}
