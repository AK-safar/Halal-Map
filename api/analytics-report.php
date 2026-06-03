<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
secureSessionStart();
header('Content-Type: application/json');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Session-Token');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$db = getDB();
$user = requireAuth('admin');

if ($_SERVER['REQUEST_METHOD'] === 'POST') requireCsrf();

$action = $_GET['action'] ?? 'monthly';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($action)) {
    $action = $_POST['action'] ?? 'monthly';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'reset') {
    try {
        $db->exec("DELETE FROM analytics_events");
        $db->exec("DELETE FROM analytics_monthly_reports");
        $db->exec("DELETE FROM page_view_cooldown");
        $events = (int)$db->querySingle("SELECT COUNT(*) FROM analytics_events");
        $monthly = (int)$db->querySingle("SELECT COUNT(*) FROM analytics_monthly_reports");
        $cooldown = (int)$db->querySingle("SELECT COUNT(*) FROM page_view_cooldown");
        jsonResponse([
            'success' => true,
            'message' => 'Analytics data reset',
            'remaining_events' => $events,
            'remaining_monthly_reports' => $monthly,
            'remaining_cooldown' => $cooldown
        ]);
    } catch (Exception $e) {
        jsonResponse(['success' => false, 'error' => $e->getMessage()], 500);
    }
}

// ===== Generate or get monthly report =====
if ($action === 'monthly') {
    $yearMonth = $_GET['month'] ?? date('Y-m');
    $start = $yearMonth . '-01 00:00:00';
    $end = date('Y-m-t 23:59:59', strtotime($start));

    // Try cached report
    $stmt = $db->prepare("SELECT * FROM analytics_monthly_reports WHERE year_month = :ym");
    $stmt->bindValue(':ym', $yearMonth, SQLITE3_TEXT);
    $cached = $stmt->execute()->fetchArray(SQLITE3_ASSOC);

    if ($cached && $_GET['refresh'] !== '1') {
        $cached['top_pages'] = json_decode($cached['top_pages'], true);
        $cached['daily_breakdown'] = json_decode($cached['daily_breakdown'], true);
        $cached['traffic_sources'] = json_decode($cached['traffic_sources'], true);
        $cached['cached'] = true;
        jsonResponse(['success' => true, 'data' => $cached]);
    }

    // Generate report
    $allRows = [];
    $result = $db->prepare("SELECT * FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end ORDER BY timestamp ASC");
    $result->bindValue(':start', $start, SQLITE3_TEXT);
    $result->bindValue(':end', $end, SQLITE3_TEXT);
    $res = $result->execute();
    while ($r = $res->fetchArray(SQLITE3_ASSOC)) $allRows[] = $r;

    $totalViews = count($allRows);
    $ips = array_unique(array_column($allRows, 'ip_address'));
    $uniqueVisitors = count($ips);

    // Top pages
    $pageCounts = [];
    foreach ($allRows as $r) {
        $p = $r['page_name'] ?: 'unknown';
        $pageCounts[$p] = ($pageCounts[$p] ?? 0) + 1;
    }
    arsort($pageCounts);
    $topPages = array_slice($pageCounts, 0, 20);

    // Daily breakdown
    $daily = [];
    foreach ($allRows as $r) {
        $day = substr($r['timestamp'] ?? $r['created_at'], 0, 10);
        if ($day) $daily[$day] = ($daily[$day] ?? 0) + 1;
    }
    ksort($daily);

    // Traffic sources
    $sources = [];
    foreach ($allRows as $r) {
        $s = $r['traffic_source'] ?: 'direct';
        $sources[$s] = ($sources[$s] ?? 0) + 1;
    }

    $reportData = [
        'year_month' => $yearMonth,
        'total_views' => $totalViews,
        'unique_visitors' => $uniqueVisitors,
        'top_pages' => $topPages,
        'daily_breakdown' => $daily,
        'traffic_sources' => $sources,
        'generated_at' => date('c'),
    ];

    // Cache report
    $upsert = $db->prepare("INSERT OR REPLACE INTO analytics_monthly_reports (year_month, total_views, unique_visitors, top_pages, daily_breakdown, traffic_sources, generated_at) VALUES (:ym, :tv, :uv, :tp, :db, :ts, :ga)");
    $upsert->bindValue(':ym', $yearMonth, SQLITE3_TEXT);
    $upsert->bindValue(':tv', $totalViews, SQLITE3_INTEGER);
    $upsert->bindValue(':uv', $uniqueVisitors, SQLITE3_INTEGER);
    $upsert->bindValue(':tp', json_encode($topPages), SQLITE3_TEXT);
    $upsert->bindValue(':db', json_encode($daily), SQLITE3_TEXT);
    $upsert->bindValue(':ts', json_encode($sources), SQLITE3_TEXT);
    $upsert->bindValue(':ga', date('c'), SQLITE3_TEXT);
    $upsert->execute();

    jsonResponse(['success' => true, 'data' => $reportData]);
}

// ===== CSV export =====
if ($action === 'export-csv') {
    $yearMonth = $_GET['month'] ?? date('Y-m');
    // Validate YYYY-MM format to prevent header injection
    if (!preg_match('/^\d{4}-\d{2}$/', $yearMonth)) {
        $yearMonth = date('Y-m');
    }
    $start = $yearMonth . '-01 00:00:00';
    $end = date('Y-m-t 23:59:59', strtotime($start));

    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="analytics-report-' . $yearMonth . '.csv"');
    $out = fopen('php://output', 'w');

    fputcsv($out, ['Halal Map Analytics Report - ' . $yearMonth]);
    fputcsv($out, []);

    // Summary
    $result = $db->prepare("SELECT COUNT(*) as total, COUNT(DISTINCT ip_address) as unique_ips FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end");
    $result->bindValue(':start', $start, SQLITE3_TEXT);
    $result->bindValue(':end', $end, SQLITE3_TEXT);
    $summary = $result->execute()->fetchArray(SQLITE3_ASSOC);
    fputcsv($out, ['Total Views', $summary['total']]);
    fputcsv($out, ['Unique Visitors', $summary['unique_ips']]);
    fputcsv($out, []);

    // Previous month comparison
    $prevMonth = date('Y-m', strtotime($yearMonth . '-01 -1 month'));
    $pstart = $prevMonth . '-01 00:00:00';
    $pend = date('Y-m-t 23:59:59', strtotime($pstart));
    $pResult = $db->prepare("SELECT COUNT(*) as total FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end");
    $pResult->bindValue(':start', $pstart, SQLITE3_TEXT);
    $pResult->bindValue(':end', $pend, SQLITE3_TEXT);
    $prevTotal = (int)$pResult->execute()->fetchArray(SQLITE3_ASSOC)['total'];
    $growth = $prevTotal > 0 ? round(($summary['total'] - $prevTotal) / $prevTotal * 100, 1) : 0;
    fputcsv($out, ['Previous Month Views', $prevTotal]);
    fputcsv($out, ['Growth %', $growth . '%']);
    fputcsv($out, []);

    // Top pages
    fputcsv($out, ['Top Pages']);
    fputcsv($out, ['Page', 'Views']);
    $pageResult = $db->prepare("SELECT page_name, COUNT(*) as views FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end GROUP BY page_name ORDER BY views DESC LIMIT 20");
    $pageResult->bindValue(':start', $start, SQLITE3_TEXT);
    $pageResult->bindValue(':end', $end, SQLITE3_TEXT);
    $pr = $pageResult->execute();
    while ($row = $pr->fetchArray(SQLITE3_ASSOC)) fputcsv($out, [$row['page_name'], $row['views']]);
    fputcsv($out, []);

    // Daily breakdown
    fputcsv($out, ['Daily Views']);
    fputcsv($out, ['Date', 'Views']);
    $dayResult = $db->prepare("SELECT date(timestamp) as day, COUNT(*) as views FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end GROUP BY day ORDER BY day ASC");
    $dayResult->bindValue(':start', $start, SQLITE3_TEXT);
    $dayResult->bindValue(':end', $end, SQLITE3_TEXT);
    $dr = $dayResult->execute();
    while ($row = $dr->fetchArray(SQLITE3_ASSOC)) fputcsv($out, [$row['day'], $row['views']]);
    fputcsv($out, []);

    // Traffic sources
    fputcsv($out, ['Traffic Sources']);
    fputcsv($out, ['Source', 'Views']);
    $srcResult = $db->prepare("SELECT traffic_source, COUNT(*) as views FROM analytics_events WHERE timestamp >= :start AND timestamp <= :end GROUP BY traffic_source ORDER BY views DESC");
    $srcResult->bindValue(':start', $start, SQLITE3_TEXT);
    $srcResult->bindValue(':end', $end, SQLITE3_TEXT);
    $sr = $srcResult->execute();
    while ($row = $sr->fetchArray(SQLITE3_ASSOC)) fputcsv($out, [$row['traffic_source'] ?: 'direct', $row['views']]);

    fclose($out);
    exit;
}

// ===== List available months =====
if ($action === 'months') {
    $result = $db->query("SELECT DISTINCT substr(timestamp, 1, 7) as month FROM analytics_events WHERE timestamp != '' ORDER BY month DESC");
    $months = [];
    while ($r = $result->fetchArray(SQLITE3_ASSOC)) $months[] = $r['month'];
    jsonResponse(['success' => true, 'data' => $months]);
}

// ===== Lightweight summary for Overview page =====
if ($action === 'summary') {
    $today = date('Y-m-d');
    $weekAgo = date('Y-m-d', strtotime('-7 days'));
    $monthAgo = date('Y-m-d', strtotime('-30 days'));
    $twoWeeksAgo = date('Y-m-d', strtotime('-14 days'));

    $todayStmt = $db->prepare("SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) = :today");
    $todayStmt->bindValue(':today', $today, SQLITE3_TEXT);
    $todayRow = $todayStmt->execute()->fetchArray(SQLITE3_ASSOC);

    $weekStmt = $db->prepare("SELECT COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :weekAgo");
    $weekStmt->bindValue(':weekAgo', $weekAgo, SQLITE3_TEXT);
    $weekRow = $weekStmt->execute()->fetchArray(SQLITE3_ASSOC);

    $monthStmt = $db->prepare("SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :monthAgo");
    $monthStmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
    $monthRow = $monthStmt->execute()->fetchArray(SQLITE3_ASSOC);

    // Growth: last 7 days vs previous 7 days
    $prevWeekStmt = $db->prepare("SELECT COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :twoWeeksAgo AND date(timestamp) < :weekAgo");
    $prevWeekStmt->bindValue(':twoWeeksAgo', $twoWeeksAgo, SQLITE3_TEXT);
    $prevWeekStmt->bindValue(':weekAgo', $weekAgo, SQLITE3_TEXT);
    $prevWeekRow = $prevWeekStmt->execute()->fetchArray(SQLITE3_ASSOC);

    $currentViews = (int)$weekRow['views'];
    $prevViews = (int)$prevWeekRow['views'];
    $growth = $prevViews > 0 ? round(($currentViews - $prevViews) / $prevViews * 100, 1) : 0;

    // Last 7 days of daily data for mini sparkline
    $sparkStmt = $db->prepare("SELECT date(timestamp) as day, COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :weekAgo GROUP BY day ORDER BY day ASC");
    $sparkStmt->bindValue(':weekAgo', $weekAgo, SQLITE3_TEXT);
    $sparkResult = $sparkStmt->execute();
    $sparkData = [];
    while ($row = $sparkResult->fetchArray(SQLITE3_ASSOC)) $sparkData[] = (int)$row['views'];

    jsonResponse(['success' => true, 'data' => [
        'today_views' => (int)$todayRow['views'],
        'today_uniques' => (int)$todayRow['uniques'],
        'week_views' => $currentViews,
        'month_views' => (int)$monthRow['views'],
        'month_uniques' => (int)$monthRow['uniques'],
        'growth_percent' => $growth,
        'sparkline' => $sparkData,
    ]]);
}

// ===== Dashboard summary (for admin analytics tab) =====
if ($action === 'dashboard') {
    $now = date('c');
    $today = date('Y-m-d');
    $yesterday = date('Y-m-d', strtotime('-1 day'));
    $weekAgo = date('Y-m-d', strtotime('-7 days'));
    $monthAgo = date('Y-m-d', strtotime('-30 days'));
    $monthStart = date('Y-m-01');
    $prevMonthStart = date('Y-m-01', strtotime('-1 month'));
    $prevMonthEnd = date('Y-m-t', strtotime('-1 month'));

    $queries = [
        'today' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) = :today",
        'yesterday' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) = :yesterday",
        '7days' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :weekAgo",
        '30days' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :monthAgo",
        'thisMonth' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :monthStart",
        'prevMonth' => "SELECT COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :prevMonthStart AND date(timestamp) <= :prevMonthEnd",
    ];

    $results = [];
    foreach ($queries as $key => $sql) {
        $stmt = $db->prepare($sql);
        $stmt->bindValue(':today', $today, SQLITE3_TEXT);
        $stmt->bindValue(':yesterday', $yesterday, SQLITE3_TEXT);
        $stmt->bindValue(':weekAgo', $weekAgo, SQLITE3_TEXT);
        $stmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
        $stmt->bindValue(':monthStart', $monthStart, SQLITE3_TEXT);
        $stmt->bindValue(':prevMonthStart', $prevMonthStart, SQLITE3_TEXT);
        $stmt->bindValue(':prevMonthEnd', $prevMonthEnd, SQLITE3_TEXT);
        $row = $stmt->execute()->fetchArray(SQLITE3_ASSOC);
        $results[$key] = $row ? ['views' => (int)$row['views'], 'uniques' => (int)$row['uniques']] : ['views' => 0, 'uniques' => 0];
    }

    // Growth: compare last 7 days with previous 7 days
    $twoWeeksAgo = date('Y-m-d', strtotime('-14 days'));
    $prevWeekStmt = $db->prepare("SELECT COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :twoWeeksAgo AND date(timestamp) < :weekAgo");
    $prevWeekStmt->bindValue(':twoWeeksAgo', $twoWeeksAgo, SQLITE3_TEXT);
    $prevWeekStmt->bindValue(':weekAgo', $weekAgo, SQLITE3_TEXT);
    $prevWeekRow = $prevWeekStmt->execute()->fetchArray(SQLITE3_ASSOC);
    $prevWeekViews = (int)$prevWeekRow['views'];
    $currentWeekViews = $results['7days']['views'];
    $growth = $prevWeekViews > 0 ? round(($currentWeekViews - $prevWeekViews) / $prevWeekViews * 100, 1) : 0;

    // Top viewed pages (last 30 days)
    $topStmt = $db->prepare("SELECT page_name, COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :monthAgo GROUP BY page_name ORDER BY views DESC LIMIT 15");
    $topStmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
    $topResult = $topStmt->execute();
    $topPages = [];
    while ($row = $topResult->fetchArray(SQLITE3_ASSOC)) $topPages[] = $row;

    // Daily trend (last 30 days)
    $trendStmt = $db->prepare("SELECT date(timestamp) as day, COUNT(*) as views, COUNT(DISTINCT ip_address) as uniques FROM analytics_events WHERE date(timestamp) >= :monthAgo GROUP BY day ORDER BY day ASC");
    $trendStmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
    $trendResult = $trendStmt->execute();
    $trend = [];
    while ($row = $trendResult->fetchArray(SQLITE3_ASSOC)) $trend[] = $row;

    // Traffic source breakdown (last 30 days)
    $srcStmt = $db->prepare("SELECT traffic_source, COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :monthAgo GROUP BY traffic_source ORDER BY views DESC");
    $srcStmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
    $srcResult = $srcStmt->execute();
    $sources = [];
    while ($row = $srcResult->fetchArray(SQLITE3_ASSOC)) $sources[] = $row;

    // Device breakdown (last 30 days)
    $devStmt = $db->prepare("SELECT device_type, COUNT(*) as views FROM analytics_events WHERE date(timestamp) >= :monthAgo GROUP BY device_type ORDER BY views DESC");
    $devStmt->bindValue(':monthAgo', $monthAgo, SQLITE3_TEXT);
    $devResult = $devStmt->execute();
    $devices = [];
    while ($row = $devResult->fetchArray(SQLITE3_ASSOC)) $devices[] = $row;

    $lastEventTs = $db->querySingle("SELECT MAX(timestamp) FROM analytics_events");
    $diag = [
        'server_time' => date('c'),
        'db_path' => DB_PATH,
        'db_exists' => file_exists(DB_PATH),
        'db_size_bytes' => file_exists(DB_PATH) ? filesize(DB_PATH) : 0,
        'last_event_ts' => $lastEventTs ?: null
    ];

    jsonResponse(['success' => true, 'data' => [
        'periods' => $results,
        'growth_percent' => $growth,
        'top_pages' => $topPages,
        'daily_trend' => $trend,
        'traffic_sources' => $sources,
        'devices' => $devices,
        'diagnostics' => $diag,
    ]]);
}

// ===== Recent visitors (for admin analytics table) =====
if ($action === 'recent') {
    $limit = (int)($_GET['limit'] ?? 50);
    if ($limit < 1) $limit = 1;
    if ($limit > 200) $limit = 200;

    $stmt = $db->prepare("SELECT
        id, timestamp, page_name, page_url, ip_address, country, city,
        device_type, browser_name, os, screen_res, language, traffic_source
        FROM analytics_events
        ORDER BY id DESC
        LIMIT :limit");
    $stmt->bindValue(':limit', $limit, SQLITE3_INTEGER);
    $res = $stmt->execute();

    $rows = [];
    while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
        $rows[] = $row;
    }

    jsonResponse(['success' => true, 'data' => $rows]);
}

jsonResponse(['error' => 'Unknown action'], 400);
