<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$method = $_SERVER['REQUEST_METHOD'];
$hotelId = getHotelId();

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Check subscription
    checkSubscription($db, $hotelId);
    
    switch ($method) {
        case 'GET':
            // Get all clients for hotel
            $query = "SELECT * FROM clients WHERE hotel_id = :hotel_id ORDER BY last_name, first_name";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId);
            $stmt->execute();
            $clients = $stmt->fetchAll();
            
            sendSuccess($clients);
            break;
            
        case 'POST':
            // Create new client
            $data = getRequestBody();
            $required = ['first_name', 'last_name'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            $query = "INSERT INTO clients (hotel_id, first_name, last_name, email, phone, address, notes) 
                      VALUES (:hotel_id, :first_name, :last_name, :email, :phone, :address, :notes)";
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId);
            $stmt->bindParam(':first_name', $data['first_name']);
            $stmt->bindParam(':last_name', $data['last_name']);
            $stmt->bindValue(':email', $data['email'] ?? null);
            $stmt->bindValue(':phone', $data['phone'] ?? null);
            $stmt->bindValue(':address', $data['address'] ?? null);
            $stmt->bindValue(':notes', $data['notes'] ?? null);
            
            if ($stmt->execute()) {
                $clientId = $db->lastInsertId();
                $getQuery = "SELECT * FROM clients WHERE id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $clientId);
                $getStmt->execute();
                $client = $getStmt->fetch();
                
                sendSuccess($client, 'Client created successfully', 201);
            } else {
                sendError('Failed to create client', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log("Clients API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

