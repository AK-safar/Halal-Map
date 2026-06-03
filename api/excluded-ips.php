<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Session-Token, X-CSRF-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

try {
$db = getDB();

// All endpoints require admin auth
$user = requireAuth('admin');

function validateIP(&$ip) {
    $ip = strtolower(trim($ip));
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) return 'v4';
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) return 'v6';
    return false;
}

// ===== GET: List excluded IPs =====
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $result = $db->query("SELECT id, ip, ip_hash, label, created_at FROM excluded_ips ORDER BY id DESC");
    $rows = [];
    while ($r = $result->fetchArray(SQLITE3_ASSOC)) $rows[] = $r;
    jsonResponse(['success' => true, 'data' => $rows]);
}

// ===== POST: Add a new excluded IP =====
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $ip = trim($input['ip'] ?? '');
    $label = trim($input['label'] ?? '');

    if (!$ip) {
        jsonResponse(['success' => false, 'error' => 'Invalid IP address'], 400);
    }

    $ipType = validateIP($ip);
    if (!$ipType) {
        jsonResponse(['success' => false, 'error' => 'Invalid IP address'], 400);
    }

    $ipHash = hashIP($ip);
    $label = $label ?: $ip;

    try {
        // Atomic insert-or-ignore handles race conditions
        $stmt = $db->prepare("INSERT OR IGNORE INTO excluded_ips (ip, ip_hash, label) VALUES (:ip, :hash, :label)");
        $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
        $stmt->bindValue(':hash', $ipHash, SQLITE3_TEXT);
        $stmt->bindValue(':label', $label, SQLITE3_TEXT);
        $stmt->execute();

        $changed = $db->changes();
        if ($changed === 0) {
            jsonResponse(['success' => false, 'error' => 'IP already exists'], 409);
        }
        jsonResponse(['success' => true, 'message' => 'IP added successfully']);
    } catch (\Throwable $e) {
        $err = $e->getMessage();
        error_log("excluded-ips POST error: $err");
        jsonResponse(['success' => false, 'error' => $err], 500);
    }
}

// ===== PUT: Update label for an excluded IP =====
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = (int)($input['id'] ?? 0);
    $label = trim($input['label'] ?? '');

    if (!$id) {
        jsonResponse(['success' => false, 'error' => 'ID required'], 400);
    }

    try {
        $stmt = $db->prepare("UPDATE excluded_ips SET label = :label WHERE id = :id");
        $stmt->bindValue(':label', $label, SQLITE3_TEXT);
        $stmt->bindValue(':id', $id, SQLITE3_INTEGER);
        $stmt->execute();

        if ($db->changes() === 0) {
            jsonResponse(['success' => false, 'error' => 'Excluded IP not found'], 404);
        }
        jsonResponse(['success' => true, 'message' => 'Label updated successfully']);
    } catch (\Throwable $e) {
        jsonResponse(['success' => false, 'error' => 'Failed to update label'], 500);
    }
}

// ===== DELETE: Remove an excluded IP =====
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = (int)($input['id'] ?? 0);
    $ip = trim($input['ip'] ?? '');

    if (!$id && !$ip) {
        jsonResponse(['success' => false, 'error' => 'Provide id or ip'], 400);
    }

    try {
        if ($id) {
            $stmt = $db->prepare("DELETE FROM excluded_ips WHERE id = :id");
            $stmt->bindValue(':id', $id, SQLITE3_INTEGER);
        } else {
            $ip = strtolower(trim($ip));
            $ipHash = hashIP($ip);
            $stmt = $db->prepare("DELETE FROM excluded_ips WHERE ip = :ip OR ip_hash = :hash");
            $stmt->bindValue(':ip', $ip, SQLITE3_TEXT);
            $stmt->bindValue(':hash', $ipHash, SQLITE3_TEXT);
        }
        $stmt->execute();

        if ($db->changes() === 0) {
            jsonResponse(['success' => false, 'error' => 'Excluded IP not found'], 404);
        }
        jsonResponse(['success' => true, 'message' => 'IP removed from exclusion list']);
    } catch (\Throwable $e) {
        jsonResponse(['success' => false, 'error' => 'Failed to remove IP'], 500);
    }
}

jsonResponse(['success' => false, 'error' => 'Method not allowed'], 405);

} catch (\Throwable $e) {
    error_log("excluded-ips fatal: " . $e->getMessage());
    jsonResponse(['success' => false, 'error' => 'Server error: ' . $e->getMessage()], 500);
}
