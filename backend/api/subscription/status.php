<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';

$hotelId = getHotelId();

try {
    $database = new Database();
    $db = $database->getConnection();
    
    $query = "SELECT subscription, subscription_start_date, subscription_end_date, subscription_status 
              FROM hotels WHERE id = :hotel_id";
    $stmt = $db->prepare($query);
    $stmt->bindParam(':hotel_id', $hotelId);
    $stmt->execute();
    $subscription = $stmt->fetch();
    
    if (!$subscription) {
        sendError('Subscription not found', 404);
    }
    
    // Check if expired
    $today = date('Y-m-d');
    $endDate = $subscription['subscription_end_date'];
    $isExpired = $endDate && $endDate < $today;
    $daysRemaining = $endDate ? max(0, (strtotime($endDate) - strtotime($today)) / 86400) : 0;
    
    sendSuccess([
        'subscription' => $subscription['subscription'],
        'start_date' => $subscription['subscription_start_date'],
        'end_date' => $subscription['subscription_end_date'],
        'status' => $subscription['subscription_status'],
        'is_expired' => $isExpired,
        'days_remaining' => (int)$daysRemaining,
        'is_active' => $subscription['subscription_status'] === 'active' && !$isExpired
    ]);
    
} catch (Exception $e) {
    error_log("Subscription status error: " . $e->getMessage());
    sendError('Failed to fetch subscription status', 500);
}

