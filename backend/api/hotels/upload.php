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
    
    if (!isset($_POST['hotel_id'])) {
        sendError('Hotel ID is required', 400);
    }
    
    $hotelId = $_POST['hotel_id'];
    
    // Verify user is owner of this hotel
    $checkQuery = "SELECT uh.role FROM user_hotels uh WHERE uh.user_id = :user_id AND uh.hotel_id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':user_id', $userId);
    $checkStmt->bindParam(':hotel_id', $hotelId);
    $checkStmt->execute();
    $userHotel = $checkStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$userHotel || $userHotel['role'] !== 'owner') {
        sendError('You do not have permission to upload images for this hotel', 403);
    }
    
    // Create uploads directory if it doesn't exist
    $uploadDir = '../../uploads/hotels/' . $hotelId . '/';
    if (!file_exists($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    
    $uploadedFiles = [];
    $errors = [];
    
    // Handle multiple file uploads
    if (isset($_FILES['images']) && is_array($_FILES['images']['name'])) {
        $fileCount = count($_FILES['images']['name']);
        
        // Limit to 7 images
        if ($fileCount > 7) {
            sendError('Maximum 7 images allowed', 400);
        }
        
        for ($i = 0; $i < $fileCount; $i++) {
            if ($_FILES['images']['error'][$i] === UPLOAD_ERR_OK) {
                $tmpName = $_FILES['images']['tmp_name'][$i];
                $fileName = $_FILES['images']['name'][$i];
                $fileSize = $_FILES['images']['size'][$i];
                $fileType = $_FILES['images']['type'][$i];
                
                // Validate file type
                $allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
                if (!in_array($fileType, $allowedTypes)) {
                    $errors[] = "File {$fileName} is not a valid image type";
                    continue;
                }
                
                // Validate file size (max 5MB)
                if ($fileSize > 5 * 1024 * 1024) {
                    $errors[] = "File {$fileName} exceeds 5MB limit";
                    continue;
                }
                
                // Generate unique filename
                $fileExtension = pathinfo($fileName, PATHINFO_EXTENSION);
                $newFileName = uniqid('hotel_', true) . '.' . $fileExtension;
                $filePath = $uploadDir . $newFileName;
                
                // Move uploaded file
                if (move_uploaded_file($tmpName, $filePath)) {
                    $uploadedFiles[] = 'uploads/hotels/' . $hotelId . '/' . $newFileName;
                } else {
                    $errors[] = "Failed to upload {$fileName}";
                }
            } else {
                $errors[] = "Error uploading file: " . $_FILES['images']['name'][$i];
            }
        }
    }
    
    if (empty($uploadedFiles) && !empty($errors)) {
        sendError('Failed to upload images: ' . implode(', ', $errors), 400);
    }
    
    // Get current images from database
    $getImagesQuery = "SELECT images FROM hotels WHERE id = :id";
    $getImagesStmt = $db->prepare($getImagesQuery);
    $getImagesStmt->bindParam(':id', $hotelId);
    $getImagesStmt->execute();
    $hotel = $getImagesStmt->fetch(PDO::FETCH_ASSOC);
    
    $existingImages = [];
    if ($hotel && $hotel['images']) {
        $existingImages = json_decode($hotel['images'], true) ?: [];
    }
    
    // Merge new images with existing ones (limit to 7 total)
    $allImages = array_merge($existingImages, $uploadedFiles);
    if (count($allImages) > 7) {
        $allImages = array_slice($allImages, 0, 7);
    }
    
    // Update hotel with new images
    $imagesJson = json_encode($allImages);
    $updateQuery = "UPDATE hotels SET images = :images WHERE id = :id";
    $updateStmt = $db->prepare($updateQuery);
    $updateStmt->bindParam(':images', $imagesJson);
    $updateStmt->bindParam(':id', $hotelId);
    
    if ($updateStmt->execute()) {
        sendSuccess([
            'images' => $allImages,
            'uploaded' => $uploadedFiles,
            'errors' => $errors
        ], 'Images uploaded successfully');
    } else {
        sendError('Failed to save images', 500);
    }
    
} catch (Exception $e) {
    error_log("Hotel image upload error: " . $e->getMessage());
    sendError('An error occurred: ' . $e->getMessage(), 500);
}

