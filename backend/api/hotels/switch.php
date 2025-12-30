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
    
    $data = getRequestBody();
    
    if (!isset($data['hotel_id'])) {
        sendError('hotel_id is required', 400);
    }
    
    $hotelId = $data['hotel_id'];
    
    // Verify user has access to this hotel
    $checkQuery = "SELECT h.id, h.name, h.email, h.subscription, h.status,
                   h.subscription_start_date, h.subscription_end_date, h.subscription_status,
                   uh.role
                   FROM hotels h
                   JOIN user_hotels uh ON h.id = uh.hotel_id
                   WHERE uh.user_id = :user_id AND h.id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':user_id', $userId);
    $checkStmt->bindParam(':hotel_id', $hotelId);
    $checkStmt->execute();
    $hotel = $checkStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$hotel) {
        sendError('Hotel not found or access denied', 404);
    }
    
    // Generate new token with updated hotel_id
    $userQuery = "SELECT id, email FROM users WHERE id = :id";
    $userStmt = $db->prepare($userQuery);
    $userStmt->bindParam(':id', $userId);
    $userStmt->execute();
    $user = $userStmt->fetch();
    
    sendSuccess([
        'hotel' => $hotel,
        'token' => base64_encode(json_encode([
            'id' => $user['id'],
            'email' => $user['email'],
            'hotel_id' => $hotelId
        ]))
    ], 'Hotel switched successfully');
    
} catch (Exception $e) {
    error_log("Switch hotel error: " . $e->getMessage());
    sendError('Failed to switch hotel', 500);
}

