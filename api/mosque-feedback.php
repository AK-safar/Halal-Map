<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
secureSessionStart();

header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Device-Fingerprint, X-Session-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataFile = DATA_DIR . '/mosque-feedback.json';
if (!file_exists($dataFile)) file_put_contents($dataFile, json_encode([]), LOCK_EX);

function loadFeedback() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveFeedback($data) {
    global $dataFile;
    saveJsonFile($dataFile, $data);
}

// GET
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $showAll = ($_GET['all'] ?? '') === '1';
    if ($showAll) {
        $user = getSessionUser();
        if (!$user) jsonResponse(['error' => 'Unauthorized'], 401);
    }

    $feedback = loadFeedback();
    $mosqueId = $_GET['mosque_id'] ?? null;

    if ($mosqueId) {
        $feedback = array_filter($feedback, function($f) use ($mosqueId, $showAll) {
            return ($f['mosque_id'] ?? '') === $mosqueId && ($showAll || !empty($f['approved']));
        });
        $feedback = array_values($feedback);
    } elseif (!$showAll) {
        $feedback = array_filter($feedback, function($f) {
            return !empty($f['approved']);
        });
        $feedback = array_values($feedback);
    }

    echo json_encode($feedback);
    exit;
}

// POST
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();

    if (isset($input['action']) && in_array($input['action'], ['approve', 'reject']) && isset($input['id'])) {
        requireCsrf();
        requireAuth('admin');
        $feedback = loadFeedback();
        $found = false;
        foreach ($feedback as &$f) {
            if (($f['id'] ?? '') === $input['id']) {
                $f['approved'] = $input['action'] === 'approve';
                $found = true;
                break;
            }
        }
        if (!$found) jsonResponse(['error' => 'Feedback not found'], 404);
        saveFeedback($feedback);
        jsonResponse(['success' => true, 'action' => $input['action'], 'id' => $input['id']]);
    }

    if (empty($input['mosque_id']) || !isset($input['rating']) || empty($input['user_name'])) {
        jsonResponse(['error' => 'Missing required fields: mosque_id, rating, user_name'], 400);
    }

    $deviceFingerprint = $_SERVER['HTTP_X_DEVICE_FINGERPRINT'] ?? '';
    $identityHash = computeIdentityHash($deviceFingerprint);
    $placeId = $input['mosque_id'];

    $db = getDB();
    $db->exec('BEGIN IMMEDIATE');

    $stmt = $db->prepare("SELECT id FROM duplicate_review_attempts WHERE api_identity_hash = :hash AND place_id = :pid AND place_type = 'mosque'");
    $stmt->bindValue(':hash', $identityHash, SQLITE3_TEXT);
    $stmt->bindValue(':pid', $placeId, SQLITE3_TEXT);
    if ($stmt->execute()->fetchArray()) {
        $db->exec('ROLLBACK');
        jsonResponse(['success' => false, 'message' => 'Duplicate review not allowed: one review per place.'], 409);
    }

    $ip = getClientIP();
    $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';

    try {
        $stmt2 = $db->prepare("INSERT INTO duplicate_review_attempts (api_identity_hash, place_id, place_type, ip, user_agent, device_info) VALUES (:hash, :pid, 'mosque', :ip, :ua, :fp)");
        $stmt2->bindValue(':hash', $identityHash, SQLITE3_TEXT);
        $stmt2->bindValue(':pid', $placeId, SQLITE3_TEXT);
        $stmt2->bindValue(':ip', $ip, SQLITE3_TEXT);
        $stmt2->bindValue(':ua', $ua, SQLITE3_TEXT);
        $stmt2->bindValue(':fp', $deviceFingerprint, SQLITE3_TEXT);
        $stmt2->execute();
        $db->exec('COMMIT');
    } catch (Exception $e) {
        $db->exec('ROLLBACK');
        jsonResponse(['success' => false, 'message' => 'Duplicate review not allowed: one review per place.'], 409);
    }

    $feedback = loadFeedback();
    $newFeedback = [
        'id' => 'mf_' . time() . '_' . bin2hex(random_bytes(4)),
        'mosque_id' => $placeId,
        'user_name' => substr($input['user_name'], 0, 50),
        'rating' => min(5, max(1, (int)$input['rating'])),
        'comment' => substr($input['comment'] ?? '', 0, 500),
        'created_at' => date('c'),
        'approved' => false,
        'identity_hash' => substr($identityHash, 0, 16),
    ];

    array_unshift($feedback, $newFeedback);
    saveFeedback($feedback);

    jsonResponse(['success' => true, 'feedback' => $newFeedback]);
}

// DELETE
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    requireAuth('admin');
    $input = getJsonInput();
    $id = $input['id'] ?? null;
    if (!$id) jsonResponse(['error' => 'Missing id'], 400);

    $feedback = loadFeedback();
    $filtered = array_values(array_filter($feedback, function($f) use ($id) {
        return ($f['id'] ?? '') !== $id;
    }));

    if (count($filtered) === count($feedback)) {
        jsonResponse(['error' => 'Not found'], 404);
    }

    saveFeedback($filtered);
    jsonResponse(['success' => true]);
}

jsonResponse(['error' => 'Method not allowed'], 405);
