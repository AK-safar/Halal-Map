<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$dataDir = __DIR__ . '/../data';
$reportsFile = $dataDir . '/story-reports.json';

function loadReports() {
    global $reportsFile;
    return loadJsonFile($reportsFile);
}

function saveReports($reports) {
    global $reportsFile;
    saveJsonFile($reportsFile, $reports);
}

function jsonOut($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}





function getUserId() {
    return $_SESSION['user_id'] ?? null;
}

function getUserName() {
    return $_SESSION['user_name'] ?? 'Anonymous';
}

function loadUserBusinesses() {
    return loadJsonFile(__DIR__ . '/../data/user-businesses.json');
}

function deleteStoryFiles($story) {
    if (!empty($story['media_urls']) && is_array($story['media_urls'])) {
        foreach ($story['media_urls'] as $path) {
            $full = __DIR__ . '/../' . $path;
            if (file_exists($full)) @unlink($full);
        }
    }
    $dir = __DIR__ . '/../media/business-stories/' . $story['business_id'];
    if (is_dir($dir)) {
        $files = glob($dir . '/*');
        foreach ($files as $f) @unlink($f);
        @rmdir($dir);
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// POST — submit a new report
if ($method === 'POST') {
    requireCsrf();
    if (!isAdmin() && !isUser()) {
        jsonOut(['error' => 'Authentication required'], 401);
    }

    $input = json_decode(file_get_contents('php://input'), true);
    $storyId = $input['story_id'] ?? '';
    $reason = $input['reason'] ?? '';
    $comment = trim($input['comment'] ?? '');

    if (!$storyId || !$reason) {
        jsonOut(['error' => 'story_id and reason are required'], 400);
    }

    $validReasons = [
        'inappropriate_content', 'non_halal', 'offensive_language',
        'hate_speech', 'spam_scam', 'misleading', 'copyright_violation',
        'violence', 'illegal_activity', 'other'
    ];
    if (!in_array($reason, $validReasons)) {
        jsonOut(['error' => 'Invalid reason'], 400);
    }

    if (strlen($comment) > 500) {
        jsonOut(['error' => 'Comment too long (max 500 characters)'], 400);
    }

    // Verify story exists and is active (SQLite)
    $db = getDB();
    $stmt = $db->prepare("SELECT id, business_id, expires_at, is_active FROM stories WHERE id = :id");
    $stmt->bindValue(':id', $storyId, SQLITE3_TEXT);
    $storyRow = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    if (!$storyRow || !$storyRow['is_active'] || ($storyRow['expires_at'] && strtotime($storyRow['expires_at']) <= time())) {
        jsonOut(['error' => 'Story not found or expired'], 404);
    }

    // Look up business name for this story
    $storyBizId = $storyRow['business_id'] ?? '';
    $storyBizName = 'Unknown';
    if ($storyBizId) {
        $bizFiles = [
            __DIR__ . '/../data/businesses.json',
            __DIR__ . '/../data/user-businesses.json'
        ];
        foreach ($bizFiles as $bf) {
            if (!file_exists($bf)) continue;
            $list = json_decode(file_get_contents($bf), true) ?: [];
            foreach ($list as $b) {
                if (($b['id'] ?? '') === $storyBizId) {
                    $storyBizName = $b['name'] ?? $b['shop_name'] ?? 'Unknown';
                    break 2;
                }
            }
        }
    }

    // Check duplicate report
    $reports = loadReports();
    $userId = getUserId();
    foreach ($reports as $r) {
        if ($r['story_id'] === $storyId && $r['reported_by_user_id'] === $userId && $r['status'] !== 'dismissed') {
            jsonOut(['error' => 'You have already reported this story'], 409);
        }
    }

    $report = [
        'id' => 'rpt_' . bin2hex(random_bytes(8)),
        'story_id' => $storyId,
        'business_id' => $storyBizId,
        'business_name' => $storyBizName,
        'reported_by_user_id' => $userId,
        'reported_by_name' => getUserName(),
        'reason' => $reason,
        'comment' => $comment,
        'status' => 'pending',
        'reviewed_by_admin_id' => null,
        'reviewed_at' => null,
        'admin_notes' => null,
        'created_at' => date('c')
    ];

    $reports[] = $report;
    saveReports($reports);

    // Auto-hide story if 3+ pending reports (SQLite)
    $pendingCount = 0;
    foreach ($reports as $r) {
        if ($r['story_id'] === $storyId && $r['status'] === 'pending') {
            $pendingCount++;
        }
    }
    if ($pendingCount >= 3) {
        $upd = $db->prepare("UPDATE stories SET is_active = 0, auto_hidden = 1 WHERE id = :id");
        $upd->bindValue(':id', $storyId, SQLITE3_TEXT);
        $upd->execute();
    }

    // Notify admins
    notifyAdmins('story_report', 'New Story Report', "A story for \"$storyBizName\" was reported for \"" . str_replace('_', ' ', $reason) . '".', $report['id'], 'medium', 'reports');
    // Notify business owner
    notifyBusinessOwner($storyBizId, 'story_report', 'Story Reported', "Your story was reported for \"" . str_replace('_', ' ', $reason) . '".', $report['id'], 'medium', 'reports');

    jsonOut(['success' => true, 'report' => $report]);
}

// GET — list reports
if ($method === 'GET') {
    $action = $_GET['action'] ?? '';

    if ($action === 'check-story') {
        $storyId = $_GET['story_id'] ?? '';
        if (!$storyId) jsonOut(['error' => 'story_id required'], 400);
        if (!isUser() && !isAdmin()) {
            jsonOut(['reported' => false, 'reason' => null]);
        }
        $reports = loadReports();
        $userId = getUserId();
        foreach ($reports as $r) {
            if ($r['story_id'] === $storyId && $r['reported_by_user_id'] === $userId && $r['status'] !== 'dismissed') {
                jsonOut(['reported' => true, 'reason' => $r['reason']]);
            }
        }
        jsonOut(['reported' => false, 'reason' => null]);
    }

    if (!isAdmin()) {
        $reports = loadReports();
        $myBizIds = [];
        $myBizNames = [];
        $ubFile = __DIR__ . '/../data/user-businesses.json';
        if (file_exists($ubFile)) {
            $ubList = json_decode(file_get_contents($ubFile), true) ?: [];
            foreach ($ubList as $ub) {
                if (($ub['user_id'] ?? '') === ($_SESSION['user_id'] ?? '')) {
                    $myBizIds[] = $ub['id'];
                    if (!empty($ub['name'])) $myBizNames[] = $ub['name'];
                }
            }
        }

        if (empty($myBizIds)) {
            // Normal user with no businesses — show reports they submitted
            $userId = getUserId();
            $reports = array_values(array_filter($reports, function($r) use ($userId) {
                return ($r['reported_by_user_id'] ?? '') === $userId;
            }));
        } else {
            // Business user — show reports about their businesses
            $reports = array_values(array_filter($reports, function($r) use ($myBizIds, $myBizNames) {
                if (!empty($r['business_id']) && in_array($r['business_id'], $myBizIds)) return true;
                if (empty($r['business_id']) && !empty($r['business_name']) && in_array($r['business_name'], $myBizNames)) return true;
                return false;
            }));
        }
        jsonOut($reports);
    }

    $reports = loadReports();

    // Attach story info (SQLite)
    $db = getDB();
    $res = $db->query("SELECT id, story_type, media_urls, business_id, created_at, is_active FROM stories");
    $storyMap = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $storyMap[$row['id']] = $row;
    }

    // Load businesses for name resolution
    $bizFile = __DIR__ . '/../data/businesses.json';
    $businesses = [];
    if (file_exists($bizFile)) {
        $businesses = json_decode(file_get_contents($bizFile), true) ?: [];
    }
    $bizMap = [];
    foreach ($businesses as $b) {
        $bizMap[$b['id']] = $b['name'] ?? $b['id'];
    }
    $userBizFile = __DIR__ . '/../data/user-businesses.json';
    if (file_exists($userBizFile)) {
        $userBiz = json_decode(file_get_contents($userBizFile), true) ?: [];
        foreach ($userBiz as $b) {
            $bizMap[$b['id']] = $b['name'] ?? $b['id'] ?? $b['shop_name'] ?? $b['id'];
        }
    }

    $reports = array_map(function($r) use ($storyMap, $bizMap) {
        $s = $storyMap[$r['story_id']] ?? null;
        $r['story_info'] = $s ? [
            'story_type' => $s['story_type'],
            'media_urls' => is_string($s['media_urls']) ? json_decode($s['media_urls'], true) ?? [] : ($s['media_urls'] ?? []),
            'business_id' => $s['business_id'],
            'created_at' => $s['created_at'],
            'is_active' => (bool)$s['is_active']
        ] : null;
        // Backward compat: fill business_id from story_info if missing
        if (empty($r['business_id']) && $s) {
            $r['business_id'] = $s['business_id'];
        }
        // Use stored business_name if available, otherwise resolve from story
        if (empty($r['business_name'])) {
            $r['business_name'] = $s ? ($bizMap[$s['business_id']] ?? 'Unknown') : 'Unknown';
        }
        return $r;
    }, $reports);

    // Filters
    $status = $_GET['status'] ?? '';
    $reason = $_GET['reason'] ?? '';
    $search = $_GET['search'] ?? '';

    if ($status) {
        $reports = array_values(array_filter($reports, function($r) use ($status) {
            return $r['status'] === $status;
        }));
    }
    if ($reason) {
        $reports = array_values(array_filter($reports, function($r) use ($reason) {
            return $r['reason'] === $reason;
        }));
    }
    if ($search) {
        $s = strtolower($search);
        $reports = array_values(array_filter($reports, function($r) use ($s) {
            return strpos(strtolower($r['reported_by_name'] ?? ''), $s) !== false
                || strpos(strtolower($r['business_name'] ?? ''), $s) !== false
                || strpos(strtolower($r['reason'] ?? ''), $s) !== false
                || strpos(strtolower($r['comment'] ?? ''), $s) !== false;
        }));
    }

    // Sort by newest first
    usort($reports, function($a, $b) {
        return strtotime($b['created_at']) - strtotime($a['created_at']);
    });

    jsonOut($reports);
}

// PUT — moderate a report (admin only)
if ($method === 'PUT') {
    if (!isAdmin()) {
        jsonOut(['error' => 'Unauthorized'], 403);
    }
    requireCsrf();

    $input = json_decode(file_get_contents('php://input'), true);
    $reportId = $input['id'] ?? '';
    $newStatus = $input['status'] ?? '';
    $adminNotes = trim($input['admin_notes'] ?? '');

    if (!$reportId) {
        jsonOut(['error' => 'Invalid request'], 400);
    }

    $reports = loadReports();
    $found = false;

    foreach ($reports as $i => $r) {
        if ($r['id'] === $reportId) {
            if ($newStatus && in_array($newStatus, ['reviewed', 'dismissed', 'story_removed', 'pending'])) {
                $reports[$i]['status'] = $newStatus;
                $reports[$i]['reviewed_by_admin_id'] = 'admin';
                $reports[$i]['reviewed_at'] = date('c');
            }
            // Save admin_notes if non-empty
            if (!empty($input['admin_notes'])) {
                $reports[$i]['admin_notes'] = $adminNotes;
            }
            $found = true;
            break;
        }
    }

    if (!$found) {
        jsonOut(['error' => 'Report not found'], 404);
    }

    saveReports($reports);

    if ($newStatus && in_array($newStatus, ['reviewed', 'dismissed', 'story_removed'])) {
        $reportBizId = null;
        $reportReason = '';
        $reportBizName = '';
        foreach ($reports as $r) {
            if ($r['id'] === $reportId) {
                $reportBizId = $r['business_id'] ?? '';
                $reportReason = $r['reason'] ?? '';
                $reportBizName = $r['business_name'] ?? '';
                break;
            }
        }
        if ($reportBizId) {
            $statusLabels = ['reviewed' => 'Reviewed (no action)', 'dismissed' => 'Dismissed (no violation)', 'story_removed' => 'Story Removed'];
            $actionLabel = $statusLabels[$newStatus] ?? ucfirst($newStatus);
            $reasonLabel = str_replace('_', ' ', $reportReason);
            $notifTitle = "Story Report: $actionLabel";
            $notifMsg = "A story for \"$reportBizName\" was reported for \"$reasonLabel\". Admin action: $actionLabel." . ($adminNotes ? " Admin notes: $adminNotes" : '');
            notifyBusinessOwner($reportBizId, 'story_report', $notifTitle, $notifMsg, $reportId, 'medium', 'reports');
        }
    }

    // If admin chose "Remove Story", deactivate the story + update all related reports
    if ($newStatus === 'story_removed') {
        $storyId = null;
        foreach ($reports as $r) {
            if ($r['id'] === $reportId) {
                $storyId = $r['story_id'];
                break;
            }
        }

        if ($storyId) {
            // Update ALL reports for this story to story_removed
            foreach ($reports as $i => $r) {
                if ($r['story_id'] === $storyId && $r['status'] !== 'story_removed') {
                    $reports[$i]['status'] = 'story_removed';
                    $reports[$i]['reviewed_by_admin_id'] = 'admin';
                    $reports[$i]['reviewed_at'] = date('c');
                }
            }
            saveReports($reports);

            // Deactivate + delete media (SQLite)
            $db = getDB();
            $stmt = $db->prepare("SELECT id, media_urls, business_id FROM stories WHERE id = :id");
            $stmt->bindValue(':id', $storyId, SQLITE3_TEXT);
            $delRow = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
            if ($delRow) {
                $media = is_string($delRow['media_urls']) ? json_decode($delRow['media_urls'], true) ?? [] : ($delRow['media_urls'] ?? []);
                deleteStoryFiles(['media_urls' => $media, 'business_id' => $delRow['business_id']]);
                $del = $db->prepare("DELETE FROM stories WHERE id = :id");
                $del->bindValue(':id', $storyId, SQLITE3_TEXT);
                $del->execute();
            }
        }

        jsonOut(['success' => true, 'message' => 'Story removed and all related reports updated']);
    }

    jsonOut(['success' => true]);
}

// DELETE — permanently remove a report
if ($method === 'DELETE') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $reportId = $input['id'] ?? '';
    if (!$reportId) {
        jsonOut(['error' => 'id required'], 400);
    }

    $reports = loadReports();
    $found = false;
    $reportIdx = null;
    foreach ($reports as $i => $r) {
        if ($r['id'] === $reportId) {
            $reportIdx = $i;
            $found = true;
            break;
        }
    }

    if (!$found) {
        jsonOut(['error' => 'Report not found'], 404);
    }

    // Allow admin or the reporter to delete
    if (!isAdmin()) {
        if (!isUser() || ($reports[$reportIdx]['reported_by_user_id'] ?? '') !== ($_SESSION['user_id'] ?? '')) {
            jsonOut(['error' => 'Unauthorized'], 403);
        }
    }

    array_splice($reports, $reportIdx, 1);
    saveReports($reports);
    jsonOut(['success' => true]);
}

jsonOut(['error' => 'Method not allowed'], 405);
