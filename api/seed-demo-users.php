<?php
// DISABLED: Demo/seed fake users are no longer supported.
// Users must register organically and be verified through the normal flow.
http_response_code(410);
header('Content-Type: application/json');
echo json_encode(['error' => 'This endpoint has been disabled. Demo/seed users are no longer supported.']);
