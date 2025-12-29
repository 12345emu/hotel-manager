<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';

$hotelId = getHotelId();
$data = getRequestBody();

if (!isset($data['id'])) {
    sendError('Room ID is required', 400);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Verify room belongs to hotel
    $checkQuery = "SELECT id FROM rooms WHERE id = :id AND hotel_id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':id', $data['id']);
    $checkStmt->bindParam(':hotel_id', $hotelId);
    $checkStmt->execute();
    
    if (!$checkStmt->fetch()) {
        sendError('Room not found', 404);
    }
    
    // Build update query dynamically
    $updates = [];
    $allowedFields = ['room_number', 'room_type', 'price_per_night', 'status', 'amenities', 'description'];
    
    foreach ($allowedFields as $field) {
        if (isset($data[$field])) {
            $updates[] = "$field = :$field";
        }
    }
    
    if (empty($updates)) {
        sendError('No fields to update', 400);
    }
    
    $query = "UPDATE rooms SET " . implode(', ', $updates) . " WHERE id = :id AND hotel_id = :hotel_id";
    $stmt = $db->prepare($query);
    
    foreach ($allowedFields as $field) {
        if (isset($data[$field])) {
            $stmt->bindValue(":$field", $data[$field]);
        }
    }
    $stmt->bindParam(':id', $data['id']);
    $stmt->bindParam(':hotel_id', $hotelId);
    
    if ($stmt->execute()) {
        $getQuery = "SELECT * FROM rooms WHERE id = :id";
        $getStmt = $db->prepare($getQuery);
        $getStmt->bindParam(':id', $data['id']);
        $getStmt->execute();
        $room = $getStmt->fetch();
        
        sendSuccess($room, 'Room updated successfully');
    } else {
        sendError('Failed to update room', 500);
    }
    
} catch (Exception $e) {
    error_log("Update room error: " . $e->getMessage());
    sendError('Update failed', 500);
}

