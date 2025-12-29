<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: DELETE, OPTIONS');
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
        sendError('Unauthorized: Only owners and managers can delete staff', 403);
    }
    
    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        $data = getRequestBody();
        
        if (!isset($data['id'])) {
            sendError('User ID is required', 400);
        }
        
        $targetUserId = (int)$data['id'];
        
        // Prevent self-deletion
        if ($targetUserId === $userId) {
            sendError('You cannot delete your own account', 400);
        }
        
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
        
        // Prevent deletion of owners (only owners can delete owners)
        if ($targetUser['role'] === 'owner' && $userRole['role'] !== 'owner') {
            sendError('Only owners can delete other owners', 403);
        }
        
        // Start transaction
        $db->beginTransaction();
        
        try {
            // Remove user from hotel (delete from user_hotels)
            $deleteLinkQuery = "DELETE FROM user_hotels 
                               WHERE user_id = :user_id AND hotel_id = :hotel_id";
            $deleteLinkStmt = $db->prepare($deleteLinkQuery);
            $deleteLinkStmt->bindParam(':user_id', $targetUserId, PDO::PARAM_INT);
            $deleteLinkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $deleteLinkStmt->execute();
            
            // Check if user is linked to other hotels
            $checkOtherHotelsQuery = "SELECT COUNT(*) as count FROM user_hotels WHERE user_id = :user_id";
            $checkStmt = $db->prepare($checkOtherHotelsQuery);
            $checkStmt->bindParam(':user_id', $targetUserId, PDO::PARAM_INT);
            $checkStmt->execute();
            $otherHotels = $checkStmt->fetch(PDO::FETCH_ASSOC);
            
            // Only delete user if not linked to other hotels
            if ($otherHotels['count'] == 0) {
                // Delete user account
                $deleteUserQuery = "DELETE FROM users WHERE id = :user_id";
                $deleteUserStmt = $db->prepare($deleteUserQuery);
                $deleteUserStmt->bindParam(':user_id', $targetUserId, PDO::PARAM_INT);
                $deleteUserStmt->execute();
            }
            
            $db->commit();
            sendSuccess(null, 'User removed successfully');
            
        } catch (Exception $e) {
            $db->rollBack();
            error_log('Error deleting user: ' . $e->getMessage());
            sendError('Failed to delete user: ' . $e->getMessage(), 500);
        }
    } else {
        sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log('Users Delete API Error: ' . $e->getMessage());
    sendError('Server error: ' . $e->getMessage(), 500);
}

