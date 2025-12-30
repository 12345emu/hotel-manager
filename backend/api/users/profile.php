<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';

$method = $_SERVER['REQUEST_METHOD'];
$userId = getUserId();

try {
    $database = new Database();
    $db = $database->getConnection();

    switch ($method) {
        case 'GET':
            // Get user profile
            $query = "SELECT id, email, first_name, last_name, phone, status, avatar FROM users WHERE id = :id";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':id', $userId);
            $stmt->execute();
            $user = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if (!$user) {
                sendError('User not found', 404);
            }
            
            sendSuccess($user);
            break;
            
        case 'PUT':
            // Update user profile
            $data = getRequestBody();
            
            $updateFields = [];
            $params = [':id' => $userId];
            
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
            
            // Handle password change
            if (isset($data['new_password']) && !empty($data['new_password'])) {
                if (!isset($data['current_password']) || empty($data['current_password'])) {
                    sendError('Current password is required', 400);
                }
                
                // Verify current password
                $checkQuery = "SELECT password FROM users WHERE id = :id";
                $checkStmt = $db->prepare($checkQuery);
                $checkStmt->bindParam(':id', $userId);
                $checkStmt->execute();
                $user = $checkStmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$user || !password_verify($data['current_password'], $user['password'])) {
                    sendError('Current password is incorrect', 400);
                }
                
                // Validate new password length
                if (strlen($data['new_password']) < 6) {
                    sendError('New password must be at least 6 characters', 400);
                }
                
                // Hash new password
                $hashedPassword = password_hash($data['new_password'], PASSWORD_DEFAULT);
                $updateFields[] = "password = :password";
                $params[':password'] = $hashedPassword;
            }
            
            if (empty($updateFields)) {
                sendError('No fields to update', 400);
            }
            
            $query = "UPDATE users SET " . implode(', ', $updateFields) . " WHERE id = :id";
            $stmt = $db->prepare($query);
            
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            
            if ($stmt->execute()) {
                // Get updated user
                $getQuery = "SELECT id, email, first_name, last_name, phone, status, avatar FROM users WHERE id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $userId);
                $getStmt->execute();
                $updatedUser = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendSuccess($updatedUser, 'Profile updated successfully');
            } else {
                sendError('Failed to update profile', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (PDOException $e) {
    error_log("Profile API error: " . $e->getMessage());
    sendError('Database error', 500);
} catch (Exception $e) {
    error_log("Profile API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

