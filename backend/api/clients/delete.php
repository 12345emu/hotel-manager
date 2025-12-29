<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$method = $_SERVER['REQUEST_METHOD'];
$hotelId = getHotelId();

if ($method !== 'POST') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    checkSubscription($db, $hotelId);
    
    $data = getRequestBody();
    
    $clientId = $data['id'] ?? null;
    
    if (!$clientId) {
        sendError('Client ID is required', 400);
    }
    
    // Verify client belongs to hotel
    $checkQuery = "SELECT id FROM clients WHERE id = :id AND hotel_id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':id', $clientId, PDO::PARAM_INT);
    $checkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $checkStmt->execute();
    
    if (!$checkStmt->fetch()) {
        sendError('Client not found or access denied', 404);
    }
    
    // Check if client has bookings
    $bookingsQuery = "SELECT COUNT(*) as count FROM bookings WHERE client_id = :client_id";
    $bookingsStmt = $db->prepare($bookingsQuery);
    $bookingsStmt->bindParam(':client_id', $clientId, PDO::PARAM_INT);
    $bookingsStmt->execute();
    $bookingsCount = $bookingsStmt->fetch(PDO::FETCH_ASSOC)['count'];
    
    if ($bookingsCount > 0) {
        sendError("Cannot delete client with {$bookingsCount} booking(s). Please remove bookings first or unlink the client from bookings.", 400);
    }
    
    // Delete client
    $deleteQuery = "DELETE FROM clients WHERE id = :id AND hotel_id = :hotel_id";
    $deleteStmt = $db->prepare($deleteQuery);
    $deleteStmt->bindParam(':id', $clientId, PDO::PARAM_INT);
    $deleteStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    
    if ($deleteStmt->execute()) {
        sendSuccess(null, 'Client deleted successfully');
    } else {
        sendError('Failed to delete client', 500);
    }
    
} catch (Exception $e) {
    error_log("Delete client error: " . $e->getMessage());
    sendError('Failed to delete client', 500);
}

