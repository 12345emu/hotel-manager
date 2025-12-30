<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';

$method = $_SERVER['REQUEST_METHOD'];
$userId = getUserId();

if ($method !== 'POST') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    if (!isset($_FILES['avatar']) || $_FILES['avatar']['error'] !== UPLOAD_ERR_OK) {
        sendError('No avatar file provided or upload error', 400);
    }
    
    $file = $_FILES['avatar'];
    $tmpName = $file['tmp_name'];
    $originalName = $file['name'];
    $fileSize = $file['size'];
    $fileType = $file['type'];
    
    // Validate file type
    $allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!in_array($fileType, $allowedTypes)) {
        sendError('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed', 400);
    }
    
    // Validate file size (max 2MB)
    if ($fileSize > 2 * 1024 * 1024) {
        sendError('File size exceeds 2MB limit', 400);
    }
    
    // Create uploads directory if it doesn't exist
    $uploadDir = '../../uploads/avatars/';
    if (!file_exists($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    
    // Generate unique filename
    $extension = pathinfo($originalName, PATHINFO_EXTENSION);
    $uniqueName = 'avatar_' . $userId . '_' . uniqid() . '.' . $extension;
    $targetPath = $uploadDir . $uniqueName;
    
    // Delete old avatar if exists
    $getQuery = "SELECT avatar FROM users WHERE id = :id";
    $getStmt = $db->prepare($getQuery);
    $getStmt->bindParam(':id', $userId);
    $getStmt->execute();
    $user = $getStmt->fetch(PDO::FETCH_ASSOC);
    
    if ($user && $user['avatar']) {
        $oldAvatarPath = '../../' . $user['avatar'];
        if (file_exists($oldAvatarPath)) {
            unlink($oldAvatarPath);
        }
    }
    
    // Move uploaded file
    if (move_uploaded_file($tmpName, $targetPath)) {
        $avatarPath = 'uploads/avatars/' . $uniqueName;
        
        // Update database
        $updateQuery = "UPDATE users SET avatar = :avatar WHERE id = :id";
        $updateStmt = $db->prepare($updateQuery);
        $updateStmt->bindParam(':avatar', $avatarPath);
        $updateStmt->bindParam(':id', $userId);
        
        if ($updateStmt->execute()) {
            sendSuccess(['avatar' => $avatarPath], 'Avatar uploaded successfully');
        } else {
            // Delete uploaded file if database update fails
            unlink($targetPath);
            sendError('Failed to update avatar in database', 500);
        }
    } else {
        sendError('Failed to upload avatar file', 500);
    }
    
} catch (Exception $e) {
    error_log("Avatar upload error: " . $e->getMessage());
    sendError('Failed to upload avatar: ' . $e->getMessage(), 500);
}

