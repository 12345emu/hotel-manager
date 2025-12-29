<?php
/**
 * Subscription Middleware
 * Check if hotel subscription is active
 */

function checkSubscription($db, $hotelId) {
    $query = "SELECT subscription_status, subscription_end_date, subscription 
              FROM hotels WHERE id = :hotel_id";
    $stmt = $db->prepare($query);
    $stmt->bindParam(':hotel_id', $hotelId);
    $stmt->execute();
    $hotel = $stmt->fetch();
    
    if (!$hotel) {
        sendError('Hotel not found', 404);
    }
    
    // Check if subscription has expired
    $today = date('Y-m-d');
    $endDate = $hotel['subscription_end_date'];
    
    if ($endDate && $endDate < $today) {
        // Update status to expired
        $updateQuery = "UPDATE hotels SET subscription_status = 'expired' WHERE id = :hotel_id";
        $updateStmt = $db->prepare($updateQuery);
        $updateStmt->bindParam(':hotel_id', $hotelId);
        $updateStmt->execute();
        
        sendError('Your subscription has expired. Please renew to continue using the service.', 403);
    }
    
    if ($hotel['subscription_status'] !== 'active') {
        sendError('Your subscription is not active. Please contact support.', 403);
    }
    
    return $hotel;
}


