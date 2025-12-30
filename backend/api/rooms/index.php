<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Content-Type: application/json; charset=UTF-8');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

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
            // Get all rooms for hotel
            $query = "SELECT * FROM rooms WHERE hotel_id = :hotel_id ORDER BY room_number";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId);
            $stmt->execute();
            $rooms = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            // Parse images JSON for each room
            foreach ($rooms as &$room) {
                if ($room['images']) {
                    $room['images'] = json_decode($room['images'], true) ?: [];
                } else {
                    $room['images'] = [];
                }
            }
            
            sendSuccess($rooms);
            break;
            
        case 'POST':
            // Create new room
            $data = getRequestBody();
            $required = ['room_number', 'room_type', 'price_per_night'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            $query = "INSERT INTO rooms (hotel_id, room_number, room_type, price_per_night, status, amenities, description) 
                      VALUES (:hotel_id, :room_number, :room_type, :price_per_night, :status, :amenities, :description)";
            
            $status = $data['status'] ?? 'available';
            $amenities = $data['amenities'] ?? null;
            $description = $data['description'] ?? null;
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId);
            $stmt->bindParam(':room_number', $data['room_number']);
            $stmt->bindParam(':room_type', $data['room_type']);
            $stmt->bindParam(':price_per_night', $data['price_per_night']);
            $stmt->bindParam(':status', $status);
            $stmt->bindParam(':amenities', $amenities);
            $stmt->bindParam(':description', $description);
            
            if ($stmt->execute()) {
                $roomId = $db->lastInsertId();
                $getQuery = "SELECT * FROM rooms WHERE id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $roomId);
                $getStmt->execute();
                $room = $getStmt->fetch();
                
                sendSuccess($room, 'Room created successfully');
            } else {
                sendError('Failed to create room', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (PDOException $e) {
    error_log("Rooms API error: " . $e->getMessage());
    sendError('Database error', 500);
} catch (Exception $e) {
    error_log("Rooms API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

