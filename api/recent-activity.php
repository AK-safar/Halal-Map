<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
header('Content-Type: application/json');

if (!isAdmin()) {
    http_response_code(401);
    echo json_encode(['error' => 'Unauthorized']);
    exit;
}

$activity = [];

// Recent reviews
$reviews = loadJsonFile(DATA_DIR . '/reviews.json');
foreach (array_slice(array_reverse($reviews), 0, 5) as $r) {
    $activity[] = [
        'type' => 'review',
        'title' => 'New Review',
        'message' => ($r['user_name'] ?? 'Someone') . ' left a ' . ($r['rating'] ?? '?') . '-star review',
        'created_at' => $r['created_at'] ?? date('c'),
        'related_id' => $r['business_id'] ?? '',
        'status' => $r['status'] ?? ''
    ];
}

// Recent feedback
$feedback = loadJsonFile(DATA_DIR . '/business-feedback.json');
foreach (array_slice(array_reverse($feedback), 0, 5) as $f) {
    $activity[] = [
        'type' => 'feedback',
        'title' => 'New Feedback',
        'message' => ($f['user_name'] ?? 'Someone') . ' left feedback (' . ($f['rating'] ?? '?') . ' stars)',
        'created_at' => $f['created_at'] ?? date('c'),
        'related_id' => $f['business_id'] ?? '',
        'status' => $f['approved'] ? 'approved' : 'pending'
    ];
}

// Recent job applications
$apps = loadJsonFile(DATA_DIR . '/applications.json');
foreach (array_slice(array_reverse($apps), 0, 5) as $a) {
    $activity[] = [
        'type' => 'application',
        'title' => 'New Job Application',
        'message' => ($a['applicantName'] ?? 'Someone') . ' applied for "' . ($a['jobTitle'] ?? 'a job') . '"',
        'created_at' => $a['submittedAt'] ?? date('c'),
        'related_id' => $a['jobId'] ?? '',
        'status' => $a['status'] ?? 'new'
    ];
}

// Recent pending business submissions
$pending = loadJsonFile(DATA_DIR . '/pending-businesses.json');
foreach (array_slice(array_reverse($pending), 0, 5) as $p) {
    if (($p['status'] ?? '') === 'pending') {
        $activity[] = [
            'type' => 'pending_business',
            'title' => 'New Business Submission',
            'message' => ($p['data']['name'] ?? $p['name'] ?? 'Unknown') . ' submitted for approval',
            'created_at' => $p['created_at'] ?? date('c'),
            'related_id' => $p['id'] ?? '',
            'status' => 'pending'
        ];
    }
}

// Recent notifications (deletion requests, etc.)
$notifs = loadJsonFile(DATA_DIR . '/notifications.json');
foreach (array_slice(array_reverse($notifs), 0, 5) as $n) {
    $activity[] = [
        'type' => $n['type'] ?? 'notification',
        'title' => $n['title'] ?? '',
        'message' => $n['message'] ?? '',
        'created_at' => $n['created_at'] ?? date('c'),
        'related_id' => $n['entity_id'] ?? '',
        'read' => $n['read'] ?? false
    ];
}

// Sort by created_at descending
usort($activity, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));

echo json_encode(array_slice($activity, 0, 20));
