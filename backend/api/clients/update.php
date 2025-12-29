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
    
    // Build update query
    $updates = [];
    $params = [':id' => $clientId, ':hotel_id' => $hotelId];
    
    if (isset($data['first_name'])) {
        $updates[] = "first_name = :first_name";
        $params[':first_name'] = $data['first_name'];
    }
    
    if (isset($data['last_name'])) {
        $updates[] = "last_name = :last_name";
        $params[':last_name'] = $data['last_name'];
    }
    
    if (isset($data['email'])) {
        $updates[] = "email = :email";
        $params[':email'] = $data['email'] ?: null;
    }
    
    if (isset($data['phone'])) {
        $updates[] = "phone = :phone";
        $params[':phone'] = $data['phone'] ?: null;
    }
    
    if (isset($data['address'])) {
        $updates[] = "address = :address";
        $params[':address'] = $data['address'] ?: null;
    }
    
    if (isset($data['notes'])) {
        $updates[] = "notes = :notes";
        $params[':notes'] = $data['notes'] ?: null;
    }
    
    if (empty($updates)) {
        sendError('No valid fields to update', 400);
    }
    
    $updateQuery = "UPDATE clients SET " . implode(', ', $updates) . " WHERE id = :id AND hotel_id = :hotel_id";
    $updateStmt = $db->prepare($updateQuery);
    
    foreach ($params as $key => $value) {
        $updateStmt->bindValue($key, $value);
    }
    
    if ($updateStmt->execute()) {
        $getQuery = "SELECT * FROM clients WHERE id = :id AND hotel_id = :hotel_id";
        $getStmt = $db->prepare($getQuery);
        $getStmt->bindParam(':id', $clientId, PDO::PARAM_INT);
        $getStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $getStmt->execute();
        $client = $getStmt->fetch(PDO::FETCH_ASSOC);
        
        sendSuccess($client, 'Client updated successfully');
    } else {
        sendError('Failed to update client', 500);
    }
    
} catch (Exception $e) {
    error_log("Update client error: " . $e->getMessage());
    sendError('Failed to update client', 500);
}

