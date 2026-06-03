<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');
header('Cache-Control: no-cache, must-revalidate');

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/jobs.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadJobs() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveJobs($items) {
    global $dataFile;
    if (!saveJsonFile($dataFile, $items)) {
        jsonResponse(['error' => 'Failed to write data file'], 500);
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET — return all jobs (authenticated) or public active only
if ($method === 'GET') {
    $all = loadJobs();
    if (isAdmin()) {
        echo json_encode($all);
    } elseif (isUser()) {
        echo json_encode($all);
    } else {
        $active = array_values(array_filter($all, fn($j) => ($j['status'] ?? '') === 'active'));
        echo json_encode($active);
    }
    exit;
}

// POST — create a new job (admins get active, business users get pending)
if ($method === 'POST') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid request data'], 400);
    }

    $title = sanitizeString($input['title'] ?? '', 200);
    $businessName = sanitizeString($input['businessName'] ?? '', 200);
    $category = sanitizeString($input['category'] ?? '', 100);
    $description = sanitizeString($input['description'] ?? '', 5000);
    $employmentType = sanitizeString($input['employmentType'] ?? '', 50);

    if (empty($title)) jsonResponse(['error' => 'Job title is required'], 400);
    if (empty($businessName)) jsonResponse(['error' => 'Business name is required'], 400);
    if (empty($category)) jsonResponse(['error' => 'Category is required'], 400);
    if (empty($description)) jsonResponse(['error' => 'Description is required'], 400);

    $allowedTypes = ['full-time', 'part-time', 'internship', 'minijob', 'freelance', 'volunteer'];
    if (!empty($employmentType) && !in_array($employmentType, $allowedTypes)) {
        jsonResponse(['error' => 'Invalid employment type'], 400);
    }

    $businessId = sanitizeString($input['businessId'] ?? '', 100);

    // Business user must own the linked business
    if (!$isAdminUser && $businessId) {
        $db = getDB();
        $check = $db->prepare("SELECT 1 FROM user_businesses WHERE user_id = :uid AND business_id = :bid");
        $check->bindValue(':uid', $user['id'], SQLITE3_TEXT);
        $check->bindValue(':bid', $businessId, SQLITE3_TEXT);
        if (!$check->execute()->fetchArray()) {
            jsonResponse(['error' => 'Forbidden: you can only post jobs for your own businesses'], 403);
        }
    }

    $submittedBy = sanitizeString($input['submittedBy'] ?? $user['username'] ?? '', 200);
    $businessOwnerEmail = sanitizeString($input['businessOwnerEmail'] ?? $input['submittedBy'] ?? '', 200);

    // Resolve owner email from users.json via user-businesses.json when admin creates job without it
    if (empty($businessOwnerEmail) && !empty($businessId)) {
        $userBizFile = __DIR__ . '/../data/user-businesses.json';
        $userBizs = loadJsonFile($userBizFile);
        $usersFile = __DIR__ . '/../data/users.json';
        $users = loadJsonFile($usersFile);
        if (is_array($userBizs) && is_array($users)) {
            $lookupUserId = null;
            foreach ($userBizs as $ub) {
                if (($ub['id'] ?? '') === $businessId && !empty($ub['user_id'])) {
                    $lookupUserId = $ub['user_id'];
                    break;
                }
            }
            if ($lookupUserId) {
                foreach ($users as $u) {
                    if (($u['id'] ?? '') === $lookupUserId && !empty($u['email'])) {
                        $businessOwnerEmail = $u['email'];
                        break;
                    }
                }
            }
        }
    }

    $subcategory = sanitizeString($input['subcategory'] ?? '', 100);
    $state = sanitizeString($input['state'] ?? '', 100);
    $city = sanitizeString($input['city'] ?? '', 100);

    $job = [
        'id' => 'job_' . time() . '_' . bin2hex(random_bytes(4)),
        'businessId' => $businessId,
        'businessName' => $businessName,
        'title' => $title,
        'description' => $description,
        'employmentType' => $employmentType ?: 'full-time',
        'location' => sanitizeString($input['location'] ?? '', 200),
        'category' => $category,
        'subcategory' => $subcategory,
        'state' => $state,
        'city' => $city,
        'status' => $isAdminUser ? sanitizeString($input['status'] ?? 'active', 20) : 'pending',
        'featured' => !empty($input['featured']),
        'submittedBy' => $submittedBy,
        'businessOwnerEmail' => $businessOwnerEmail,
        'createdAt' => date('c')
    ];

    $all = loadJobs();
    $all[] = $job;
    saveJobs($all);

    // Notify admins and business user of new job posting
    if (!$isAdminUser) {
        notifyAdmins('job_created', 'New Job Posted', "A new job \"$title\" has been posted by $submittedBy.", $job['id'], 'medium', 'jobs');
        createNotification((string)$user['id'], 'job_submitted', 'Job Submitted', "Your job \"$title\" has been posted and is pending review.", $job['id'], 'medium', 'jobs');
    }

    echo json_encode(['success' => true, 'job' => $job]);
    exit;
}

// PUT — update a job
if ($method === 'PUT') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        jsonResponse(['error' => 'Invalid request'], 400);
    }

    $all = loadJobs();
    $found = false;
    $oldStatus = '';
    $jobTitle = '';
    $jobBusinessId = '';
    foreach ($all as &$j) {
        if (($j['id'] ?? '') === $input['id']) {
            $owner = ($j['submittedBy'] ?? '') === ($user['username'] ?? '');
            if (!$isAdminUser && !$owner) break;
            $oldStatus = $j['status'] ?? '';
            $jobTitle = $j['title'] ?? '';
            $jobBusinessId = $j['businessId'] ?? '';
            if (isset($input['businessId'])) $j['businessId'] = sanitizeString($input['businessId'], 100);
            if (isset($input['businessName'])) $j['businessName'] = sanitizeString($input['businessName'], 200);
            if (isset($input['title'])) $j['title'] = sanitizeString($input['title'], 200);
            if (isset($input['description'])) $j['description'] = sanitizeString($input['description'], 5000);
            if (isset($input['employmentType'])) $j['employmentType'] = $input['employmentType'];
            if (isset($input['location'])) $j['location'] = sanitizeString($input['location'], 200);
            if (isset($input['category'])) $j['category'] = sanitizeString($input['category'], 100);
            if (isset($input['subcategory'])) $j['subcategory'] = sanitizeString($input['subcategory'], 100);
            if (isset($input['state'])) $j['state'] = sanitizeString($input['state'], 100);
            if (isset($input['city'])) $j['city'] = sanitizeString($input['city'], 100);
            if (isset($input['status'])) $j['status'] = $input['status'];
            if (isset($input['featured'])) $j['featured'] = !empty($input['featured']);
            $found = true;
            break;
        }
    }
    unset($j);

    if (!$found) {
        jsonResponse(['error' => 'Job not found'], 404);
    }

    saveJobs($all);

    // Notify business owner on admin status change
    $newStatus = $input['status'] ?? '';
    if ($isAdminUser && $newStatus && $newStatus !== $oldStatus) {
        if ($newStatus === 'active') {
            $msg = "Your job posting \"$jobTitle\" has been approved and is now active.";
            if ($jobBusinessId) {
                notifyBusinessOwner($jobBusinessId, 'job_approved', 'Job Approved', $msg, $input['id'], 'medium', 'jobs');
            }
        } elseif ($newStatus === 'rejected') {
            $msg = "Your job posting \"$jobTitle\" has been rejected.";
            if ($jobBusinessId) {
                notifyBusinessOwner($jobBusinessId, 'job_rejected', 'Job Rejected', $msg, $input['id'], 'medium', 'jobs');
            }
        }
    }

    echo json_encode(['success' => true]);
    exit;
}

// DELETE — delete a job
if ($method === 'DELETE') {
    requireCsrf();
    $user = requireAuth('viewer');
    $isAdminUser = isAdminRole($user);

    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? '';
    if (!$id) {
        jsonResponse(['error' => 'Missing id'], 400);
    }

    $all = loadJobs();
    $userEmail = $user['username'] ?? '';
    $before = count($all);
    $all = array_values(array_filter($all, function($j) use ($id, $userEmail, $isAdminUser) {
        if (($j['id'] ?? '') !== $id) return true;
        return !($isAdminUser || ($j['submittedBy'] ?? '') === $userEmail);
    }));

    if (count($all) === $before) {
        jsonResponse(['error' => 'Job not found'], 404);
    }

    saveJobs($all);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
