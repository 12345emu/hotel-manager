<?php
/**
 * Simple Ping Endpoint - No dependencies
 * Test if PHP backend is accessible
 */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

echo json_encode([
    'status' => 'ok',
    'message' => 'Backend is accessible!',
    'timestamp' => date('Y-m-d H:i:s'),
    'php_version' => PHP_VERSION,
    'server' => $_SERVER['SERVER_NAME'] ?? 'localhost',
    'request_uri' => $_SERVER['REQUEST_URI'] ?? 'unknown'
], JSON_PRETTY_PRINT);

