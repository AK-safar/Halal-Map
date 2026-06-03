<?php
error_reporting(0);
ini_set('display_errors', 0);
ob_start();
require_once __DIR__ . '/db.php';
secureSessionStart();

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'list';

// Catch any fatal errors and return JSON instead of HTML
register_shutdown_function(function() {
    $error = error_get_last();
    if ($error && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR])) {
        ob_clean();
        header('Content-Type: application/json', true);
        http_response_code(500);
        echo json_encode(['error' => 'Internal server error during upload processing']);
    }
});

try {

function getBusinesses() {
    return loadJsonFile(__DIR__ . '/../data/businesses.json');
}

function getEvents() {
    return loadJsonFile(__DIR__ . '/../data/events.json');
}

function timeAgoStr($dateStr) {
    if (empty($dateStr)) return '';
    $now = time();
    $ts = strtotime($dateStr);
    $diff = $now - $ts;
    if ($diff < 60) return 'just now';
    if ($diff < 3600) return floor($diff / 60) . 'm ago';
    if ($diff < 86400) return floor($diff / 3600) . 'h ago';
    return floor($diff / 86400) . 'd ago';
}

function storyRow($r) {
    $media = json_decode($r['media_urls'] ?? '[]', true);
    $mediaType = $r['story_type'] ?? 'photos';
    $row = [
        'id'            => $r['id'],
        'business_id'   => $r['business_id'],
        'event_id'      => $r['event_id'],
        'type'          => $r['type'],
        'story_type'    => $mediaType,
        'title'         => $r['title'] ?? '',
        'description'   => $r['description'] ?? '',
        'media_urls'    => $media,
        'media_types'   => array_fill(0, count($media), $mediaType),
        'thumbnail_url' => $r['thumbnail_url'] ?? '',
        'is_active'     => (bool)$r['is_active'],
        'is_system'     => (bool)$r['is_system'],
        'auto_hidden'   => (bool)$r['auto_hidden'],
        'created_at'    => $r['created_at'],
        'expires_at'    => $r['expires_at'] ?? null,
        'updated_at'    => $r['updated_at'],
        'time_ago'      => timeAgoStr($r['created_at']),
    ];
    // Enrich with business info if applicable
    if (!empty($r['business_id'])) {
        $bizs = getBusinesses();
        foreach ($bizs as $b) {
            if (($b['id'] ?? '') === $r['business_id']) {
                $row['business_logo'] = $b['logo'] ?? '';
                $row['business_name'] = $b['name'] ?? '';
                break;
            }
        }
    }
    // Enrich with event info if applicable
    if (!empty($r['event_id'])) {
        $evts = getEvents();
        foreach ($evts as $e) {
            if (($e['id'] ?? '') === $r['event_id']) {
                $row['event_title'] = $e['title'] ?? '';
                $row['event_logo'] = $e['logo'] ?? '';
                break;
            }
        }
    }
    return $row;
}

/**
 * Process an uploaded video file with FFmpeg:
 * 1. Extract only the selected segment (max 30s)
 * 2. Compress to 720p max resolution with optimized bitrate
 * 3. Output H.264 + AAC in MP4 container with faststart
 * 4. Remove the original uploaded file
 * Returns the output filename, or null on total failure.
 */
function processVideoFile($uploadedTmp, $startTime, $endTime, $uploadDir) {
    $ffmpeg = 'ffmpeg';

    // Move uploaded file to a staging location
    $stageName = uniqid('stage_') . '.mp4';
    $stagePath = $uploadDir . $stageName;
    if (!move_uploaded_file($uploadedTmp, $stagePath)) return null;

    // Clamp segment to 30s max
    $start = max(0, (float)$startTime);
    $end = (float)$endTime > 0 ? (float)$endTime : 30;
    $duration = max(0.1, $end - $start);
    if ($duration > 30) $duration = 30;

    $outputName = uniqid('story_v_') . '.mp4';
    $outputPath = $uploadDir . $outputName;

    // --- Pass 1: trim + compress ---
    // Scale width to max 720px (maintaining aspect ratio, even height),
    // H.264, 1.5Mbps video, 128k AAC audio, faststart for web streaming
    $cmd1 = sprintf(
        '%s -y -ss %s -i %s -t %s '
        . '-vf "scale=720:-2" '
        . '-b:v 1500k -maxrate 2000k -bufsize 3000k '
        . '-c:v libx264 -preset fast '
        . '-c:a aac -b:a 128k -movflags +faststart '
        . '%s 2>/dev/null',
        $ffmpeg,
        escapeshellarg($start),
        escapeshellarg($stagePath),
        escapeshellarg($duration),
        escapeshellarg($outputPath)
    );
    exec($cmd1, $out1, $rc1);

    $success = ($rc1 === 0 && file_exists($outputPath) && filesize($outputPath) > 0);

    // --- Fallback if pass 1 failed: re-encode without scaling ---
    if (!$success) {
        $altName = uniqid('story_v_') . '.mp4';
        $altPath = $uploadDir . $altName;
        $cmd2 = sprintf(
            '%s -y -ss %s -i %s -t %s '
            . '-c:v libx264 -preset fast -crf 28 '
            . '-c:a aac -b:a 128k -movflags +faststart '
            . '%s 2>/dev/null',
            $ffmpeg,
            escapeshellarg($start),
            escapeshellarg($stagePath),
            escapeshellarg($duration),
            escapeshellarg($altPath)
        );
        exec($cmd2, $out2, $rc2);
        if ($rc2 === 0 && file_exists($altPath) && filesize($altPath) > 0) {
            $outputName = $altName;
            $success = true;
        }
    }

    // --- Last resort: keep the raw staged file as-is when FFmpeg is unavailable ---
    if (!$success && file_exists($stagePath)) {
        $outputName = uniqid('story_v_') . '.mp4';
        $outputPath = $uploadDir . $outputName;
        rename($stagePath, $outputPath);
        $success = true;
    }

    // --- Cleanup any leftover staging file ---
    if (file_exists($stagePath)) @unlink($stagePath);

    return $success ? $outputName : null;
}

/**
 * Delete all expired stories permanently (record + media files).
 * Each story is removed based on its own expires_at timestamp.
 */
function deleteExpiredStories() {
    $db = getDB();
    $stmt = $db->prepare("SELECT id, media_urls FROM stories WHERE expires_at IS NOT NULL AND expires_at <= datetime('now')");
    $res = $stmt->execute();
    $ids = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $ids[] = $row['id'];
        $media = json_decode($row['media_urls'] ?? '[]', true);
        foreach ($media as $url) {
            $path = __DIR__ . '/../' . $url;
            if (file_exists($path)) @unlink($path);
        }
    }
    if (!empty($ids)) {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $del = $db->prepare("DELETE FROM stories WHERE id IN ($placeholders)");
        foreach ($ids as $i => $id) {
            $del->bindValue($i + 1, $id, SQLITE3_INTEGER);
        }
        $del->execute();
    }
}

if ($method === 'GET' && $action === 'list') {
    deleteExpiredStories();
    $db = getDB();
    $typeFilter = $_GET['type'] ?? '';
    $includeInactive = !empty($_GET['all']);
    $sql = "SELECT * FROM stories";
    $conds = [];
    $params = [];
    if ($typeFilter && in_array($typeFilter, ['business','event','demo'])) {
        $conds[] = "type = :type";
        $params[':type'] = $typeFilter;
    }
    if (!$includeInactive) {
        $conds[] = "is_active = 1 AND auto_hidden = 0 AND (expires_at IS NULL OR expires_at > datetime('now'))";
    }
    if ($conds) $sql .= " WHERE " . implode(" AND ", $conds);
    $sql .= " ORDER BY created_at DESC";
    $stmt = $db->prepare($sql);
    foreach ($params as $k => $v) $stmt->bindValue($k, $v, SQLITE3_TEXT);
    $res = $stmt->execute();
    $out = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $out[] = storyRow($row);
    }
    echo json_encode($out);
    exit;
}

if ($method === 'GET' && $action === 'business') {
    deleteExpiredStories();
    $db = getDB();
    $bid = $_GET['business_id'] ?? '';
    if (!$bid) { http_response_code(400); echo json_encode(['error'=>'Missing business_id']); exit; }
    $stmt = $db->prepare("SELECT * FROM stories WHERE business_id = :bid AND type='business' AND is_active = 1 AND auto_hidden = 0 AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY created_at DESC");
    $stmt->bindValue(':bid', $bid, SQLITE3_TEXT);
    $res = $stmt->execute();
    $rows = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $rows[] = storyRow($row);
    }
    if (empty($rows)) { echo json_encode(null); exit; }
    // Merge all stories: use latest metadata, group media items by their story type
    $merged = $rows[0];
    $allMedia = [];
    foreach ($rows as $r) {
        $media = $r['media_urls'] ?? [];
        if (is_string($media)) $media = json_decode($media, true) ?: [];
        foreach ($media as $m) {
            $allMedia[] = [
                'url'  => $m,
                'type' => $r['story_type'] ?? 'photos'
            ];
        }
    }
    $merged['media_urls'] = array_column($allMedia, 'url');
    $merged['media_types'] = array_column($allMedia, 'type');
    echo json_encode($merged);
    exit;
}

if ($method === 'GET' && $action === 'event') {
    deleteExpiredStories();
    $db = getDB();
    $eid = $_GET['event_id'] ?? '';
    if (!$eid) { http_response_code(400); echo json_encode(['error'=>'Missing event_id']); exit; }
    $stmt = $db->prepare("SELECT * FROM stories WHERE event_id = :eid AND type='event' AND is_active = 1 AND auto_hidden = 0 AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY created_at DESC");
    $stmt->bindValue(':eid', $eid, SQLITE3_TEXT);
    $res = $stmt->execute();
    $rows = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $rows[] = storyRow($row);
    }
    if (empty($rows)) { echo json_encode(null); exit; }
    $merged = $rows[0];
    $allMedia = [];
    foreach ($rows as $r) {
        $media = $r['media_urls'] ?? [];
        if (is_string($media)) $media = json_decode($media, true) ?: [];
        foreach ($media as $m) {
            $allMedia[] = [
                'url'  => $m,
                'type' => $r['story_type'] ?? 'photos'
            ];
        }
    }
    $merged['media_urls'] = array_column($allMedia, 'url');
    $merged['media_types'] = array_column($allMedia, 'type');
    echo json_encode($merged);
    exit;
}

if ($method === 'GET' && $action === 'seed') {
    $db = getDB();
    $existing = $db->querySingle("SELECT COUNT(*) FROM stories WHERE is_system = 1");
    if ($existing > 0) { echo json_encode(['success'=>true,'seeded'=>false]); exit; }

    $seeds = [
        ['type'=>'demo','story_type'=>'photos','title'=>'Eid al-Fitr Celebration 2025','description'=>'Community gathering at the main prayer ground.','media_urls'=>'["media/demo/eid-celebration-1.jpg","media/demo/eid-celebration-2.jpg","media/demo/eid-celebration-3.jpg"]','is_system'=>1,'created_by_user_id'=>'system'],
        ['type'=>'demo','story_type'=>'photos','title'=>'Quran Recitation Night','description'=>'Beautiful Quran recitation event at Al-Noor Mosque.','media_urls'=>'["media/demo/quran-night-1.jpg","media/demo/quran-night-2.jpg"]','is_system'=>1,'created_by_user_id'=>'system'],
        ['type'=>'demo','story_type'=>'video','title'=>'Halal Food Festival 2025','description'=>'A taste of diverse halal cuisines from around the world.','media_urls'=>'["media/demo/halal-festival.mp4"]','is_system'=>1,'created_by_user_id'=>'system'],
        ['type'=>'demo','story_type'=>'photos','title'=>'Community Iftar Gathering','description'=>'Daily iftar during Ramadan at the community center.','media_urls'=>'["media/demo/iftar-1.jpg","media/demo/iftar-2.jpg","media/demo/iftar-3.jpg","media/demo/iftar-4.jpg"]','is_system'=>1,'created_by_user_id'=>'system'],
        ['type'=>'demo','story_type'=>'photos','title'=>'Islamic Art Exhibition','description'=>'Showcasing local Muslim artists and their work.','media_urls'=>'["media/demo/art-exhibition-1.jpg","media/demo/art-exhibition-2.jpg"]','is_system'=>1,'created_by_user_id'=>'system'],
    ];

    $expiresAt = date('Y-m-d H:i:s', strtotime('+24 hours'));
    $ins = $db->prepare("INSERT INTO stories (type, story_type, title, description, media_urls, is_system, created_by_user_id, expires_at) VALUES (:type, :story_type, :title, :description, :media_urls, :is_system, :created_by_user_id, :expires_at)");
    foreach ($seeds as $s) {
        $ins->bindValue(':type', $s['type'], SQLITE3_TEXT);
        $ins->bindValue(':story_type', $s['story_type'], SQLITE3_TEXT);
        $ins->bindValue(':title', $s['title'], SQLITE3_TEXT);
        $ins->bindValue(':description', $s['description'], SQLITE3_TEXT);
        $ins->bindValue(':media_urls', $s['media_urls'], SQLITE3_TEXT);
        $ins->bindValue(':is_system', $s['is_system'], SQLITE3_INTEGER);
        $ins->bindValue(':created_by_user_id', $s['created_by_user_id'], SQLITE3_TEXT);
        $ins->bindValue(':expires_at', $expiresAt, SQLITE3_TEXT);
        $ins->execute();
    }
    echo json_encode(['success'=>true,'seeded'=>count($seeds)]);
    exit;
}

/**
 * Check if the current user can manage a story.
 * Admin: always yes.
 * Business user: yes if they own the linked business.
 */
function canManageStory($businessId = null, $storyId = null) {
    $db = getDB();
    // Admin has full access
    if (isAdmin()) return true;
    if (!isUser()) return false;

    $userId = $_SESSION['user_id'] ?? '';

    // Resolve the business_id: explicit or from story
    $targetBizId = $businessId;
    if (!$targetBizId && $storyId) {
        $stmt = $db->prepare("SELECT business_id FROM stories WHERE id = :sid");
        $stmt->bindValue(':sid', $storyId, SQLITE3_TEXT);
        $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        if (!$row || empty($row['business_id'])) return false;
        $targetBizId = $row['business_id'];
    }

    if (!$targetBizId) return false;

    // Check SQLite user_businesses table (fast path)
    $stmt = $db->prepare("SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
    $stmt->bindValue(':uid', $userId, SQLITE3_TEXT);
    $stmt->bindValue(':bid', $targetBizId, SQLITE3_TEXT);
    if ($stmt->execute()->fetchArray()) return true;

    // Fallback: check user-businesses.json for approved businesses
    $userBizFile = __DIR__ . '/../data/user-businesses.json';
    if (file_exists($userBizFile)) {
        $list = json_decode(file_get_contents($userBizFile), true) ?: [];
        foreach ($list as $biz) {
            if (($biz['id'] ?? '') === $targetBizId
                && ($biz['user_id'] ?? '') === $userId
                && ($biz['approval_status'] ?? '') === 'approved'
            ) {
                return true;
            }
        }
    }

    return false;
}

if ($method === 'POST') {
    // Allow long execution for video processing
    set_time_limit(300);

    // Attempt to raise upload limits (may not work depending on server config)
    @ini_set('upload_max_filesize', '100M');
    @ini_set('post_max_size', '100M');
    @ini_set('max_execution_time', '300');

    // Check for upload size exceeded (post_max_size)
    // Must be done before any output, and clean ALL buffers to discard any
    // PHP warning that was emitted during request parsing (before our error_reporting(0))
    $contentLength = $_SERVER['CONTENT_LENGTH'] ?? 0;
    if ($contentLength > 0 && empty($_POST) && empty($_FILES)) {
        while (ob_get_level()) ob_end_clean();
        ob_start();
        $maxSize = ini_get('post_max_size');
        jsonResponse(['error' => "File too large. Maximum upload size is $maxSize. Please use a smaller video or reduce quality before uploading."], 413);
    }

    requireCsrf();
    $user = getSessionUser();
    if (!$user) jsonResponse(['error' => 'Authentication required'], 401);
    $db = getDB();

    $isUpdate = ($_POST['_method'] ?? '') === 'PUT' || !empty($_POST['id']);
    $editId = $isUpdate ? (int)($_POST['id'] ?? 0) : null;

    $businessId = $_POST['business_id'] ?? null;
    $eventId = $_POST['event_id'] ?? null;
    $type = $_POST['type'] ?? ($businessId ? 'business' : ($eventId ? 'event' : 'demo'));
    $storyType = $_POST['story_type'] ?? 'photos';
    $title = sanitizeString($_POST['title'] ?? '', 500);
    $description = sanitizeString($_POST['description'] ?? '', 2000);
    $isActive = isset($_POST['is_active']) ? (!empty($_POST['is_active']) ? 1 : 0) : 1;
    $expiresAt = $_POST['expires_at'] ?? ($isUpdate ? null : date('Y-m-d H:i:s', strtotime('+24 hours')));

    if (!in_array($type, ['business','event','demo'])) {
        jsonResponse(['error'=>'Invalid type. Must be business, event, or demo.'], 400);
    }
    if (!in_array($storyType, ['photos','video'])) {
        jsonResponse(['error'=>'Invalid story_type. Must be photos or video.'], 400);
    }

    // Permission check: admin can do anything; business_user must own the business
    if (!isAdminRole($user)) {
        if ($isUpdate && $editId) {
            if (!canManageStory(null, $editId)) jsonResponse(['error' => 'Forbidden'], 403);
        } elseif ($type === 'business') {
            if (!$businessId || !canManageStory($businessId)) jsonResponse(['error' => 'Forbidden: you can only create stories for your own businesses'], 403);
        } else {
            jsonResponse(['error' => 'Only admins can create demo/event stories'], 403);
        }
    }

    // Start with existing media if updating
    if ($isUpdate && $editId) {
        $stmt = $db->prepare("SELECT media_urls FROM stories WHERE id = :id");
        $stmt->bindValue(':id', $editId, SQLITE3_INTEGER);
        $existing = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        $mediaUrls = $existing ? (json_decode($existing['media_urls'] ?? '[]', true) ?: []) : [];
    } else {
        $mediaUrls = [];
    }

    // Handle new file uploads
    if (!empty($_FILES['media'])) {
        $files = $_FILES['media'];
        $uploadDir = __DIR__ . '/../media/stories/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

        $photoExts = ['jpg','jpeg','png','gif','webp'];
        $videoExts = ['mp4','webm','mov'];
        $allowedExts = array_merge($photoExts, $videoExts);
        $allowedPhotoMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        $allowedVideoMimes = ['video/mp4', 'video/webm', 'video/quicktime'];

        $fileCount = is_array($files['name']) ? count($files['name']) : 1;
        for ($i = 0; $i < $fileCount; $i++) {
            $fname = is_array($files['name']) ? $files['name'][$i] : $files['name'];
            $ftmp  = is_array($files['tmp_name']) ? $files['tmp_name'][$i] : $files['tmp_name'];
            $ferr  = is_array($files['error']) ? $files['error'][$i] : $files['error'];
            if ($ferr !== UPLOAD_ERR_OK) continue;

            // Enforce per-account 50MB limit server-side
            $fSize = is_array($files['size']) ? $files['size'][$i] : $files['size'];
            if ($fSize > 50 * 1024 * 1024) continue;

            $ext = strtolower(pathinfo($fname, PATHINFO_EXTENSION));
            if (!in_array($ext, $allowedExts)) continue;

            // MIME validation
            $mime = detectMimeType($ftmp);
            $isPhoto = in_array($ext, $photoExts);
            $isVideo = in_array($ext, $videoExts);
            if ($isPhoto && !in_array($mime, $allowedPhotoMimes)) continue;
            if ($isVideo && !in_array($mime, $allowedVideoMimes)) continue;

            if ($storyType === 'video' && in_array($ext, $videoExts)) {
                // Process through FFmpeg: trim to segment + compress
                $startT = $_POST['start_time'][$i] ?? '0';
                $endT   = $_POST['end_time'][$i] ?? '30';
                $outName = processVideoFile($ftmp, $startT, $endT, $uploadDir);
                if ($outName) {
                    $mediaUrls[] = 'media/stories/' . $outName;
                }
            } else {
                // Photo: keep original
                $newName = uniqid('story_') . '.' . $ext;
                $dest = $uploadDir . $newName;
                if (move_uploaded_file($ftmp, $dest)) {
                    $mediaUrls[] = 'media/stories/' . $newName;
                }
            }
        }
    }

    // Must have at least one media file
    if (empty($mediaUrls)) {
        jsonResponse(['error' => 'No media files were uploaded. The file may exceed the server size limit or have an unsupported format.'], 400);
    }

    if ($isUpdate && $editId) {
        $upd = $db->prepare("UPDATE stories SET type=:type, story_type=:story_type, title=:title, description=:description, media_urls=:media_urls" . ($expiresAt ? ", expires_at=:expires_at" : "") . ", updated_at=datetime('now') WHERE id=:id");
        $upd->bindValue(':type', $type, SQLITE3_TEXT);
        $upd->bindValue(':story_type', $storyType, SQLITE3_TEXT);
        $upd->bindValue(':title', $title, SQLITE3_TEXT);
        $upd->bindValue(':description', $description, SQLITE3_TEXT);
        $upd->bindValue(':media_urls', json_encode($mediaUrls), SQLITE3_TEXT);
        $upd->bindValue(':id', $editId, SQLITE3_INTEGER);
        if ($expiresAt) $upd->bindValue(':expires_at', $expiresAt, SQLITE3_TEXT);
        $upd->execute();
        while (ob_get_level()) ob_end_clean();
        ob_start();
        echo json_encode(['success'=>true, 'id' => $editId]);
    } else {
        $ins = $db->prepare("INSERT INTO stories (business_id, event_id, type, story_type, title, description, media_urls, created_by_user_id" . ($expiresAt ? ", expires_at" : "") . ") VALUES (:business_id, :event_id, :type, :story_type, :title, :description, :media_urls, :created_by_user_id" . ($expiresAt ? ", :expires_at" : "") . ")");
        $ins->bindValue(':business_id', $businessId, SQLITE3_TEXT);
        $ins->bindValue(':event_id', $eventId, SQLITE3_TEXT);
        $ins->bindValue(':type', $type, SQLITE3_TEXT);
        $ins->bindValue(':story_type', $storyType, SQLITE3_TEXT);
        $ins->bindValue(':title', $title, SQLITE3_TEXT);
        $ins->bindValue(':description', $description, SQLITE3_TEXT);
        $ins->bindValue(':media_urls', json_encode($mediaUrls), SQLITE3_TEXT);
        $ins->bindValue(':created_by_user_id', $user['id'], SQLITE3_TEXT);
        if ($expiresAt) $ins->bindValue(':expires_at', $expiresAt, SQLITE3_TEXT);
        $ins->execute();
        $newId = $db->lastInsertRowID();
        if (!isAdminRole($user)) {
            notifyAdmins('story_created', 'New Story Posted', "A new story \"$title\" has been posted.", $newId, 'medium', 'stories');
        }
        createNotification($user['id'], 'story_created', 'Story Online', 'Your story is now live on the map.', $newId, 'medium', 'stories');
        while (ob_get_level()) ob_end_clean();
        ob_start();
        echo json_encode(['success'=>true, 'id' => $newId]);
    }
    exit;
}

if ($method === 'PUT') {
    requireCsrf();
    $user = requireAuth('admin');
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || empty($input['id'])) {
        jsonResponse(['error'=>'Missing id'], 400);
    }
    $db = getDB();
    $id = $input['id'];

    // Permission check: admin or business user who owns the linked business
    if (!isAdminRole($user)) {
        if (!canManageStory(null, $id)) jsonResponse(['error' => 'Forbidden'], 403);
    }

    $fields = [];
    $params = [':id' => $id];
    foreach (['title','description','story_type','thumbnail_url','is_active','auto_hidden','type','business_id','event_id'] as $f) {
        if (isset($input[$f])) {
            $fields[] = "$f = :$f";
            $params[":$f"] = is_string($input[$f]) ? sanitizeString($input[$f], 500) : $input[$f];
        }
    }
    if (!empty($input['media_urls']) && is_array($input['media_urls'])) {
        $fields[] = "media_urls = :media_urls";
        $params[':media_urls'] = json_encode($input['media_urls']);
    }
    if (empty($fields)) {
        jsonResponse(['error'=>'No fields to update'], 400);
    }
    $fields[] = "updated_at = datetime('now')";
    $sql = "UPDATE stories SET " . implode(', ', $fields) . " WHERE id = :id";
    $stmt = $db->prepare($sql);
    foreach ($params as $k => $v) {
        if (is_bool($v)) $v = $v ? 1 : 0;
        $stmt->bindValue($k, $v, is_int($v) ? SQLITE3_INTEGER : SQLITE3_TEXT);
    }
    $stmt->execute();

    // Notify business owner on admin moderation action
    if (isAdminRole($user) && (isset($input['is_active']) || isset($input['auto_hidden']))) {
        $stmt = $db->prepare("SELECT business_id, title FROM stories WHERE id = :id");
        $stmt->bindValue(':id', $id, SQLITE3_INTEGER);
        $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        if (!empty($row['business_id'])) {
            $storyTitle = $row['title'] ?? 'Story';
            $action = '';
            if (isset($input['is_active']) && !$input['is_active']) $action = 'deactivated';
            elseif (isset($input['is_active']) && $input['is_active']) $action = 'activated';
            if ($action) {
                notifyBusinessOwner($row['business_id'], 'story_' . $action, 'Story ' . ucfirst($action), "Your story \"$storyTitle\" has been " . $action . ".", $id, 'medium', 'stories');
            }
        }
    }

    if (ob_get_level()) ob_clean();
    echo json_encode(['success'=>true]);
    exit;
}

if ($method === 'DELETE') {
    requireCsrf();
    $user = requireAuth('viewer');
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || empty($input['id'])) {
        jsonResponse(['error'=>'Missing id'], 400);
    }
    $db = getDB();
    $id = $input['id'];

    // Permission check: admin or business user who owns the linked business
    if (!isAdminRole($user)) {
        if (!canManageStory(null, $id)) jsonResponse(['error' => 'Forbidden'], 403);
    }

    $stmt = $db->prepare("SELECT media_urls FROM stories WHERE id = :id");
    $stmt->bindValue(':id', $id, SQLITE3_TEXT);
    $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
    if ($row) {
        $media = json_decode($row['media_urls'] ?? '[]', true);
        foreach ($media as $url) {
            $path = __DIR__ . '/../' . $url;
            if (file_exists($path)) @unlink($path);
        }
    }
    $del = $db->prepare("DELETE FROM stories WHERE id = :id");
    $del->bindValue(':id', $id, SQLITE3_TEXT);
    $del->execute();
    if (ob_get_level()) ob_clean();
    echo json_encode(['success'=>true]);
    exit;
}

http_response_code(405);
if (ob_get_level()) ob_clean();
echo json_encode(['error'=>'Method not allowed']);

} catch (Throwable $e) {
    if (ob_get_level()) ob_clean();
    header('Content-Type: application/json', true);
    http_response_code(500);
    echo json_encode(['error' => 'Server error: ' . $e->getMessage()]);
}
