<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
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
    
    // Validate hotel_id
    $hotelId = (int)$hotelId;
    if (!$hotelId || $hotelId <= 0) {
        error_log("Users API - Invalid hotel_id: " . $hotelId);
        sendError('Invalid hotel ID', 400);
    }
    
    // Verify hotel exists
    $hotelCheckQuery = "SELECT id, name FROM hotels WHERE id = :hotel_id LIMIT 1";
    $hotelCheckStmt = $db->prepare($hotelCheckQuery);
    $hotelCheckStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $hotelCheckStmt->execute();
    $hotel = $hotelCheckStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$hotel) {
        error_log("Users API - Hotel not found: " . $hotelId);
        sendError('Hotel not found', 404);
    }
    
    // Check if user is owner or manager (only they can manage staff)
    $checkRoleQuery = "SELECT uh.role FROM user_hotels uh 
                      WHERE uh.user_id = :user_id AND uh.hotel_id = :hotel_id";
    $checkRoleStmt = $db->prepare($checkRoleQuery);
    $checkRoleStmt->bindParam(':user_id', $userId, PDO::PARAM_INT);
    $checkRoleStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $checkRoleStmt->execute();
    $userRole = $checkRoleStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$userRole || !in_array($userRole['role'], ['owner', 'manager'])) {
        sendError('Unauthorized: Only owners and managers can manage staff', 403);
    }
    
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        // Get all users/staff for this hotel
        $query = "SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.status, u.created_at,
                         uh.role
                  FROM users u
                  INNER JOIN user_hotels uh ON u.id = uh.user_id
                  WHERE uh.hotel_id = :hotel_id
                  ORDER BY u.created_at DESC";
        
        $stmt = $db->prepare($query);
        $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $stmt->execute();
        
        $users = [];
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $users[] = [
                'id' => (int)$row['id'],
                'email' => $row['email'],
                'first_name' => $row['first_name'],
                'last_name' => $row['last_name'],
                'phone' => $row['phone'],
                'status' => $row['status'],
                'role' => $row['role'],
                'created_at' => $row['created_at']
            ];
        }
        
        sendSuccess($users, 'Users retrieved successfully');
        
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // Create new user/staff
        $data = getRequestBody();
        
        // Validate required fields
        $required = ['email', 'password', 'first_name', 'last_name', 'role'];
        $missing = validateRequired($data, $required);
        
        if (!empty($missing)) {
            sendError('Missing required fields: ' . implode(', ', $missing), 400);
        }
        
        // Validate email format
        if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            sendError('Invalid email format', 400);
        }
        
        // Validate password length
        if (strlen($data['password']) < 6) {
            sendError('Password must be at least 6 characters', 400);
        }
        
        // Validate role
        $validRoles = ['staff', 'manager'];
        if (!in_array($data['role'], $validRoles)) {
            sendError('Invalid role. Must be "staff" or "manager"', 400);
        }
        
        // Check if email already exists in users table
        $checkQuery = "SELECT id FROM users WHERE email = :email LIMIT 1";
        $checkStmt = $db->prepare($checkQuery);
        $checkStmt->bindParam(':email', $data['email']);
        $checkStmt->execute();
        $existingUser = $checkStmt->fetch(PDO::FETCH_ASSOC);
        
        if ($existingUser) {
            // Check if user is already linked to this hotel
            $checkLinkQuery = "SELECT id FROM user_hotels 
                              WHERE user_id = :user_id AND hotel_id = :hotel_id";
            $checkLinkStmt = $db->prepare($checkLinkQuery);
            $checkLinkStmt->bindParam(':user_id', $existingUser['id'], PDO::PARAM_INT);
            $checkLinkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $checkLinkStmt->execute();
            
            if ($checkLinkStmt->fetch()) {
                sendError('This user is already a staff member of this hotel', 409);
            }
            // If user exists but not linked to this hotel, we'll allow adding them to this hotel
            // (user can work at multiple hotels)
        }
        
        // Start transaction
        $db->beginTransaction();
        
        try {
            $newUserId = null;
            
            // If user already exists, use existing user ID
            if ($existingUser) {
                $newUserId = (int)$existingUser['id'];
            } else {
                // Create new user
                $hashedPassword = password_hash($data['password'], PASSWORD_DEFAULT);
                $phone = $data['phone'] ?? null;
                
                $userQuery = "INSERT INTO users (email, password, first_name, last_name, phone, status) 
                             VALUES (:email, :password, :first_name, :last_name, :phone, 'active')";
                
                $userStmt = $db->prepare($userQuery);
                $userStmt->bindParam(':email', $data['email']);
                $userStmt->bindParam(':password', $hashedPassword);
                $userStmt->bindParam(':first_name', $data['first_name']);
                $userStmt->bindParam(':last_name', $data['last_name']);
                $userStmt->bindParam(':phone', $phone);
                $userStmt->execute();
                
                $newUserId = $db->lastInsertId();
            }
            
            // Link user to hotel with role (using the authenticated user's hotel_id)
            // This ensures the new staff member is associated with the correct hotel
            $linkQuery = "INSERT INTO user_hotels (user_id, hotel_id, role) 
                         VALUES (:user_id, :hotel_id, :role)";
            $linkStmt = $db->prepare($linkQuery);
            $linkStmt->bindParam(':user_id', $newUserId, PDO::PARAM_INT);
            $linkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $linkStmt->bindParam(':role', $data['role']);
            $linkStmt->execute();
            
            // Log for debugging
            error_log("User created and linked to hotel - User ID: {$newUserId}, Hotel ID: {$hotelId}, Role: {$data['role']}");
            
            $db->commit();
            
            // Fetch created user
            $getQuery = "SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.status, u.created_at,
                                uh.role
                         FROM users u
                         INNER JOIN user_hotels uh ON u.id = uh.user_id
                         WHERE u.id = :user_id AND uh.hotel_id = :hotel_id";
            $getStmt = $db->prepare($getQuery);
            $getStmt->bindParam(':user_id', $newUserId, PDO::PARAM_INT);
            $getStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $getStmt->execute();
            $newUser = $getStmt->fetch(PDO::FETCH_ASSOC);
            
            if ($newUser) {
                $userData = [
                    'id' => (int)$newUser['id'],
                    'email' => $newUser['email'],
                    'first_name' => $newUser['first_name'],
                    'last_name' => $newUser['last_name'],
                    'phone' => $newUser['phone'],
                    'status' => $newUser['status'],
                    'role' => $newUser['role'],
                    'created_at' => $newUser['created_at']
                ];
                sendSuccess($userData, 'User created successfully');
            } else {
                sendError('User created but failed to retrieve', 500);
            }
            
        } catch (Exception $e) {
            $db->rollBack();
            error_log('Error creating user: ' . $e->getMessage());
            sendError('Failed to create user: ' . $e->getMessage(), 500);
        }
    } else {
        sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log('Users API Error: ' . $e->getMessage());
    sendError('Server error: ' . $e->getMessage(), 500);
}

