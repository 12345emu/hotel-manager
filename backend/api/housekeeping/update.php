<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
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

if ($method !== 'POST') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Check subscription
    checkSubscription($db, $hotelId);
    
    $data = getRequestBody();
    
    $taskId = $data['id'] ?? null;
    
    if (!$taskId) {
        sendError('Task ID is required', 400);
    }
    
    // Verify task belongs to hotel
    $checkQuery = "SELECT id, room_id, status FROM housekeeping_tasks WHERE id = :id AND hotel_id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':id', $taskId, PDO::PARAM_INT);
    $checkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $checkStmt->execute();
    
    $task = $checkStmt->fetch(PDO::FETCH_ASSOC);
    if (!$task) {
        sendError('Task not found or access denied', 404);
    }
    
    // Build update query
    $updates = [];
    $params = [':id' => $taskId, ':hotel_id' => $hotelId];
    
    if (isset($data['status'])) {
        $validStatuses = ['pending', 'in_progress', 'completed', 'cancelled'];
        if (!in_array($data['status'], $validStatuses)) {
            sendError('Invalid status', 400);
        }
        $updates[] = "status = :status";
        $params[':status'] = $data['status'];
        
        // Set timestamps based on status
        if ($data['status'] === 'in_progress' && $task['status'] !== 'in_progress') {
            $updates[] = "started_at = NOW()";
        }
        if ($data['status'] === 'completed' && $task['status'] !== 'completed') {
            $updates[] = "completed_at = NOW()";
        }
    }
    
    if (isset($data['assigned_to'])) {
        $updates[] = "assigned_to = :assigned_to";
        $params[':assigned_to'] = $data['assigned_to'] ?: null;
    }
    
    if (isset($data['priority'])) {
        $validPriorities = ['low', 'medium', 'high', 'urgent'];
        if (!in_array($data['priority'], $validPriorities)) {
            sendError('Invalid priority', 400);
        }
        $updates[] = "priority = :priority";
        $params[':priority'] = $data['priority'];
    }
    
    if (isset($data['notes'])) {
        $updates[] = "notes = :notes";
        $params[':notes'] = $data['notes'] ?: null;
    }
    
    if (empty($updates)) {
        sendError('No valid fields to update', 400);
    }
    
    $updateQuery = "UPDATE housekeeping_tasks SET " . implode(', ', $updates) . " WHERE id = :id AND hotel_id = :hotel_id";
    $updateStmt = $db->prepare($updateQuery);
    
    foreach ($params as $key => $value) {
        $updateStmt->bindValue($key, $value);
    }
    
    if ($updateStmt->execute()) {
        // Update room status based on task completion
        if (isset($data['status']) && $data['status'] === 'completed') {
            $updateRoom = "UPDATE rooms SET status = 'available' WHERE id = :room_id";
            $updateRoomStmt = $db->prepare($updateRoom);
            $updateRoomStmt->bindParam(':room_id', $task['room_id'], PDO::PARAM_INT);
            $updateRoomStmt->execute();
        }
        
        // Get updated task
        $getQuery = "SELECT ht.*, r.room_number, r.room_type 
                     FROM housekeeping_tasks ht
                     LEFT JOIN rooms r ON ht.room_id = r.id
                     WHERE ht.id = :id AND ht.hotel_id = :hotel_id";
        $getStmt = $db->prepare($getQuery);
        $getStmt->bindParam(':id', $taskId, PDO::PARAM_INT);
        $getStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $getStmt->execute();
        $updatedTask = $getStmt->fetch(PDO::FETCH_ASSOC);
        
        sendSuccess($updatedTask, 'Task updated successfully');
    } else {
        sendError('Failed to update task', 500);
    }
    
} catch (Exception $e) {
    error_log("Update housekeeping task error: " . $e->getMessage());
    sendError('Failed to update task', 500);
}

