<?php
error_reporting(0);
ini_set("display_errors", 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$db = getDB();
$user = requireAuth('viewer');

$action = $_GET['action'] ?? 'website';
$groupFilter = 'website';

if ($action === 'aplus') {
    $groupFilter = 'aplus_studio';
} elseif ($action === 'map') {
    $groupFilter = 'map';
} elseif ($action === 'all') {
    $groupFilter = null;
}

// Get page visit counts
$sql = "SELECT 
    group_name,
    page_name,
    COUNT(*) as visit_count,
    COUNT(DISTINCT ip_address) as unique_visitors,
    MIN(timestamp) as first_visit,
    MAX(timestamp) as last_visit
FROM analytics_events";

if ($groupFilter) {
    $sql .= " WHERE group_name = :group";
}

$sql .= " GROUP BY group_name, page_name ORDER BY visit_count DESC";

$stmt = $db->prepare($sql);
if ($groupFilter) {
    $stmt->bindValue(':group', $groupFilter, SQLITE3_TEXT);
}

$result = $stmt->execute();
$pages = [];
while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
    $pages[] = $row;
}

// Get total summary
$summarySQL = "SELECT 
    COUNT(*) as total_visits,
    COUNT(DISTINCT ip_address) as unique_visitors,
    COUNT(DISTINCT page_name) as total_pages,
    MIN(timestamp) as first_visit,
    MAX(timestamp) as last_visit
FROM analytics_events";

if ($groupFilter) {
    $summarySQL .= " WHERE group_name = :group";
}

$summaryStmt = $db->prepare($summarySQL);
if ($groupFilter) {
    $summaryStmt->bindValue(':group', $groupFilter, SQLITE3_TEXT);
}

$summaryRow = $summaryStmt->execute()->fetchArray(SQLITE3_ASSOC);

jsonResponse([
    'success' => true,
    'group' => $groupFilter ?: 'all',
    'summary' => $summaryRow,
    'pages' => $pages
]);
