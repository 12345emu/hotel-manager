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
                     h.subscription_status, h.status, h.created_at,
                     uh.role
                     FROM hotels h
                     JOIN user_hotels uh ON h.id = uh.hotel_id
                     WHERE uh.user_id = :user_id
                     ORDER BY h.created_at DESC";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':user_id', $userId);
            $stmt->execute();
            $hotels = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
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
                            h.subscription_status, h.status, h.created_at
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
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log("Hotels API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

