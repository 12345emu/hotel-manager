<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'GET') {
    sendError('Method not allowed', 405);
}

try {
    if (!isset($_GET['path'])) {
        sendError('Path parameter is required', 400);
    }
    
    $path = $_GET['path'];
    
    // Security: Prevent directory traversal
    $path = str_replace('..', '', $path);
    $path = str_replace('\\', '/', $path); // Normalize Windows paths
    
    // Ensure path starts with uploads/avatars/
    if (strpos($path, 'uploads/avatars/') !== 0) {
        sendError('Invalid path', 403);
    }
    
    $filePath = '../../' . $path;
    
    // Check if file exists
    if (!file_exists($filePath) || !is_file($filePath)) {
        sendError('Avatar not found', 404);
    }
    
    // Get file info
    $fileInfo = pathinfo($filePath);
    $extension = strtolower($fileInfo['extension']);
    
    // Set content type
    $contentTypes = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'gif' => 'image/gif',
        'webp' => 'image/webp'
    ];
    
    $contentType = $contentTypes[$extension] ?? 'application/octet-stream';
    
    // Set headers
    header('Content-Type: ' . $contentType);
    header('Content-Length: ' . filesize($filePath));
    header('Cache-Control: public, max-age=31536000'); // 1 year cache
    
    // Output file
    readfile($filePath);
    exit;
    
} catch (Exception $e) {
    error_log("Avatar serving error: " . $e->getMessage());
    sendError('Failed to serve avatar', 500);
}

