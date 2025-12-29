<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: PUT, PATCH, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Content-Type: application/json; charset=UTF-8');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Error handling
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

try {
    require_once '../../config/config.php';
    require_once '../../config/database.php';
    require_once '../middleware/auth.php';
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Server configuration error: ' . $e->getMessage()
    ]);
    exit();
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Verify authentication
    $userId = getUserId();
    $hotelId = getHotelId();
    
    // Check if user is owner or manager
    $checkRoleQuery = "SELECT uh.role FROM user_hotels uh 
                      WHERE uh.user_id = :user_id AND uh.hotel_id = :hotel_id";
    $checkRoleStmt = $db->prepare($checkRoleQuery);
    $checkRoleStmt->bindParam(':user_id', $userId, PDO::PARAM_INT);
    $checkRoleStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $checkRoleStmt->execute();
    $userRole = $checkRoleStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$userRole || !in_array($userRole['role'], ['owner', 'manager'])) {
        sendError('Unauthorized: Only owners and managers can update staff', 403);
    }
    
    if ($_SERVER['REQUEST_METHOD'] === 'PUT' || $_SERVER['REQUEST_METHOD'] === 'PATCH') {
        $data = getRequestBody();
        
        if (!isset($data['id'])) {
            sendError('User ID is required', 400);
        }
        
        $targetUserId = (int)$data['id'];
        
        // Verify target user belongs to this hotel
        $verifyQuery = "SELECT uh.role FROM user_hotels uh 
                       WHERE uh.user_id = :target_user_id AND uh.hotel_id = :hotel_id";
        $verifyStmt = $db->prepare($verifyQuery);
        $verifyStmt->bindParam(':target_user_id', $targetUserId, PDO::PARAM_INT);
        $verifyStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $verifyStmt->execute();
        $targetUser = $verifyStmt->fetch(PDO::FETCH_ASSOC);
        
        if (!$targetUser) {
            sendError('User not found or does not belong to this hotel', 404);
        }
        
        // Prevent owners from being demoted (only if current user is not owner)
        if ($userRole['role'] === 'manager' && $targetUser['role'] === 'owner') {
            sendError('Managers cannot modify owners', 403);
        }
        
        // Build update query dynamically
        $updateFields = [];
        $params = [':id' => $targetUserId];
        
        if (isset($data['first_name'])) {
            $updateFields[] = "first_name = :first_name";
            $params[':first_name'] = $data['first_name'];
        }
        
        if (isset($data['last_name'])) {
            $updateFields[] = "last_name = :last_name";
            $params[':last_name'] = $data['last_name'];
        }
        
        if (isset($data['phone'])) {
            $updateFields[] = "phone = :phone";
            $params[':phone'] = $data['phone'];
        }
        
        if (isset($data['status'])) {
            $validStatuses = ['active', 'inactive', 'suspended'];
            if (!in_array($data['status'], $validStatuses)) {
                sendError('Invalid status', 400);
            }
            $updateFields[] = "status = :status";
            $params[':status'] = $data['status'];
        }
        
        if (isset($data['password']) && !empty($data['password'])) {
            if (strlen($data['password']) < 6) {
                sendError('Password must be at least 6 characters', 400);
            }
            $hashedPassword = password_hash($data['password'], PASSWORD_DEFAULT);
            $updateFields[] = "password = :password";
            $params[':password'] = $hashedPassword;
        }
        
        if (isset($data['role'])) {
            $validRoles = ['staff', 'manager'];
            if (!in_array($data['role'], $validRoles)) {
                sendError('Invalid role. Must be "staff" or "manager"', 400);
            }
            // Only owners can change roles to manager
            if ($data['role'] === 'manager' && $userRole['role'] !== 'owner') {
                sendError('Only owners can assign manager role', 403);
            }
        }
        
        if (empty($updateFields)) {
            sendError('No fields to update', 400);
        }
        
        // Start transaction
        $db->beginTransaction();
        
        try {
            // Update user table
            $userUpdateQuery = "UPDATE users SET " . implode(', ', $updateFields) . " WHERE id = :id";
            $userUpdateStmt = $db->prepare($userUpdateQuery);
            foreach ($params as $key => $value) {
                if ($key !== ':id') {
                    $userUpdateStmt->bindValue($key, $value);
                } else {
                    $userUpdateStmt->bindParam($key, $value, PDO::PARAM_INT);
                }
            }
            $userUpdateStmt->execute();
            
            // Update role in user_hotels if role is being changed
            if (isset($data['role'])) {
                $roleUpdateQuery = "UPDATE user_hotels SET role = :role 
                                    WHERE user_id = :user_id AND hotel_id = :hotel_id";
                $roleUpdateStmt = $db->prepare($roleUpdateQuery);
                $roleUpdateStmt->bindParam(':role', $data['role']);
                $roleUpdateStmt->bindParam(':user_id', $targetUserId, PDO::PARAM_INT);
                $roleUpdateStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $roleUpdateStmt->execute();
            }
            
            $db->commit();
            
            // Fetch updated user
            $getQuery = "SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.status, u.created_at,
                                uh.role
                         FROM users u
                         INNER JOIN user_hotels uh ON u.id = uh.user_id
                         WHERE u.id = :user_id AND uh.hotel_id = :hotel_id";
            $getStmt = $db->prepare($getQuery);
            $getStmt->bindParam(':user_id', $targetUserId, PDO::PARAM_INT);
            $getStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $getStmt->execute();
            $updatedUser = $getStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($updatedUser) {
                $userData = [
                    'id' => (int)$updatedUser['id'],
                    'email' => $updatedUser['email'],
                    'first_name' => $updatedUser['first_name'],
                    'last_name' => $updatedUser['last_name'],
                    'phone' => $updatedUser['phone'],
                    'status' => $updatedUser['status'],
                    'role' => $updatedUser['role'],
                    'created_at' => $updatedUser['created_at']
                ];
                sendSuccess($userData, 'User updated successfully');
            } else {
                sendError('User updated but failed to retrieve', 500);
            }
            
        } catch (Exception $e) {
            $db->rollBack();
            error_log('Error updating user: ' . $e->getMessage());
            sendError('Failed to update user: ' . $e->getMessage(), 500);
        }
    } else {
        sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log('Users Update API Error: ' . $e->getMessage());
    sendError('Server error: ' . $e->getMessage(), 500);
}

