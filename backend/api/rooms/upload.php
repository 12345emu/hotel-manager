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
    
    if (!isset($_POST['room_id'])) {
        sendError('Room ID is required', 400);
    }
    
    $roomId = $_POST['room_id'];
    
    // Verify user has access to this room (through hotel)
    $checkQuery = "SELECT r.hotel_id, uh.role 
                   FROM rooms r
                   JOIN user_hotels uh ON r.hotel_id = uh.hotel_id
                   WHERE r.id = :room_id AND uh.user_id = :user_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':room_id', $roomId);
    $checkStmt->bindParam(':user_id', $userId);
    $checkStmt->execute();
    $room = $checkStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$room) {
        sendError('Room not found or you do not have permission', 404);
    }
    
    // Only owner and manager can upload images
    if (!in_array($room['role'], ['owner', 'manager'])) {
        sendError('You do not have permission to upload images for this room', 403);
    }
    
    $hotelId = $room['hotel_id'];
    
    // Create uploads directory if it doesn't exist
    $uploadDir = '../../uploads/rooms/' . $roomId . '/';
    if (!file_exists($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    
    $uploadedFiles = [];
    $errors = [];
    
    // Handle multiple file uploads
    if (isset($_FILES['images']) && is_array($_FILES['images']['name'])) {
        $fileCount = count($_FILES['images']['name']);
        
        // Limit to 3 images
        if ($fileCount > 3) {
            sendError('Maximum 3 images allowed', 400);
        }
        
        for ($i = 0; $i < $fileCount; $i++) {
            if ($_FILES['images']['error'][$i] === UPLOAD_ERR_OK) {
                $tmpName = $_FILES['images']['tmp_name'][$i];
                $originalName = $_FILES['images']['name'][$i];
                $fileSize = $_FILES['images']['size'][$i];
                $fileType = $_FILES['images']['type'][$i];
                
                // Validate file type
                $allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
                if (!in_array($fileType, $allowedTypes)) {
                    $errors[] = "$originalName is not a valid image file (JPEG, PNG, GIF, WebP only)";
                    continue;
                }
                
                // Validate file size (max 5MB)
                if ($fileSize > 5 * 1024 * 1024) {
                    $errors[] = "$originalName exceeds 5MB limit";
                    continue;
                }
                
                // Generate unique filename
                $extension = pathinfo($originalName, PATHINFO_EXTENSION);
                $uniqueName = uniqid('room_', true) . '.' . $extension;
                $targetPath = $uploadDir . $uniqueName;
                
                // Move uploaded file
                if (move_uploaded_file($tmpName, $targetPath)) {
                    $uploadedFiles[] = 'uploads/rooms/' . $roomId . '/' . $uniqueName;
                } else {
                    $errors[] = "Failed to upload $originalName";
                }
            } else {
                $errors[] = "Error uploading file: " . $_FILES['images']['name'][$i];
            }
        }
    } else {
        sendError('No images provided', 400);
    }
    
    if (empty($uploadedFiles) && !empty($errors)) {
        sendError('Failed to upload images: ' . implode(', ', $errors), 400);
    }
    
    // Get existing images from database
    $getQuery = "SELECT images FROM rooms WHERE id = :room_id";
    $getStmt = $db->prepare($getQuery);
    $getStmt->bindParam(':room_id', $roomId);
    $getStmt->execute();
    $existingRoom = $getStmt->fetch(PDO::FETCH_ASSOC);
    
    $existingImages = [];
    if ($existingRoom && $existingRoom['images']) {
        $existingImages = json_decode($existingRoom['images'], true) ?: [];
    }
    
    // Merge new images with existing ones (limit to 3 total)
    $allImages = array_merge($existingImages, $uploadedFiles);
    if (count($allImages) > 3) {
        // Keep only the first 3
        $allImages = array_slice($allImages, 0, 3);
    }
    
    // Update database
    $updateQuery = "UPDATE rooms SET images = :images WHERE id = :room_id";
    $updateStmt = $db->prepare($updateQuery);
    $imagesJson = json_encode($allImages);
    $updateStmt->bindParam(':images', $imagesJson);
    $updateStmt->bindParam(':room_id', $roomId);
    
    if ($updateStmt->execute()) {
        sendSuccess([
            'uploaded' => count($uploadedFiles),
            'total' => count($allImages),
            'images' => $allImages,
            'errors' => $errors
        ], 'Images uploaded successfully');
    } else {
        sendError('Failed to update room images', 500);
    }
    
} catch (Exception $e) {
    error_log("Room image upload error: " . $e->getMessage());
    sendError('Failed to upload images: ' . $e->getMessage(), 500);
}

