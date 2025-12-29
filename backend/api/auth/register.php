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

// Error handling
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

try {
    require_once '../../config/config.php';
    require_once '../../config/database.php';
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

    $data = getRequestBody();

    // Validate input
    $required = ['name', 'email', 'password', 'subscription'];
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

    // Validate subscription
    $validSubscriptions = ['basic', 'premium', 'enterprise'];
    if (!in_array($data['subscription'], $validSubscriptions)) {
        sendError('Invalid subscription plan', 400);
    }

    // Check if user email already exists
    $checkQuery = "SELECT id FROM users WHERE email = :email LIMIT 1";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':email', $data['email']);
    $checkStmt->execute();

    if ($checkStmt->fetch()) {
        sendError('Email already registered', 409);
    }

    // Start transaction
    $db->beginTransaction();

    try {
        // Hash password
        $hashedPassword = password_hash($data['password'], PASSWORD_DEFAULT);

        // Step 1: Create user/admin
        $userQuery = "INSERT INTO users (email, password, first_name, last_name, phone, status) 
                      VALUES (:email, :password, :first_name, :last_name, :phone, 'active')";
        
        $firstName = $data['first_name'] ?? null;
        $lastName = $data['last_name'] ?? null;
        $phone = $data['phone'] ?? null;
        
        $userStmt = $db->prepare($userQuery);
        $userStmt->bindParam(':email', $data['email']);
        $userStmt->bindParam(':password', $hashedPassword);
        $userStmt->bindParam(':first_name', $firstName);
        $userStmt->bindParam(':last_name', $lastName);
        $userStmt->bindParam(':phone', $phone);
        $userStmt->execute();
        
        $userId = $db->lastInsertId();

        // Step 2: Calculate subscription dates (1 month free trial)
        $subscriptionStartDate = date('Y-m-d');
        $subscriptionEndDate = date('Y-m-d', strtotime('+1 month'));
        
        // Step 3: Create hotel with subscription
        $hotelQuery = "INSERT INTO hotels (owner_id, name, email, address, phone, website, subscription, 
                      subscription_start_date, subscription_end_date, subscription_status) 
                      VALUES (:owner_id, :name, :email, :address, :phone, :website, :subscription, 
                      :subscription_start_date, :subscription_end_date, 'active')";
        
        $address = $data['address'] ?? null;
        $phone = $data['phone'] ?? null;
        $website = $data['website'] ?? null;
        $hotelEmail = $data['hotel_email'] ?? $data['email']; // Hotel contact email (can be different)
        
        $hotelStmt = $db->prepare($hotelQuery);
        $hotelStmt->bindParam(':owner_id', $userId);
        $hotelStmt->bindParam(':name', $data['name']);
        $hotelStmt->bindParam(':email', $hotelEmail);
        $hotelStmt->bindParam(':address', $address);
        $hotelStmt->bindParam(':phone', $phone);
        $hotelStmt->bindParam(':website', $website);
        $hotelStmt->bindParam(':subscription', $data['subscription']);
        $hotelStmt->bindParam(':subscription_start_date', $subscriptionStartDate);
        $hotelStmt->bindParam(':subscription_end_date', $subscriptionEndDate);
        $hotelStmt->execute();
        
        $hotelId = $db->lastInsertId();

        // Step 4: Link user to hotel in junction table
        $linkQuery = "INSERT INTO user_hotels (user_id, hotel_id, role) VALUES (:user_id, :hotel_id, 'owner')";
        $linkStmt = $db->prepare($linkQuery);
        $linkStmt->bindParam(':user_id', $userId);
        $linkStmt->bindParam(':hotel_id', $hotelId);
        $linkStmt->execute();

        // Commit transaction
        $db->commit();

        // Get created user and hotel
        $getUserQuery = "SELECT id, email, first_name, last_name, phone, status FROM users WHERE id = :id";
        $getUserStmt = $db->prepare($getUserQuery);
        $getUserStmt->bindParam(':id', $userId);
        $getUserStmt->execute();
        $user = $getUserStmt->fetch(PDO::FETCH_ASSOC);

        $getHotelQuery = "SELECT id, name, email, subscription, status, 
                         subscription_start_date, subscription_end_date, subscription_status 
                         FROM hotels WHERE id = :id";
        $getHotelStmt = $db->prepare($getHotelQuery);
        $getHotelStmt->bindParam(':id', $hotelId);
        $getHotelStmt->execute();
        $hotel = $getHotelStmt->fetch(PDO::FETCH_ASSOC);

        // Get all hotels for this user
        $getHotelsQuery = "SELECT h.id, h.name, h.email, h.subscription, h.status,
                          h.subscription_start_date, h.subscription_end_date, h.subscription_status
                          FROM hotels h
                          JOIN user_hotels uh ON h.id = uh.hotel_id
                          WHERE uh.user_id = :user_id";
        $getHotelsStmt = $db->prepare($getHotelsQuery);
        $getHotelsStmt->bindParam(':user_id', $userId);
        $getHotelsStmt->execute();
        $hotels = $getHotelsStmt->fetchAll(PDO::FETCH_ASSOC);

        sendSuccess([
            'user' => $user,
            'hotel' => $hotel,
            'hotels' => $hotels, // All hotels this user can manage
            'token' => base64_encode(json_encode(['id' => $user['id'], 'email' => $user['email'], 'hotel_id' => $hotelId]))
        ], 'Registration successful');

    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }

} catch (PDOException $e) {
    error_log("Registration error: " . $e->getMessage());
    $errorMessage = $e->getMessage();
    
    // Check if it's a table doesn't exist error
    if (strpos($errorMessage, "doesn't exist") !== false || strpos($errorMessage, "Unknown table") !== false) {
        sendError('Database tables not found. Please run the database setup script first: http://localhost/hotel-manager/backend/setup.php', 500);
    } else {
        sendError('Registration failed. Database error: ' . $errorMessage, 500);
    }
} catch (Exception $e) {
    error_log("Registration error: " . $e->getMessage());
    $errorMessage = $e->getMessage();
    
    // Check if it's a table doesn't exist error
    if (strpos($errorMessage, "doesn't exist") !== false || strpos($errorMessage, "Unknown table") !== false) {
        sendError('Database tables not found. Please run the database setup script first: http://localhost/hotel-manager/backend/setup.php', 500);
    } else {
        sendError('Registration failed. Server error: ' . $errorMessage, 500);
    }
}
