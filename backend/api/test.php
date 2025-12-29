<?php
/**
 * Test API Endpoint
 * Use this to verify the API is working
 * URL: http://localhost/hotel-manager/backend/api/test.php
 */

require_once '../config/config.php';

try {
    sendSuccess([
        'message' => 'API is working!',
        'timestamp' => date('Y-m-d H:i:s'),
        'server' => $_SERVER['SERVER_NAME'] ?? 'unknown',
        'method' => $_SERVER['REQUEST_METHOD'],
        'php_version' => PHP_VERSION
    ]);
} catch (Exception $e) {
    sendError('Test failed: ' . $e->getMessage(), 500);
}

