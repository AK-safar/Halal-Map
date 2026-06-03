<?php
error_reporting(0);
ini_set('display_errors', 0);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/../inc/cms-page.php';
secureSessionStart();
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $slug = $_GET['slug'] ?? '';
    $getDefault = !empty($_GET['default']);
    if ($slug) {
        if ($getDefault) {
            $default = getCmsPageDefaults($slug);
            if ($default) {
                echo json_encode($default);
            } else {
                http_response_code(404);
                echo json_encode(['error' => 'No default for this page']);
            }
        } else {
            $page = getCmsContent($slug);
            if ($page) {
                echo json_encode($page);
            } else {
                http_response_code(404);
                echo json_encode(['error' => 'Page not found']);
            }
        }
    } else {
        requireAdmin();
        echo json_encode(getAllCmsPages());
    }
    exit;
}

if ($method === 'POST') {
    try {
        requireCsrf();
        requireAdmin();
    } catch (Exception $e) {
        jsonResponse(['error' => 'Auth error: ' . $e->getMessage()], 403);
    }
    $input = json_decode(file_get_contents('php://input'), true);
    if (!$input || empty($input['slug']) || !isset($input['content'])) {
        jsonResponse(['error' => 'Missing required fields: slug, content'], 400);
    }
    $slug = $input['slug'];
    $title = $input['title'] ?? $slug;
    $subtitle = $input['subtitle'] ?? '';
    $content = $input['content'];
    $adminId = $_SESSION['admin_id'] ?? $_SESSION['user_id'] ?? null;

    try {
        $db = getDB();
        $stmt = $db->prepare("INSERT INTO cms_pages (slug, title, subtitle, content, updated_by, updated_at) VALUES (:slug, :title, :subtitle, :content, :updated_by, datetime('now')) ON CONFLICT(slug) DO UPDATE SET title = :title2, subtitle = :subtitle2, content = :content2, updated_by = :updated_by2, updated_at = datetime('now')");
        $stmt->bindValue(':slug', $slug, SQLITE3_TEXT);
        $stmt->bindValue(':title', $title, SQLITE3_TEXT);
        $stmt->bindValue(':subtitle', $subtitle, SQLITE3_TEXT);
        $stmt->bindValue(':content', $content, SQLITE3_TEXT);
        $nullType = defined('SQLITE3_NULL') ? SQLITE3_NULL : 5;
        $stmt->bindValue(':updated_by', $adminId, $adminId === null ? $nullType : SQLITE3_INTEGER);
        $stmt->bindValue(':title2', $title, SQLITE3_TEXT);
        $stmt->bindValue(':subtitle2', $subtitle, SQLITE3_TEXT);
        $stmt->bindValue(':content2', $content, SQLITE3_TEXT);
        $stmt->bindValue(':updated_by2', $adminId, $adminId === null ? $nullType : SQLITE3_INTEGER);
        $stmt->execute();
        jsonResponse(['success' => true, 'slug' => $slug]);
    } catch (Exception $e) {
        jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
    }
}

if ($method === 'DELETE') {
    requireCsrf();
    requireAdmin();
    $slug = $_GET['slug'] ?? '';
    if (!$slug) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing slug']);
        exit;
    }
    $defaults = ['impressum', 'privacy-policy', 'cookie-policy', 'terms-and-conditions', 'about', 'pricing', 'faq'];
    if (in_array($slug, $defaults)) {
        http_response_code(403);
        echo json_encode(['error' => 'Cannot delete default pages']);
        exit;
    }
    $db = getDB();
    $stmt = $db->prepare("DELETE FROM cms_pages WHERE slug = :slug");
    $stmt->bindValue(':slug', $slug, SQLITE3_TEXT);
    $stmt->execute();
    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
