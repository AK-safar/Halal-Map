<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';

header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Session-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$db = getDB();
$visitorFile = DATA_DIR . '/visitors.json';

// Server-side IP geolocation via ip-api.com (free, no key needed)
function serverGeolocate($ip) {
    // Skip private/reserved IPs
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
        return null;
    }
    $ctx = stream_context_create(['http' => ['timeout' => 3, 'user_agent' => 'Analytics/1.0']]);
    $resp = @file_get_contents("http://ip-api.com/json/" . urlencode($ip) . "?fields=status,country,city", false, $ctx);
    if ($resp === false) return null;
    $data = json_decode($resp, true);
    if (empty($data) || ($data['status'] ?? '') !== 'success') return null;
    return [
        'country' => $data['country'] ?? '',
        'city'    => $data['city'] ?? '',
    ];
}

// ===== POST: track a page view (no auth) =====
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || empty($input['page_url'])) {
        jsonResponse(['error' => 'Invalid visitor data'], 400);
    }
    $debugMode = (($_SERVER['HTTP_X_ANALYTICS_DEBUG'] ?? '') === '1') || (($_GET['debug'] ?? '') === '1');
    $pageUrl = $input['page_url'] ?? '';
    if (!preg_match('#^https?://#i', $pageUrl) && strpos($pageUrl, 'file://') !== 0) {
        jsonResponse(['success' => true, 'filtered' => 'invalid_page_url']);
    }

    $group = substr($input['group'] ?? 'website', 0, 30);
    $page  = substr($input['page'] ?? 'unknown', 0, 50);

    // Use server-detected IP as the primary source, fall back to client-provided
    $serverIP = getClientIP();
    $clientIP = $input['ip_address'] ?? '';
    $ip = (!empty($serverIP) && $serverIP !== '0.0.0.0') ? $serverIP : $clientIP;

    // --- Bot filtering ---
    $ua = strtolower($input['device_info'] ?? '');
    $bots = ['bot', 'crawler', 'spider', 'scraper', 'curl', 'wget', 'python-requests', 'go-http-client', 'headless', 'phantomjs', 'puppeteer', 'selenium', 'lighthouse', 'pingdom', 'newrelic', 'datadog', 'semrush', 'ahrefs', 'majestic', 'uptime'];
    $isBot = false;
    foreach ($bots as $b) {
        if (strpos($ua, $b) !== false) { $isBot = true; break; }
    }
    if ($isBot) jsonResponse(['success' => true, 'filtered' => 'bot']);

    // --- Excluded IP check ---
    if (isIPExcluded($ip)) {
        jsonResponse(['success' => true, 'filtered' => 'excluded']);
    }

    $sessionId = $input['session_id'] ?? '';

    // --- Cooldown check (anti-spam): skip if same session+page viewed within 30 minutes ---
    $cooldownMinutes = 30;
    $ipHash = hashIP($ip);
    if ($sessionId && $page) {
        $cdStmt = $db->prepare("SELECT id FROM page_view_cooldown WHERE ip_hash = :hash AND session_id = :sid AND page_name = :page AND viewed_at > datetime('now', '-" . $cooldownMinutes . " minutes')");
        $cdStmt->bindValue(':hash', $ipHash, SQLITE3_TEXT);
        $cdStmt->bindValue(':sid', $sessionId, SQLITE3_TEXT);
        $cdStmt->bindValue(':page', $page, SQLITE3_TEXT);
        $existing = $cdStmt->execute()->fetchArray();
        if ($existing) {
            jsonResponse(['success' => true, 'filtered' => 'cooldown']);
        }
    }

    // Server-side IP geolocation (only when client data is missing)
    $country = $input['country'] ?? '';
    $city    = $input['city'] ?? '';
    if (empty($country) || $country === 'Unknown' || empty($city) || $city === 'Unknown') {
        $geoData = serverGeolocate($ip);
        if ($geoData) {
            if (empty($country) || $country === 'Unknown') $country = $geoData['country'] ?? '';
            if (empty($city) || $city === 'Unknown') $city = $geoData['city'] ?? '';
        }
    }

    $stmt = $db->prepare("INSERT INTO analytics_events
        (group_name, page_name, page_url, ip_address, country, city,
         device_info, browser_name, os, device_type, screen_res,
         latitude, longitude,
         language, referrer_url, traffic_source, session_id, session_start,
         consent_status, timestamp)
        VALUES
         (:grp, :page, :url, :ip, :country, :city,
          :ua, :browser, :os, :devtype, :screen,
          :lat, :lng,
          :lang, :ref, :source, :sid, :sstart,
          :consent, :ts)");

    $vals = [
        ':grp'     => $group,
        ':page'    => $page,
        ':url'     => substr($input['page_url'] ?? '', 0, 500),
        ':ip'      => substr($ip, 0, 45),
        ':country' => substr($country, 0, 100),
        ':city'    => substr($city, 0, 100),
        ':ua'      => substr($ua, 0, 500),
        ':browser' => substr($input['browser_name'] ?? '', 0, 50),
        ':os'      => substr($input['os'] ?? '', 0, 30),
        ':devtype' => substr($input['device_type'] ?? 'desktop', 0, 10),
        ':screen'  => substr($input['screen_res'] ?? '', 0, 20),
        ':lat'     => substr($input['latitude'] ?? '', 0, 20),
        ':lng'     => substr($input['longitude'] ?? '', 0, 20),
        ':lang'    => substr($input['language'] ?? '', 0, 20),
        ':ref'     => substr($input['referrer_url'] ?? '', 0, 500),
        ':source'  => substr($input['traffic_source'] ?? 'direct', 0, 20),
        ':sid'     => substr($sessionId, 0, 100),
        ':sstart'  => substr($input['session_start'] ?? '', 0, 30),
        ':consent' => substr($input['consent_status'] ?? 'accepted', 0, 20),
        ':ts'      => $input['timestamp'] ?? date('c'),
    ];

    foreach ($vals as $k => $v) {
        $stmt->bindValue($k, $v, SQLITE3_TEXT);
    }
    $stmt->execute();

    // Record cooldown entry
    if ($sessionId && $page) {
        $cdInsert = $db->prepare("INSERT INTO page_view_cooldown (ip_hash, session_id, page_name) VALUES (:hash, :sid, :page)");
        $cdInsert->bindValue(':hash', $ipHash, SQLITE3_TEXT);
        $cdInsert->bindValue(':sid', $sessionId, SQLITE3_TEXT);
        $cdInsert->bindValue(':page', $page, SQLITE3_TEXT);
        $cdInsert->execute();
    }

    // Cleanup old cooldown entries (older than 1 hour)
    $db->exec("DELETE FROM page_view_cooldown WHERE viewed_at < datetime('now', '-1 hour')");

    // Also write to visitors.json for backward compat
    $visitors = file_exists($visitorFile) ? (json_decode(file_get_contents($visitorFile), true) ?: []) : [];
    $visitors[] = [
        'ip_address'   => $vals[':ip'],
        'location'     => trim(($vals[':city'] ?: '') . ', ' . ($vals[':country'] ?: ''), ', '),
        'device_info'  => $vals[':ua'],
        'referrer_url' => $vals[':ref'],
        'page_url'     => $vals[':url'],
        'timestamp'    => $vals[':ts'],
        'screen_res'   => $vals[':screen'],
        'language'     => $vals[':lang'],
        'platform'     => $vals[':os'],
        'browser_name' => $vals[':browser'],
        'consent_status' => $vals[':consent'],
    ];
    file_put_contents($visitorFile, json_encode($visitors, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), LOCK_EX);

    $response = ['success' => true];
    if ($debugMode) {
        $response['debug'] = [
            'stored' => true,
            'group' => $group,
            'page' => $page,
            'ip' => $vals[':ip'],
            'traffic_source' => $vals[':source'],
            'timestamp' => $vals[':ts']
        ];
    }
    jsonResponse($response);
}

// ===== GET: require auth =====
requireMethod('GET');
$user = requireAuth('viewer');

$action = $_GET['action'] ?? 'groups';
$now = date('c');

// ---------- helper: query analytics_events with optional filters ----------
function queryEvents($db, $filters = [], $extraSelect = '', $groupBy = '', $orderBy = '', $limit = 0) {
    $where = [];
    $params = [];

    if (!empty($filters['group'])) {
        $where[] = 'group_name = :grp';
        $params[':grp'] = $filters['group'];
    }
    if (!empty($filters['page'])) {
        $where[] = 'page_name = :page';
        $params[':page'] = $filters['page'];
    }
    if (!empty($filters['country'])) {
        $where[] = 'country = :country';
        $params[':country'] = $filters['country'];
    }
    if (!empty($filters['device_type'])) {
        $where[] = 'device_type = :devtype';
        $params[':devtype'] = $filters['device_type'];
    }
    if (!empty($filters['from'])) {
        $where[] = 'timestamp >= :from';
        $params[':from'] = $filters['from'];
    }
    if (!empty($filters['to'])) {
        $where[] = 'timestamp <= :to';
        $params[':to'] = $filters['to'];
    }

    $sql = 'SELECT ' . ($extraSelect ?: '*') . ' FROM analytics_events';
    if ($where) $sql .= ' WHERE ' . implode(' AND ', $where);
    if ($groupBy) $sql .= ' GROUP BY ' . $groupBy;
    if ($orderBy) $sql .= ' ORDER BY ' . $orderBy;
    if ($limit > 0) $sql .= ' LIMIT ' . (int)$limit;

    $stmt = $db->prepare($sql);
    foreach ($params as $k => $v) {
        $stmt->bindValue($k, $v, SQLITE3_TEXT);
    }
    $rows = [];
    $result = $stmt->execute();
    while ($r = $result->fetchArray(SQLITE3_ASSOC)) $rows[] = $r;
    return $rows;
}

// ============== action: groups (returns summary per group) ==============
if ($action === 'groups') {
    $groups = ['website', 'aplus_studio', 'map'];
    $output = [];

    foreach ($groups as $g) {
        $pages = queryEvents($db, ['group' => $g], 'page_name, COUNT(*) as views, COUNT(DISTINCT session_id) as sessions, COUNT(DISTINCT ip_address) as unique_ips', 'page_name', 'views DESC');

        $all = queryEvents($db, ['group' => $g]);

        $ips = array_unique(array_column($all, 'ip_address'));
        $sessions = array_unique(array_filter(array_column($all, 'session_id')));

        // bounce rate: sessions with exactly 1 event
        $bounced = 0;
        $sessionCounts = [];
        foreach ($all as $e) {
            if (!empty($e['session_id'])) {
                $sessionCounts[$e['session_id']] = ($sessionCounts[$e['session_id']] ?? 0) + 1;
            }
        }
        foreach ($sessionCounts as $c) {
            if ($c === 1) $bounced++;
        }
        $totalSessions = count($sessionCounts);
        $bounceRate = $totalSessions > 0 ? round($bounced / $totalSessions * 100, 1) : 0;

        // avg session duration
        $totalDuration = 0;
        $durationCount = 0;
        $sessionTimes = [];
        foreach ($all as $e) {
            if (!empty($e['session_id'])) {
                $sid = $e['session_id'];
                $ts = strtotime($e['timestamp']);
                if (!isset($sessionTimes[$sid])) $sessionTimes[$sid] = ['min' => $ts, 'max' => $ts];
                else {
                    if ($ts < $sessionTimes[$sid]['min']) $sessionTimes[$sid]['min'] = $ts;
                    if ($ts > $sessionTimes[$sid]['max']) $sessionTimes[$sid]['max'] = $ts;
                }
            }
        }
        foreach ($sessionTimes as $st) {
            $dur = $st['max'] - $st['min'];
            if ($dur > 0 && $dur < 7200) {
                $totalDuration += $dur;
                $durationCount++;
            }
        }
        $avgDuration = $durationCount > 0 ? round($totalDuration / $durationCount) : 0;

        // traffic source breakdown
        $sources = [];
        foreach ($all as $e) {
            $s = $e['traffic_source'] ?: 'direct';
            $sources[$s] = ($sources[$s] ?? 0) + 1;
        }

        // device breakdown
        $devices = [];
        foreach ($all as $e) {
            $d = $e['device_type'] ?: 'desktop';
            $devices[$d] = ($devices[$d] ?? 0) + 1;
        }

        // country breakdown
        $countries = [];
        foreach ($all as $e) {
            $c = $e['country'] ?: 'Unknown';
            $countries[$c] = ($countries[$c] ?? 0) + 1;
        }

        $output[] = [
            'group'       => $g,
            'label'       => $g === 'website' ? 'Website' : ($g === 'aplus_studio' ? 'A+ Studio' : 'Map'),
            'total_views' => count($all),
            'unique_ips'  => count($ips),
            'sessions'    => $totalSessions,
            'bounce_rate' => $bounceRate,
            'avg_session_duration' => $avgDuration,
            'pages'       => $pages,
            'traffic_sources' => $sources,
            'devices'     => $devices,
            'countries'   => $countries,
        ];
    }

    jsonResponse(['success' => true, 'data' => $output]);
}

// ============== action: page-detail ==============
if ($action === 'page-detail') {
    $group = $_GET['group'] ?? '';
    $page  = $_GET['page'] ?? '';
    if (!$group || !$page) jsonResponse(['error' => 'group and page required'], 400);

    $events = queryEvents($db, ['group' => $group, 'page' => $page], '*', '', 'timestamp DESC', 500);

    $total = count($events);
    $ips = array_unique(array_column($events, 'ip_address'));
    $sessions = array_unique(array_filter(array_column($events, 'session_id')));

    // bounce rate
    $sessionCounts = [];
    foreach ($events as $e) {
        if (!empty($e['session_id'])) $sessionCounts[$e['session_id']] = ($sessionCounts[$e['session_id']] ?? 0) + 1;
    }
    $bounced = 0;
    foreach ($sessionCounts as $c) { if ($c === 1) $bounced++; }
    $ts = count($sessionCounts);
    $bounceRate = $ts > 0 ? round($bounced / $ts * 100, 1) : 0;

    // avg session duration
    $sessionTimes = [];
    foreach ($events as $e) {
        if (!empty($e['session_id'])) {
            $sid = $e['session_id'];
            $t = strtotime($e['timestamp']);
            if (!isset($sessionTimes[$sid])) $sessionTimes[$sid] = ['min' => $t, 'max' => $t];
            else { $sessionTimes[$sid]['min'] = min($sessionTimes[$sid]['min'], $t); $sessionTimes[$sid]['max'] = max($sessionTimes[$sid]['max'], $t); }
        }
    }
    $totalDur = 0; $durCnt = 0;
    foreach ($sessionTimes as $st) {
        $d = $st['max'] - $st['min'];
        if ($d > 0 && $d < 7200) { $totalDur += $d; $durCnt++; }
    }
    $avgDur = $durCnt > 0 ? round($totalDur / $durCnt) : 0;

    $sources = [];
    $devices = [];
    $countries = [];
    foreach ($events as $e) {
        $s = $e['traffic_source'] ?: 'direct'; $sources[$s] = ($sources[$s] ?? 0) + 1;
        $d = $e['device_type'] ?: 'desktop';  $devices[$d] = ($devices[$d] ?? 0) + 1;
        $c = $e['country'] ?: 'Unknown';      $countries[$c] = ($countries[$c] ?? 0) + 1;
    }

    jsonResponse([
        'success' => true,
        'data' => [
            'group' => $group,
            'page'  => $page,
            'total_views'  => $total,
            'unique_ips'   => count($ips),
            'sessions'     => count($sessions),
            'bounce_rate'  => $bounceRate,
            'avg_session_duration' => $avgDur,
            'traffic_sources' => $sources,
            'devices'      => $devices,
            'countries'    => $countries,
            'events'       => array_slice($events, 0, 100),
        ],
    ]);
}

// ============== action: real-time (last 15 min) ==============
if ($action === 'realtime') {
    $since = date('c', strtotime('-15 minutes'));
    $rows = queryEvents($db, ['from' => $since], '*', '', 'timestamp DESC', 200);

    $activeSessions = array_unique(array_filter(array_column($rows, 'session_id')));

    jsonResponse([
        'success' => true,
        'data' => [
            'active_visitors' => count($activeSessions),
            'page_views_15min' => count($rows),
            'events' => $rows,
        ],
    ]);
}

// ============== action: filters (get available filter values) ==============
if ($action === 'filters') {
    $pages = $db->query("SELECT DISTINCT group_name, page_name FROM analytics_events ORDER BY group_name, page_name");
    $pageList = [];
    while ($r = $pages->fetchArray(SQLITE3_ASSOC)) $pageList[] = $r;

    $countries = $db->query("SELECT DISTINCT country FROM analytics_events WHERE country != '' ORDER BY country");
    $countryList = [];
    while ($r = $countries->fetchArray(SQLITE3_ASSOC)) $countryList[] = $r['country'];

    $devices = $db->query("SELECT DISTINCT device_type FROM analytics_events ORDER BY device_type");
    $deviceList = [];
    while ($r = $devices->fetchArray(SQLITE3_ASSOC)) $deviceList[] = $r['device_type'];

    jsonResponse([
        'success' => true,
        'data' => [
            'pages'    => $pageList,
            'countries' => $countryList,
            'devices'  => $deviceList,
        ],
    ]);
}

// ============== action: export CSV ==============
if ($action === 'export' && $user['role'] === 'admin') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="analytics-export.csv"');
    $out = fopen('php://output', 'w');
    fputcsv($out, ['ID','Group','Page','URL','IP','Country','City','Browser','OS','Device','Screen','Language','Referrer','Source','Session','Consent','Timestamp']);
    $result = $db->query("SELECT * FROM analytics_events ORDER BY id ASC");
    while ($r = $result->fetchArray(SQLITE3_ASSOC)) {
        fputcsv($out, [
            $r['id'], $r['group_name'], $r['page_name'], $r['page_url'],
            $r['ip_address'], $r['country'], $r['city'], $r['browser_name'],
            $r['os'], $r['device_type'], $r['screen_res'], $r['language'],
            $r['referrer_url'], $r['traffic_source'], $r['session_id'],
            $r['consent_status'], $r['timestamp'],
        ]);
    }
    fclose($out);
    exit;
}

// ============== old endpoints (visitors, summary, etc) ==============

// Return raw visitor JSON
if ($action === 'visitors') {
    $visitors = file_exists($visitorFile) ? (json_decode(file_get_contents($visitorFile), true) ?: []) : [];
    jsonResponse($visitors);
    exit;
}

$businessFile = DATA_DIR . '/businesses.json';
$mosqueFile = DATA_DIR . '/mosques.json';
$bizFeedbackFile = DATA_DIR . '/business-feedback.json';
$mosqueFeedbackFile = DATA_DIR . '/mosque-feedback.json';

$businesses = file_exists($businessFile) ? (json_decode(file_get_contents($businessFile), true) ?: []) : [];
$mosques = file_exists($mosqueFile) ? (json_decode(file_get_contents($mosqueFile), true) ?: []) : [];
$bizFeedback = file_exists($bizFeedbackFile) ? (json_decode(file_get_contents($bizFeedbackFile), true) ?: []) : [];
$mosqueFeedback = file_exists($mosqueFeedbackFile) ? (json_decode(file_get_contents($mosqueFeedbackFile), true) ?: []) : [];

if ($action === 'summary') {
    $pendingBiz = count(array_filter($bizFeedback, fn($f) => empty($f['approved'])));
    $pendingMosque = count(array_filter($mosqueFeedback, fn($f) => empty($f['approved'])));
    $totalReviews = count($bizFeedback) + count($mosqueFeedback);
    $ratings = array_merge(
        array_map(fn($f) => (int)($f['rating'] ?? 0), $bizFeedback),
        array_map(fn($f) => (int)($f['rating'] ?? 0), $mosqueFeedback)
    );
    $avgRating = count($ratings) > 0 ? round(array_sum($ratings) / count($ratings), 1) : 0;
    $qualifiedBiz = count(array_filter($businesses, fn($b) => !empty($b['qualified'])));

    $recentLogs = [];
    $logResult = $db->query("SELECT event_type, ip, details, created_at FROM security_log ORDER BY id DESC LIMIT 10");
    while ($row = $logResult->fetchArray(SQLITE3_ASSOC)) $recentLogs[] = $row;

    $activeSessions = 0;
    $sResult = $db->query("SELECT COUNT(*) as cnt FROM sessions WHERE expires_at > datetime('now')");
    if ($sRow = $sResult->fetchArray(SQLITE3_ASSOC)) $activeSessions = (int)$sRow['cnt'];

    $visitors = file_exists($visitorFile) ? (json_decode(file_get_contents($visitorFile), true) ?: []) : [];

    jsonResponse([
        'success' => true,
        'data' => [
            'total_businesses' => count($businesses),
            'total_mosques' => count($mosques),
            'qualified_businesses' => $qualifiedBiz,
            'total_reviews' => $totalReviews,
            'average_rating' => $avgRating,
            'pending_reviews' => $pendingBiz + $pendingMosque,
            'active_sessions' => $activeSessions,
            'recent_security_events' => $recentLogs,
            'total_visitors' => count($visitors),
            'unique_ips' => count(array_unique(array_column($visitors, 'ip_address'))),
        ],
        'accessed_by' => $user['username'],
        'role' => $user['role'],
    ]);
}

if ($action === 'reviews' && $user['role'] === 'admin') {
    $all = array_merge(
        array_map(fn($f) => array_merge($f, ['place_type' => 'business']), $bizFeedback),
        array_map(fn($f) => array_merge($f, ['place_type' => 'mosque']), $mosqueFeedback)
    );
    usort($all, fn($a, $b) => ($b['created_at'] ?? '') <=> ($a['created_at'] ?? ''));
    jsonResponse(['success' => true, 'data' => $all]);
}

if ($action === 'duplicates' && $user['role'] === 'admin') {
    $results = $db->query("SELECT api_identity_hash, place_id, place_type, ip, created_at FROM duplicate_review_attempts ORDER BY id DESC LIMIT 100");
    $rows = [];
    while ($r = $results->fetchArray(SQLITE3_ASSOC)) $rows[] = $r;
    jsonResponse(['success' => true, 'data' => $rows]);
}

if ($action === 'security-logs' && $user['role'] === 'admin') {
    $limit = min(200, max(1, (int)($_GET['limit'] ?? 100)));
    $results = $db->query("SELECT id, event_type, ip, endpoint, details, user_info, created_at FROM security_log ORDER BY id DESC LIMIT $limit");
    $logs = [];
    while ($row = $results->fetchArray(SQLITE3_ASSOC)) $logs[] = $row;
    jsonResponse(['success' => true, 'data' => $logs]);
}

if (in_array($action, ['reviews', 'duplicates', 'security-logs']) && $user['role'] !== 'admin') {
    jsonResponse(['error' => 'Forbidden: admin role required'], 403);
}

jsonResponse(['error' => 'Unknown action'], 400);
