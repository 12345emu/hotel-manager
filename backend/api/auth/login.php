<?php
// Set CORS headers first - BEFORE any output
$origin = $_SERVER['HTTP_ORIGIN'] ?? '*';
header("Access-Control-Allow-Origin: $origin");
header('Access-Control-Allow-Methods: POST, OPTIONS, GET');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json; charset=UTF-8');

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once '../../config/config.php';
require_once '../../config/database.php';

try {
    $database = new Database();
    $db = $database->getConnection();
    
    $data = getRequestBody();
    
    // Validate input
    $required = ['email', 'password'];
    $missing = validateRequired($data, $required);
    
    if (!empty($missing)) {
        sendError('Missing required fields: ' . implode(', ', $missing), 400);
    }
    
    // Get user by email
    $query = "SELECT id, email, password, first_name, last_name, phone, status 
              FROM users WHERE email = :email LIMIT 1";
    $stmt = $db->prepare($query);
    $stmt->bindParam(':email', $data['email']);
    $stmt->execute();
    
    $user = $stmt->fetch();
    
    if (!$user) {
        sendError('Invalid email or password', 401);
    }
    
    // Verify password
    if (!password_verify($data['password'], $user['password'])) {
        sendError('Invalid email or password', 401);
    }
    
    // Check if user is active
    if ($user['status'] !== 'active') {
        sendError('Account is not active. Please contact support.', 403);
    }
    
    // Get all hotels for this user with subscription info
    $hotelsQuery = "SELECT h.id, h.name, h.email, h.subscription, h.status,
                   h.subscription_start_date, h.subscription_end_date, h.subscription_status,
                   uh.role
                   FROM hotels h
                   JOIN user_hotels uh ON h.id = uh.hotel_id
                   WHERE uh.user_id = :user_id
                   ORDER BY h.created_at DESC";
    $hotelsStmt = $db->prepare($hotelsQuery);
    $hotelsStmt->bindParam(':user_id', $user['id']);
    $hotelsStmt->execute();
    $hotels = $hotelsStmt->fetchAll();
    
    if (empty($hotels)) {
        sendError('No hotels found for this account. Please contact support.', 404);
    }
    
    // Check subscription for each hotel and filter active ones
    $today = date('Y-m-d');
    $activeHotels = [];
    $defaultHotel = null;
    
    foreach ($hotels as $hotel) {
        $endDate = $hotel['subscription_end_date'];
        
        // Update expired subscriptions
        if ($endDate && $endDate < $today && $hotel['subscription_status'] === 'active') {
            $updateQuery = "UPDATE hotels SET subscription_status = 'expired' WHERE id = :id";
            $updateStmt = $db->prepare($updateQuery);
            $updateStmt->bindParam(':id', $hotel['id']);
            $updateStmt->execute();
            $hotel['subscription_status'] = 'expired';
        }
        
        // Use first active hotel as default, or first hotel if none are active
        if ($hotel['subscription_status'] === 'active' && (!$defaultHotel || $defaultHotel['subscription_status'] !== 'active')) {
            $defaultHotel = $hotel;
        }
        
        if (!$defaultHotel) {
            $defaultHotel = $hotel;
        }
        
        $activeHotels[] = $hotel;
    }
    
    // If no active subscription, use first hotel but warn user
    if ($defaultHotel['subscription_status'] !== 'active') {
        // Still allow login but will be blocked by middleware
    }
    
    // Remove password from response
    unset($user['password']);
    
    sendSuccess([
        'user' => $user,
        'hotel' => $defaultHotel, // Default/current hotel
        'hotels' => $activeHotels, // All hotels user can manage
        'token' => base64_encode(json_encode([
            'id' => $user['id'], 
            'email' => $user['email'],
            'hotel_id' => $defaultHotel['id']
        ]))
    ], 'Login successful');
    
} catch (Exception $e) {
    error_log("Login error: " . $e->getMessage());
    sendError('Login failed. Please try again.', 500);
}
