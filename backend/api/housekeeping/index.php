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
            // Get all housekeeping tasks for hotel
            $status = $_GET['status'] ?? null;
            $taskType = $_GET['task_type'] ?? null;
            
            $query = "SELECT 
                        ht.*,
                        r.room_number,
                        r.room_type,
                        r.status as room_status,
                        b.guest_name,
                        b.check_out
                      FROM housekeeping_tasks ht
                      LEFT JOIN rooms r ON ht.room_id = r.id
                      LEFT JOIN bookings b ON r.id = b.room_id AND b.status = 'checked_out' AND b.check_out = CURDATE()
                      WHERE ht.hotel_id = :hotel_id";
            
            $params = [':hotel_id' => $hotelId];
            
            if ($status) {
                $query .= " AND ht.status = :status";
                $params[':status'] = $status;
            }
            
            if ($taskType) {
                $query .= " AND ht.task_type = :task_type";
                $params[':task_type'] = $taskType;
            }
            
            $query .= " ORDER BY 
                        CASE ht.priority 
                            WHEN 'urgent' THEN 1 
                            WHEN 'high' THEN 2 
                            WHEN 'medium' THEN 3 
                            WHEN 'low' THEN 4 
                        END,
                        ht.created_at DESC";
            
            $stmt = $db->prepare($query);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $tasks = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            sendSuccess($tasks);
            break;
            
        case 'POST':
            // Create new housekeeping task
            $data = getRequestBody();
            $required = ['room_id', 'task_type'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            // Verify room belongs to hotel
            $roomId = (int)$data['room_id'];
            $roomQuery = "SELECT id FROM rooms WHERE id = :room_id AND hotel_id = :hotel_id";
            $roomStmt = $db->prepare($roomQuery);
            $roomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
            $roomStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $roomStmt->execute();
            
            if (!$roomStmt->fetch()) {
                sendError('Room not found or does not belong to your hotel', 404);
            }
            
            $query = "INSERT INTO housekeeping_tasks 
                      (hotel_id, room_id, task_type, status, priority, assigned_to, notes) 
                      VALUES 
                      (:hotel_id, :room_id, :task_type, :status, :priority, :assigned_to, :notes)";
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $stmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
            $stmt->bindParam(':task_type', $data['task_type']);
            $stmt->bindValue(':status', $data['status'] ?? 'pending');
            $stmt->bindValue(':priority', $data['priority'] ?? 'medium');
            $stmt->bindValue(':assigned_to', $data['assigned_to'] ?? null);
            $stmt->bindValue(':notes', $data['notes'] ?? null);
            
            if ($stmt->execute()) {
                $taskId = $db->lastInsertId();
                
                // Update room status to cleaning if task is checkout or deep_clean
                if (in_array($data['task_type'], ['checkout', 'deep_clean'])) {
                    $updateRoom = "UPDATE rooms SET status = 'cleaning' WHERE id = :room_id";
                    $updateRoomStmt = $db->prepare($updateRoom);
                    $updateRoomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
                    $updateRoomStmt->execute();
                }
                
                $getQuery = "SELECT ht.*, r.room_number, r.room_type 
                            FROM housekeeping_tasks ht
                            LEFT JOIN rooms r ON ht.room_id = r.id
                            WHERE ht.id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $taskId, PDO::PARAM_INT);
                $getStmt->execute();
                $task = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendSuccess($task, 'Housekeeping task created successfully');
            } else {
                sendError('Failed to create housekeeping task', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (PDOException $e) {
    error_log("Housekeeping API error: " . $e->getMessage());
    sendError('Database error', 500);
} catch (Exception $e) {
    error_log("Housekeeping API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

