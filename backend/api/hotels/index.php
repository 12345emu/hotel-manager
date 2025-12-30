<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$method = $_SERVER['REQUEST_METHOD'];
$userId = getUserId();

try {
    $database = new Database();
    $db = $database->getConnection();
    
    switch ($method) {
        case 'GET':
            // Get all hotels for current user
            $query = "SELECT h.id, h.name, h.email, h.address, h.phone, h.website, 
                     h.subscription, h.subscription_start_date, h.subscription_end_date, 
                     h.subscription_status, h.status, h.created_at, h.images,
                     uh.role
                     FROM hotels h
                     JOIN user_hotels uh ON h.id = uh.hotel_id
                     WHERE uh.user_id = :user_id
                     ORDER BY h.created_at DESC";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();
            $hotels = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Parse images JSON for each hotel
            foreach ($hotels as &$hotel) {
                if (isset($hotel['images']) && $hotel['images']) {
                    $hotel['images'] = json_decode($hotel['images'], true) ?: [];
                } else {
                    $hotel['images'] = [];
                }
            }
            unset($hotel);
            
            sendSuccess($hotels);
            break;
            
        case 'POST':
            // Create new hotel
            $data = getRequestBody();
            
            // Validate required fields
            $required = ['name', 'subscription'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            // Validate subscription
            $validSubscriptions = ['basic', 'premium', 'enterprise'];
            if (!in_array($data['subscription'], $validSubscriptions)) {
                sendError('Invalid subscription plan', 400);
            }
            
            // Calculate subscription dates (1 month free trial)
            $subscriptionStartDate = date('Y-m-d');
            $subscriptionEndDate = date('Y-m-d', strtotime('+1 month'));
            
            // Insert new hotel
            $query = "INSERT INTO hotels (owner_id, name, email, address, phone, website, subscription, 
                      subscription_start_date, subscription_end_date, subscription_status) 
                      VALUES (:owner_id, :name, :email, :address, :phone, :website, :subscription, 
                      :subscription_start_date, :subscription_end_date, 'active')";
            
            $address = $data['address'] ?? null;
            $phone = $data['phone'] ?? null;
            $website = $data['website'] ?? null;
            $hotelEmail = $data['email'] ?? null;
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':owner_id', $userId);
            $stmt->bindParam(':name', $data['name']);
            $stmt->bindParam(':email', $hotelEmail);
            $stmt->bindParam(':address', $address);
            $stmt->bindParam(':phone', $phone);
            $stmt->bindParam(':website', $website);
            $stmt->bindParam(':subscription', $data['subscription']);
            $stmt->bindParam(':subscription_start_date', $subscriptionStartDate);
            $stmt->bindParam(':subscription_end_date', $subscriptionEndDate);
            
            if ($stmt->execute()) {
                $hotelId = $db->lastInsertId();
                
                // Link user to hotel
                $linkQuery = "INSERT INTO user_hotels (user_id, hotel_id, role) VALUES (:user_id, :hotel_id, 'owner')";
                $linkStmt = $db->prepare($linkQuery);
                $linkStmt->bindParam(':user_id', $userId);
                $linkStmt->bindParam(':hotel_id', $hotelId);
                $linkStmt->execute();
                
                // Get created hotel
                $getQuery = "SELECT h.id, h.name, h.email, h.address, h.phone, h.website, 
                            h.subscription, h.subscription_start_date, h.subscription_end_date, 
                            h.subscription_status, h.status, h.created_at, h.images
                            FROM hotels h WHERE h.id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $hotelId);
                $getStmt->execute();
                $hotel = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendSuccess($hotel, 'Hotel created successfully');
            } else {
                sendError('Failed to create hotel', 500);
            }
            break;
            
        case 'PUT':
            // Update hotel
            $data = getRequestBody();
            
            if (!isset($data['id'])) {
                sendError('Hotel ID is required', 400);
            }
            
            $hotelId = $data['id'];
            
            // Verify user is owner of this hotel
            $checkQuery = "SELECT uh.role FROM user_hotels uh WHERE uh.user_id = :user_id AND uh.hotel_id = :hotel_id";
            $checkStmt = $db->prepare($checkQuery);
            $checkStmt->bindParam(':user_id', $userId);
            $checkStmt->bindParam(':hotel_id', $hotelId);
            $checkStmt->execute();
            $userHotel = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$userHotel || $userHotel['role'] !== 'owner') {
                sendError('You do not have permission to update this hotel', 403);
            }
            
            // Build update query dynamically
            $updateFields = [];
            $allowedFields = ['name', 'email', 'address', 'phone', 'website', 'subscription', 'status'];
            
            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $updateFields[] = "$field = :$field";
                }
            }
            
            if (empty($updateFields)) {
                sendError('No valid fields to update', 400);
            }
            
            $query = "UPDATE hotels SET " . implode(', ', $updateFields) . " WHERE id = :id";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':id', $hotelId);
            
            foreach ($allowedFields as $field) {
                if (isset($data[$field])) {
                    $stmt->bindValue(":$field", $data[$field]);
                }
            }
            
            if ($stmt->execute()) {
                // Get updated hotel
                $getQuery = "SELECT h.id, h.name, h.email, h.address, h.phone, h.website, 
                            h.subscription, h.subscription_start_date, h.subscription_end_date, 
                            h.subscription_status, h.status, h.created_at, h.images,
                            uh.role
                            FROM hotels h
                            JOIN user_hotels uh ON h.id = uh.hotel_id
                            WHERE h.id = :id AND uh.user_id = :user_id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $hotelId);
                $getStmt->bindParam(':user_id', $userId);
                $getStmt->execute();
                $hotel = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                // Parse images JSON
                if (isset($hotel['images']) && $hotel['images']) {
                    $hotel['images'] = json_decode($hotel['images'], true) ?: [];
                } else {
                    $hotel['images'] = [];
                }
                
                sendSuccess($hotel, 'Hotel updated successfully');
            } else {
                sendError('Failed to update hotel', 500);
            }
            break;
            
        case 'DELETE':
            // Delete hotel
            $hotelId = isset($_GET['id']) ? $_GET['id'] : null;
            
            if (!$hotelId) {
                sendError('Hotel ID is required', 400);
            }
            
            // Verify user is owner of this hotel
            $checkQuery = "SELECT uh.role FROM user_hotels uh WHERE uh.user_id = :user_id AND uh.hotel_id = :hotel_id";
            $checkStmt = $db->prepare($checkQuery);
            $checkStmt->bindParam(':user_id', $userId);
            $checkStmt->bindParam(':hotel_id', $hotelId);
            $checkStmt->execute();
            $userHotel = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$userHotel || $userHotel['role'] !== 'owner') {
                sendError('You do not have permission to delete this hotel', 403);
            }
            
            // Check if hotel has any bookings or rooms
            $checkBookingsQuery = "SELECT COUNT(*) as count FROM bookings WHERE hotel_id = :hotel_id";
            $checkBookingsStmt = $db->prepare($checkBookingsQuery);
            $checkBookingsStmt->bindParam(':hotel_id', $hotelId);
            $checkBookingsStmt->execute();
            $bookingsCount = $checkBookingsStmt->fetch(PDO::FETCH_ASSOC)['count'];
            
            if ($bookingsCount > 0) {
                sendError('Cannot delete hotel with existing bookings. Please delete all bookings first.', 400);
            }
            
            // Delete hotel (cascade will handle user_hotels, rooms, etc. if foreign keys are set up)
            $deleteQuery = "DELETE FROM hotels WHERE id = :id";
            $deleteStmt = $db->prepare($deleteQuery);
            $deleteStmt->bindParam(':id', $hotelId);
            
            if ($deleteStmt->execute()) {
                sendSuccess(null, 'Hotel deleted successfully');
            } else {
                sendError('Failed to delete hotel', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log("Hotels API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

