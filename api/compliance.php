<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . "/db.php";
secureSessionStart();
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

$dataDir = __DIR__ . '/../data';
$questionsFile = $dataDir . '/compliance-questions.json';
$answersFile = $dataDir . '/compliance-answers.json';
$scoresFile = $dataDir . '/compliance-scores.json';
$auditFile = $dataDir . '/compliance-audit.json';

if (!is_dir($dataDir)) mkdir($dataDir, 0755, true);
if (!file_exists($questionsFile)) file_put_contents($questionsFile, json_encode([]), LOCK_EX);
if (!file_exists($answersFile)) file_put_contents($answersFile, json_encode([]), LOCK_EX);
if (!file_exists($scoresFile)) file_put_contents($scoresFile, '{}', LOCK_EX);
if (!file_exists($auditFile)) file_put_contents($auditFile, json_encode([]), LOCK_EX);

function loadJson($file) { return loadJsonFile($file); }
function saveJson($file, $data) { saveJsonFile($file, $data); }
function loadQuestions() { global $questionsFile; return loadJson($questionsFile); }
function saveQuestions($q) { global $questionsFile; saveJson($questionsFile, $q); }
function loadAnswers() { global $answersFile; return loadJson($answersFile); }
function saveAnswers($a) { global $answersFile; saveJson($answersFile, $a); }
function loadScores() { global $scoresFile; return loadJson($scoresFile); }
function saveScores($s) { global $scoresFile; saveJson($scoresFile, $s); }
function loadAudit() { global $auditFile; return loadJson($auditFile); }
function saveAudit($a) { global $auditFile; saveJson($auditFile, $a); }

/**
 * Upsert a compliance score record for a business.
 * Ensures only ONE score record per business_id.
 */
function upsertScore($businessId, $scoreData) {
    $scores = loadScores();
    $scores[$businessId] = $scoreData;
    saveScores($scores);
}

/**
 * Merge businesses from both files, deduplicating by ID.
 * User-business entry takes priority for same ID.
 */
function loadAllBusinessesDeduplicated() {
    global $dataDir;
    $mainBiz = loadJsonFile($dataDir . '/businesses.json');
    $userBiz = loadJsonFile($dataDir . '/user-businesses.json');
    $byId = [];
    foreach ($mainBiz as $b) { $id = $b['id'] ?? ''; if ($id) $byId[$id] = $b; }
    foreach ($userBiz as $b) { $id = $b['id'] ?? ''; if ($id) $byId[$id] = $b; }
    return array_values($byId);
}

function getUserSession() {
    if (!isUser()) return null;
    return [
        'id' => $_SESSION['user_id'],
        'name' => $_SESSION['user_name'],
        'email' => $_SESSION['user_email'],
    ];
}
function jsonOut($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function loadUserBiz() {
    global $dataDir;
    return loadJsonFile($dataDir . '/user-businesses.json');
}
function loadMainBiz() {
    global $dataDir;
    return loadJsonFile($dataDir . '/businesses.json');
}

// --- Badge calculation ---
function calcHalalBadge($score) {
    if ($score >= 5.0) return ['label' => 'Fully Halal Certified', 'key' => 'fully_halal', 'color' => 'green'];
    if ($score >= 3.5) return ['label' => 'Mostly Halal Compliant', 'key' => 'mostly_halal', 'color' => 'yellow'];
    if ($score >= 1.0) return ['label' => 'Partial Compliance', 'key' => 'partial', 'color' => 'orange'];
    return ['label' => 'Non-Compliant', 'key' => 'non_compliant', 'color' => 'red'];
}

// --- Scoring ---
function calculateScore($businessId, $questions, $allAnswers, $allBiz = null) {
    $bizAnswers = array_values(array_filter($allAnswers, fn($a) => ($a['business_id'] ?? '') === $businessId));
    $answerMap = [];
    foreach ($bizAnswers as $a) { $answerMap[$a['question_id']] = $a; }

    $correctCount = 0;
    $totalActive = 0;
    $details = [];

    // Check admin override
    $override = null;
    if ($allBiz) {
        foreach ($allBiz as $b) {
            if (($b['id'] ?? '') === $businessId && !empty($b['halal_badge_override'])) {
                $override = $b['halal_badge_override'];
                break;
            }
        }
    }

    foreach ($questions as $q) {
        if (empty($q['is_active'])) continue;
        $totalActive++;
        $a = $answerMap[$q['id']] ?? null;
        $answerVal = $a ? ($a['answer'] ?? '') : '';
        $isCorrect = $answerVal && $answerVal === ($q['positive_answer'] ?? 'yes');
        if ($isCorrect) $correctCount++;
        $details[] = [
            'question_id' => $q['id'],
            'question_text' => $q['question_text'],
            'answer' => $answerVal,
            'explanation' => $a ? ($a['explanation'] ?? '') : '',
            'positive_answer' => $q['positive_answer'] ?? 'yes',
            'correct' => $isCorrect,
        ];
    }

    $totalScore = $correctCount * 0.5;
    $badgeInfo = calcHalalBadge($totalScore);

    // Apply admin override if present
    if ($override && isset($override['badge_key'])) {
        $badgeInfo['key'] = $override['badge_key'];
        $badgeInfo['label'] = $override['badge_label'] ?? $badgeInfo['label'];
        $badgeInfo['color'] = $override['badge_color'] ?? $badgeInfo['color'];
        $badgeInfo['overridden'] = true;
    }

    return [
        'business_id' => $businessId,
        'total_score' => $totalScore,
        'total_active_questions' => $totalActive,
        'correct_count' => $correctCount,
        'halal_badge' => $badgeInfo,
        'reward_count' => min($correctCount, 5),
        'details' => $details,
    ];
}

// ===================== QUESTIONS =====================
if ($method === 'GET' && $action === 'questions') {
    $questions = loadQuestions();
    $user = getUserSession();
    if (!isAdmin() && !$user) {
        $questions = array_values(array_filter($questions, fn($q) => !empty($q['is_active'])));
    }
    usort($questions, fn($a, $b) => ($a['sort_order'] ?? 999) - ($b['sort_order'] ?? 999));
    jsonOut($questions);
}

// POST / PUT / DELETE question — admin only
if ($action === 'question') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    requireCsrf();
    $input = json_decode(file_get_contents('php://input'), true);

    if ($method === 'POST') {
        $questions = loadQuestions();
        $id = 'hcq_' . time();
        $questions[] = [
            'id' => $id,
            'question_text' => $input['question_text'] ?? '',
            'description' => $input['description'] ?? '',
            'positive_answer' => ($input['positive_answer'] ?? 'yes') === 'no' ? 'no' : 'yes',
            'weight' => (int)($input['weight'] ?? 1),
            'is_required' => !empty($input['is_required']),
            'is_active' => true,
            'sort_order' => count($questions) + 1,
            'category' => 'halal_compliance',
        ];
        saveQuestions($questions);
        jsonOut(['success' => true, 'id' => $id]);
    }

    if ($method === 'PUT') {
        $questions = loadQuestions();
        foreach ($questions as &$q) {
            if ($q['id'] === ($input['id'] ?? '')) {
                if (isset($input['question_text'])) $q['question_text'] = $input['question_text'];
                if (isset($input['description'])) $q['description'] = $input['description'];
                if (isset($input['positive_answer'])) $q['positive_answer'] = $input['positive_answer'] === 'no' ? 'no' : 'yes';
                if (isset($input['weight'])) $q['weight'] = (int)$input['weight'];
                if (isset($input['is_required'])) $q['is_required'] = !empty($input['is_required']);
                if (isset($input['is_active'])) $q['is_active'] = !empty($input['is_active']);
                if (isset($input['sort_order'])) $q['sort_order'] = (int)$input['sort_order'];
                break;
            }
        }
        saveQuestions($questions);
        jsonOut(['success' => true]);
    }

    if ($method === 'DELETE') {
        $questions = loadQuestions();
        $questions = array_values(array_filter($questions, fn($q) => $q['id'] !== ($input['id'] ?? '')));
        saveQuestions($questions);

        // Also remove related answers
        $allAnswers = loadAnswers();
        $allAnswers = array_values(array_filter($allAnswers, fn($a) => ($a['question_id'] ?? '') !== ($input['id'] ?? '')));
        saveAnswers($allAnswers);

        jsonOut(['success' => true]);
    }

    jsonOut(['error' => 'Method not allowed'], 405);
}

// ===================== ANSWERS (Business User) =====================

if ($method === 'GET' && $action === 'answers') {
    $businessId = $_GET['business_id'] ?? '';
    if (empty($businessId)) jsonOut(['error' => 'Missing business_id'], 400);
    if (!isAdmin()) {
        $user = getUserSession();
        if (!$user) jsonOut(['error' => 'Unauthorized'], 401);
        $userBiz = loadUserBiz();
        $owned = false;
        foreach ($userBiz as $b) {
            if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $user['id']) { $owned = true; break; }
        }
        if (!$owned) jsonOut(['error' => 'Access denied'], 403);
    }
    $answers = loadAnswers();
    $bizAnswers = array_values(array_filter($answers, fn($a) => ($a['business_id'] ?? '') === $businessId));
    jsonOut($bizAnswers);
}

if ($method === 'POST' && $action === 'answers') {
    try {
    requireCsrf();
    $user = getUserSession();
    $isAdmin = isAdmin();
    if (!$user && !$isAdmin) jsonOut(['error' => 'Login required'], 401);

    $input = json_decode(file_get_contents('php://input'), true);
    $businessId = sanitizeString($input['business_id'] ?? '', 100);
    $submitted = $input['answers'] ?? [];

    if (empty($businessId) || !is_array($submitted)) {
        jsonOut(['error' => 'Invalid request'], 400);
    }

    if ($user) {
        $userBiz = loadUserBiz();
        $owned = false;
        foreach ($userBiz as $b) {
            if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $user['id']) { $owned = true; break; }
        }
        if (!$owned && !$isAdmin) jsonOut(['error' => 'Access denied'], 403);
    }

    $questions = loadQuestions();
    $allAnswers = loadAnswers();
    $audit = loadAudit();

    // Save old answers for audit before removing
    $oldAnswers = array_values(array_filter($allAnswers, fn($a) => ($a['business_id'] ?? '') !== $businessId));
    $removedAnswers = array_values(array_filter($allAnswers, fn($a) => ($a['business_id'] ?? '') === $businessId));

    // Build question map for answer processing
    $questionMap = [];
    foreach ($questions as $q) { $questionMap[$q['id']] = $q; }

    // Save new answers with explanations
    $now = date('c');
    $newAnswers = [];
    foreach ($submitted as $s) {
        $qId = $s['question_id'] ?? '';
        if (!isset($questionMap[$qId])) continue;
        $raw = $s['answer'] ?? '';
        $answer = in_array($raw, ['yes', 'no', ''], true) ? $raw : 'no';
        $newAnswers[] = [
            'id' => 'ca_' . time() . '_' . bin2hex(random_bytes(4)),
            'business_id' => $businessId,
            'question_id' => $qId,
            'answer' => $answer,
            'explanation' => substr(sanitizeString($s['explanation'] ?? '', 2000), 0, 2000),
            'created_at' => $now,
            'updated_at' => $now,
        ];
    }

    // Merge old (non-this-business) + new answers
    $allAnswers = array_merge($oldAnswers, $newAnswers);
    saveAnswers($allAnswers);

    // Audit trail
    if (count($removedAnswers) > 0 || count($newAnswers) > 0) {
        $audit[] = [
            'id' => 'aud_' . time() . '_' . bin2hex(random_bytes(3)),
            'business_id' => $businessId,
            'user_id' => $user ? $user['id'] : 'admin',
            'user_name' => $user ? $user['name'] : ($_SESSION['admin_name'] ?? 'admin'),
            'action' => 'answers_updated',
            'previous_count' => count($removedAnswers),
            'new_count' => count($newAnswers),
            'created_at' => $now,
        ];
        saveAudit($audit);
    }

    // Clear stale override and recalculate score (one score per business)
    if ($isAdmin || $user) {
        $changed = false;
        foreach (['businesses.json', 'user-businesses.json'] as $fname) {
            $filePath = $dataDir . '/' . $fname;
            if (!file_exists($filePath)) continue;
            $bizList = loadJsonFile($filePath);
            foreach ($bizList as &$b) {
                if (($b['id'] ?? '') === $businessId && !empty($b['halal_badge_override'])) {
                    unset($b['halal_badge_override']);
                    $changed = true;
                    break;
                }
            }
            unset($b);
            saveJsonFile($filePath, $bizList);
        }
    }
    $allBiz = loadAllBusinessesDeduplicated();
    $score = calculateScore($businessId, $questions, $allAnswers, $allBiz);
    upsertScore($businessId, $score);

    // Notify admins of updated compliance answers
    if (!$isAdmin) {
        notifyAdmins('compliance_updated', 'Compliance Answers Updated', 'Compliance answers have been updated for a business.', $businessId, 'medium', 'compliance');
    }

    jsonOut(['success' => true, 'score' => $score]);
    } catch (Throwable $e) {
        jsonOut(['error' => 'PHP error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine()], 500);
    }
}

// ===================== SCORE =====================

if ($method === 'GET' && $action === 'score') {
    $businessId = $_GET['business_id'] ?? '';
    if (empty($businessId)) jsonOut(['error' => 'Missing business_id'], 400);
    $questions = loadQuestions();
    $answers = loadAnswers();
    $allBiz = loadAllBusinessesDeduplicated();
    $score = calculateScore($businessId, $questions, $answers, $allBiz);
    upsertScore($businessId, $score);
    jsonOut($score);
}

// ===================== ALL SCORES =====================

if ($method === 'GET' && $action === 'all-scores') {
    $questions = loadQuestions();
    $allAnswers = loadAnswers();
    $allBiz = loadAllBusinessesDeduplicated();

    $scores = [];
    $freshScores = [];
    foreach ($allBiz as $b) {
        $bizId = $b['id'] ?? '';
        if (!$bizId) continue;
        // Always calculate fresh to ensure overrides are reflected
        $score = calculateScore($bizId, $questions, $allAnswers, $allBiz);
        $score['business_name'] = $b['name'] ?? '';
        $scores[] = $score;
        // Persist to stored scores — keyed by business_id ensures no duplicates
        $freshScores[$bizId] = $score;
    }
    // Replace all stored scores atomically to purge stale entries
    saveScores($freshScores);
    usort($scores, fn($a, $b) => $b['total_score'] - $a['total_score']);
    jsonOut($scores);
}

// ===================== CHECK IF BUSINESS HAS SCORE =====================

if ($method === 'GET' && $action === 'has-score') {
    $businessId = $_GET['business_id'] ?? '';
    if (empty($businessId)) jsonOut(['error' => 'Missing business_id'], 400);
    $storedScores = loadScores();
    $hasScore = isset($storedScores[$businessId]);
    $allAnswers = loadAnswers();
    $hasAnswers = count(array_filter($allAnswers, fn($a) => ($a['business_id'] ?? '') === $businessId)) > 0;
    jsonOut([
        'has_score' => $hasScore,
        'has_answers' => $hasAnswers,
        'business_id' => $businessId,
        'score' => $hasScore ? $storedScores[$businessId] : null,
    ]);
}

// ===================== SCORE STATS =====================
if ($method === 'GET' && $action === 'stats') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    $questions = loadQuestions();
    $allAnswers = loadAnswers();
    $allBiz = loadAllBusinessesDeduplicated();

    $byBadge = ['fully_halal' => 0, 'mostly_halal' => 0, 'partial' => 0, 'non_compliant' => 0];
    $scored = 0;
    $totalBusinesses = 0;
    foreach ($allBiz as $b) {
        $totalBusinesses++;
        $score = calculateScore($b['id'], $questions, $allAnswers, $allBiz);
        if ($score['total_active_questions'] > 0 && $score['correct_count'] > 0) $scored++;
        $key = $score['halal_badge']['key'] ?? 'non_compliant';
        if (isset($byBadge[$key])) $byBadge[$key]++;
    }
    jsonOut([
        'total_businesses' => $totalBusinesses,
        'scored' => $scored,
        'unscored' => $totalBusinesses - $scored,
        'by_badge' => $byBadge,
    ]);
}

// ===================== REQUEST MANUAL REVIEW =====================
if ($method === 'POST' && $action === 'request-review') {
    requireCsrf();
    $user = getUserSession();
    if (!$user) jsonOut(['error' => 'Login required'], 401);

    $input = json_decode(file_get_contents('php://input'), true);
    $businessId = sanitizeString($input['business_id'] ?? '', 100);
    $reason = substr(sanitizeString($input['reason'] ?? '', 2000), 0, 2000);

    if (empty($businessId)) jsonOut(['error' => 'Missing business_id'], 400);

    // Check ownership
    $userBiz = loadUserBiz();
    $owned = false;
    $bizName = '';
    foreach ($userBiz as $b) {
        if (($b['id'] ?? '') === $businessId && ($b['user_id'] ?? '') === $user['id']) {
            $owned = true;
            $bizName = $b['name'] ?? '';
            break;
        }
    }
    // Also check main businesses (admin-managed ones)
    if (!$owned) {
        foreach (loadMainBiz() as $b) {
            if ($b['id'] === $businessId) { $bizName = $b['name'] ?? ''; break; }
        }
    }

    $audit = loadAudit();
    $audit[] = [
        'id' => 'review_' . time() . '_' . bin2hex(random_bytes(3)),
        'business_id' => $businessId,
        'business_name' => $bizName,
        'user_id' => $user['id'],
        'user_name' => $user['name'],
        'action' => 'review_requested',
        'reason' => $reason,
        'status' => 'pending',
        'created_at' => date('c'),
    ];
    saveAudit($audit);

    // Notify admins of review request
    $bizLabel = $bizName ?: $businessId;
    notifyAdmins('compliance_review', 'Compliance Review Requested', "A compliance review has been requested for \"$bizLabel\". Reason: $reason", $businessId, 'medium', 'compliance');

    jsonOut(['success' => true, 'message' => 'Review requested. An admin will review your compliance answers.']);
}

// ===================== ADMIN OVERRIDE BADGE =====================
if ($method === 'POST' && $action === 'admin-override') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    requireCsrf();

    $input = json_decode(file_get_contents('php://input'), true);
    $businessId = sanitizeString($input['business_id'] ?? '', 100);
    $badgeKey = sanitizeString($input['badge_key'] ?? '', 50);
    $badgeLabel = sanitizeString($input['badge_label'] ?? '', 100);
    $badgeColor = sanitizeString($input['badge_color'] ?? '', 20);

    if (empty($businessId) || empty($badgeKey)) {
        jsonOut(['error' => 'Missing required fields'], 400);
    }

    // Store override in both business files
    $updated = false;
    foreach (['businesses.json', 'user-businesses.json'] as $fname) {
        $filePath = $dataDir . '/' . $fname;
        if (!file_exists($filePath)) continue;
        $bizList = loadJsonFile($filePath);
        foreach ($bizList as &$b) {
            if (($b['id'] ?? '') === $businessId) {
                $b['halal_badge_override'] = [
                    'badge_key' => $badgeKey,
                    'badge_label' => $badgeLabel,
                    'badge_color' => $badgeColor,
                    'overridden_at' => date('c'),
                    'overridden_by' => $_SESSION['admin_name'] ?? 'admin',
                ];
                $updated = true;
                break;
            }
        }
        saveJsonFile($filePath, $bizList);
    }

    // Recalculate and persist score to reflect override
    $questions = loadQuestions();
    $answers = loadAnswers();
    $allBiz = loadAllBusinessesDeduplicated();
    $score = calculateScore($businessId, $questions, $answers, $allBiz);
    upsertScore($businessId, $score);

    // Audit trail
    $audit = loadAudit();
    $audit[] = [
        'id' => 'override_' . time() . '_' . bin2hex(random_bytes(3)),
        'business_id' => $businessId,
        'user_id' => 'admin',
        'user_name' => $_SESSION['admin_name'] ?? 'admin',
        'action' => 'badge_overridden',
        'badge_key' => $badgeKey,
        'badge_label' => $badgeLabel,
        'created_at' => date('c'),
    ];
    saveAudit($audit);

    // Notify business owner of badge override
    notifyBusinessOwner($businessId, 'badge_override', 'Halal Badge Updated', "Your halal badge has been updated to \"$badgeLabel\".", $businessId, 'high', 'compliance');

    jsonOut(['success' => true, 'updated' => $updated]);
}

// ===================== ADMIN CLEAR OVERRIDE =====================
if ($method === 'POST' && $action === 'clear-override') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    requireCsrf();

    $input = json_decode(file_get_contents('php://input'), true);
    $businessId = sanitizeString($input['business_id'] ?? '', 100);
    if (empty($businessId)) jsonOut(['error' => 'Missing business_id'], 400);

    foreach (['businesses.json', 'user-businesses.json'] as $fname) {
        $filePath = $dataDir . '/' . $fname;
        if (!file_exists($filePath)) continue;
        $bizList = loadJsonFile($filePath);
        foreach ($bizList as &$b) {
            if (($b['id'] ?? '') === $businessId) {
                unset($b['halal_badge_override']);
                break;
            }
        }
        saveJsonFile($filePath, $bizList);
    }

    // Recalculate and persist score after removing override
    $questions = loadQuestions();
    $answers = loadAnswers();
    $allBiz = loadAllBusinessesDeduplicated();
    $score = calculateScore($businessId, $questions, $answers, $allBiz);
    upsertScore($businessId, $score);

    jsonOut(['success' => true]);
}

// ===================== AUDIT LOG =====================
if ($method === 'GET' && $action === 'audit') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    $audit = loadAudit();
    $businessId = $_GET['business_id'] ?? '';
    if ($businessId) {
        $audit = array_values(array_filter($audit, fn($a) => ($a['business_id'] ?? '') === $businessId));
    }
    usort($audit, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));
    jsonOut($audit);
}

// ===================== AUDIT CLEAR =====================
if ($method === 'POST' && $action === 'audit-clear') {
    if (!isAdmin()) jsonOut(['error' => 'Unauthorized'], 401);
    saveAudit([]);
    jsonOut(['success' => true]);
}

// ===================== USER-LEVEL ANSWERS (keep existing) =====================
$userAnswersFile = $dataDir . '/user-compliance-answers.json';
if (!file_exists($userAnswersFile)) file_put_contents($userAnswersFile, json_encode([]), LOCK_EX);
function loadUserAnswers() { global $userAnswersFile; return loadJson($userAnswersFile); }
function saveUserAnswers($a) { global $userAnswersFile; saveJson($userAnswersFile, $a); }

if ($method === 'GET' && $action === 'user-answers') {
    $user = getUserSession();
    if (!$user) jsonOut(['error' => 'Login required'], 401);
    $all = loadUserAnswers();
    $mine = array_values(array_filter($all, fn($a) => ($a['user_id'] ?? '') === $user['id']));
    jsonOut($mine);
}

if ($method === 'POST' && $action === 'user-answers') {
    requireCsrf();
    $user = getUserSession();
    if (!$user) jsonOut(['error' => 'Login required'], 401);
    $input = json_decode(file_get_contents('php://input'), true);
    $submitted = $input['answers'] ?? [];
    if (!is_array($submitted)) jsonOut(['error' => 'Invalid answers format'], 400);

    $questions = loadQuestions();
    $all = loadUserAnswers();
    $all = array_values(array_filter($all, fn($a) => ($a['user_id'] ?? '') !== $user['id']));

    foreach ($submitted as $s) {
        $qId = $s['question_id'] ?? '';
        $raw = $s['answer'] ?? '';
        $answer = in_array($raw, ['yes', 'no', ''], true) ? $raw : 'no';
        if (!isset(array_column($questions, 'id', 'id')[$qId])) continue;
        $all[] = [
            'id' => 'uca_' . time() . '_' . bin2hex(random_bytes(4)),
            'user_id' => $user['id'],
            'question_id' => $qId,
            'answer' => $answer,
            'created_at' => date('c'),
            'updated_at' => date('c'),
        ];
    }
    saveUserAnswers($all);
    jsonOut(['success' => true]);
}

if ($method === 'GET' && $action === 'user-status') {
    $user = getUserSession();
    if (!$user) jsonOut(['error' => 'Login required'], 401);
    $questions = loadQuestions();
    $activeQuestions = array_values(array_filter($questions, fn($q) => !empty($q['is_active'])));
    if (count($activeQuestions) === 0) {
        jsonOut(['completed' => true, 'total' => 0, 'answered' => 0, 'message' => 'No active questions']);
    }

    $all = loadUserAnswers();
    $mine = array_values(array_filter($all, fn($a) => ($a['user_id'] ?? '') === $user['id']));
    $answeredIds = [];
    foreach ($mine as $a) { $answeredIds[] = $a['question_id']; }

    $answered = count(array_intersect($answeredIds, array_column($activeQuestions, 'id')));
    $total = count($activeQuestions);
    $completed = ($answered >= $total);

    jsonOut([
        'completed' => $completed,
        'total' => $total,
        'answered' => $answered,
    ]);
}

jsonOut(['error' => 'Method not allowed'], 405);
