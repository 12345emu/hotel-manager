<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$method = $_SERVER['REQUEST_METHOD'];
$hotelId = getHotelId();

if ($method !== 'GET') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    checkSubscription($db, $hotelId);
    
    $query = $_GET['q'] ?? '';
    
    if (empty($query)) {
        sendSuccess([]);
    }
    
    $searchQuery = "SELECT * FROM clients 
                    WHERE hotel_id = :hotel_id 
                    AND (
                        CONCAT(first_name, ' ', last_name) LIKE :search
                        OR email LIKE :search
                        OR phone LIKE :search
                    )
                    ORDER BY last_name, first_name
                    LIMIT 20";
    
    $stmt = $db->prepare($searchQuery);
    $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $searchTerm = "%{$query}%";
    $stmt->bindParam(':search', $searchTerm);
    $stmt->execute();
    $clients = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    sendSuccess($clients);
    
} catch (Exception $e) {
    error_log("Search clients error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

