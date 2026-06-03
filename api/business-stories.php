<?php
// This endpoint has been replaced by api/stories.php (SQLite-based).
// This legacy JSON-based duplicate is deprecated.
http_response_code(410);
header('Content-Type: application/json');
echo json_encode([
    'error' => 'This endpoint is deprecated. Use api/stories.php instead.',
    'code' => 'GONE'
]);
exit;
