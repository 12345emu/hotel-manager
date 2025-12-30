<?php
/**
 * Serve hotel images
 * Usage: /api/hotels/images.php?path=uploads/hotels/1/image.jpg
 */

$imagePath = isset($_GET['path']) ? $_GET['path'] : '';

if (empty($imagePath)) {
    http_response_code(400);
    die('Image path is required');
}

// Security: Prevent directory traversal
if (strpos($imagePath, '..') !== false) {
    http_response_code(403);
    die('Invalid image path');
}

// Ensure path starts with uploads/hotels
if (strpos($imagePath, 'uploads/hotels/') !== 0) {
    http_response_code(403);
    die('Invalid image path');
}

// Build full path - images are stored in backend/uploads/hotels/{id}/
$fullPath = __DIR__ . '/../../' . $imagePath;

// Normalize path separators for Windows
$fullPath = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $fullPath);

if (!file_exists($fullPath)) {
    http_response_code(404);
    die('Image not found');
}

// Get file extension to set correct content type
$extension = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
$contentTypes = [
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'gif' => 'image/gif',
    'webp' => 'image/webp',
];

$contentType = $contentTypes[$extension] ?? 'image/jpeg';

// Set headers
header('Content-Type: ' . $contentType);
header('Content-Length: ' . filesize($fullPath));
header('Cache-Control: public, max-age=31536000'); // Cache for 1 year

// Output image
readfile($fullPath);
exit;

