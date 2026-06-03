<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');
header('Cache-Control: no-cache, must-revalidate');

$dataDir = __DIR__ . '/../data';
$dataFile = $dataDir . '/applications.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);

function loadApps() {
    global $dataFile;
    return loadJsonFile($dataFile);
}

function saveApps($items) {
    global $dataFile;
    if (!saveJsonFile($dataFile, $items)) {
        jsonResponse(['error' => 'Failed to write data file'], 500);
    }
}

function getUserSession() {
    if (!isUser()) return null;
    return [
        'id' => $_SESSION['user_id'],
        'name' => $_SESSION['user_name'],
        'email' => $_SESSION['user_email'],
        'role' => $_SESSION['user_role'] ?? 'business'
    ];
}

function getNormalUserSession() {
    $u = getUserSession();
    // In this system, "normal_user" doesn't have a separate session type.
    // All registered users (non-admin) are treated as authenticated applicants.
    // Duplicate prevention is handled by checking applicantUserId.
    return $u;
}

$method = $_SERVER['REQUEST_METHOD'];

// GET — list applications
if ($method === 'GET') {
    $all = loadApps();
    $user = getUserSession();

    if (isAdmin()) {
        echo json_encode($all);
    } elseif ($user) {
        $businessId = $_GET['businessId'] ?? '';
        if ($businessId) {
            $filtered = array_values(array_filter($all, fn($a) => ($a['businessId'] ?? '') === $businessId));
        } else {
            // Get all business IDs owned by this user
            $myBizIds = [];
            $ubFile = __DIR__ . '/../data/user-businesses.json';
            if (file_exists($ubFile)) {
                $ubList = json_decode(file_get_contents($ubFile), true) ?: [];
                foreach ($ubList as $ub) {
                    if (($ub['user_id'] ?? '') === ($user['id'] ?? '')) {
                        $myBizIds[] = $ub['id'];
                    }
                }
            }
            $userEmail = $user['email'];
            $filtered = array_values(array_filter($all, fn($a) =>
                ($a['businessOwnerEmail'] ?? '') === $userEmail
                || in_array($a['businessId'] ?? '', $myBizIds)
                || ($a['applicantEmail'] ?? '') === $userEmail
                || ($a['applicantUserId'] ?? '') === ($user['id'] ?? '')
            ));
        }
        echo json_encode($filtered);
    } else {
        echo json_encode([]);
    }
    exit;
}

// POST — submit a new application (auth required, duplicate prevented)
if ($method === 'POST') {
    requireCsrf();
    enforceRateLimit('job_application', 10, 5);
    $user = getNormalUserSession();
    if (!$user) jsonResponse(['error' => 'Authentication required to apply for jobs'], 401);

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        jsonResponse(['error' => 'Invalid request data'], 400);
    }

    $jobId = sanitizeString($input['jobId'] ?? '', 100);
    $jobTitle = sanitizeString($input['jobTitle'] ?? '', 200);
    $businessId = sanitizeString($input['businessId'] ?? '', 100);
    $businessOwnerEmail = sanitizeString($input['businessOwnerEmail'] ?? '', 200);
    $applicantName = sanitizeString($input['applicantName'] ?? ($user['name'] ?? ''), 200);
    $applicantEmail = sanitizeString($input['applicantEmail'] ?? ($user['email'] ?? ''), 200);
    $applicantPhone = sanitizeString($input['applicantPhone'] ?? '', 50);
    $applicantCity = sanitizeString($input['applicantCity'] ?? '', 100);
    $applicantJobTitle = sanitizeString($input['applicantJobTitle'] ?? '', 200);
    $yearsExperience = sanitizeString($input['yearsExperience'] ?? '', 50);
    $skills = sanitizeString($input['skills'] ?? '', 2000);
    $coverMessage = sanitizeString($input['coverMessage'] ?? '', 5000);
    $portfolioUrl = sanitizeString($input['portfolioUrl'] ?? '', 1000);
    $cvFilePath = sanitizeString($input['cvFilePath'] ?? '', 1000);

    if (empty($jobId) || empty($applicantName) || empty($applicantEmail)) {
        jsonResponse(['error' => 'Job ID, applicant name, and email are required'], 400);
    }

    // Duplicate prevention: check if user already applied to this job
    $all = loadApps();
    foreach ($all as $a) {
        if (($a['jobId'] ?? '') === $jobId && ($a['applicantUserId'] ?? '') === $user['id']) {
            jsonResponse(['error' => 'You have already applied to this job'], 409);
        }
    }

    $app = [
        'id' => 'app_' . time() . '_' . bin2hex(random_bytes(4)),
        'jobId' => $jobId,
        'jobTitle' => $jobTitle,
        'businessId' => $businessId,
        'businessOwnerEmail' => $businessOwnerEmail,
        'applicantUserId' => $user['id'],
        'applicantName' => $applicantName,
        'applicantEmail' => $applicantEmail,
        'applicantPhone' => $applicantPhone,
        'applicantCity' => $applicantCity,
        'applicantJobTitle' => $applicantJobTitle,
        'yearsExperience' => $yearsExperience,
        'skills' => $skills,
        'coverMessage' => $coverMessage,
        'cvFilePath' => $cvFilePath,
        'portfolioUrl' => $portfolioUrl,
        'status' => 'new',
        'submittedAt' => date('c')
    ];

    $all[] = $app;
    saveApps($all);

    notifyBusinessOwner($businessId, 'job_application', 'New Job Application', $applicantName . ' applied for "' . $jobTitle . '"', $jobId, 'medium', 'application');

    echo json_encode(['success' => true, 'application' => $app]);
    exit;
}

// PUT — update application status
if ($method === 'PUT') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || empty($input['id'])) {
        jsonResponse(['error' => 'Invalid request'], 400);
    }

    $all = loadApps();
    $idx = null;
    foreach ($all as $i => $a) {
        if (($a['id'] ?? '') === $input['id']) { $idx = $i; break; }
    }

    if ($idx === null) {
        jsonResponse(['error' => 'Application not found'], 404);
    }

    $isAdminUser = isAdmin();
    $ownerEmail = $all[$idx]['businessOwnerEmail'] ?? '';
    $user = getUserSession();
    $isOwner = $user && $user['email'] === $ownerEmail;

    if (!$isAdminUser && !$isOwner) {
        jsonResponse(['error' => 'Unauthorized'], 403);
    }

    if (isset($input['status'])) $all[$idx]['status'] = $input['status'];
    saveApps($all);
    echo json_encode(['success' => true]);
    exit;
}

// DELETE — delete an application
if ($method === 'DELETE') {
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);
    $id = $input['id'] ?? '';
    if (!$id) {
        jsonResponse(['error' => 'Missing id'], 400);
    }

    $all = loadApps();
    $app = null;
    foreach ($all as $a) {
        if (($a['id'] ?? '') === $id) { $app = $a; break; }
    }
    if (!$app) {
        jsonResponse(['error' => 'Application not found'], 404);
    }

    // Allow admin or the business owner to delete
    if (!isAdmin()) {
        $user = getUserSession();
        if (!$user || ($app['businessOwnerEmail'] ?? '') !== $user['email']) {
            jsonResponse(['error' => 'Unauthorized'], 403);
        }
    }

    $all = array_values(array_filter($all, fn($a) => ($a['id'] ?? '') !== $id));
    saveApps($all);
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
