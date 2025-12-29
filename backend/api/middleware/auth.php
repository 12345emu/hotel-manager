<?php
/**
 * Authentication Middleware
 * Include this file to protect routes
 */

function verifyToken() {
    $token = null;
    
    // Get token from Authorization header (case-insensitive check)
    $headers = getallheaders();
    if ($headers) {
        // Check various header name formats
        foreach ($headers as $key => $value) {
            if (strtolower($key) === 'authorization') {
                $token = str_replace('Bearer ', '', $value);
                break;
            }
        }
    }
    
    // Also check $_SERVER directly (for some server configurations)
    if (!$token && isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $token = str_replace('Bearer ', '', $_SERVER['HTTP_AUTHORIZATION']);
    }
    
    // Fallback to query string or POST
    if (!$token && isset($_GET['token'])) {
        $token = $_GET['token'];
    } elseif (!$token && isset($_POST['token'])) {
        $token = $_POST['token'];
    }
    
    if (!$token) {
        error_log('No token found. Headers: ' . json_encode($headers ?? []));
        sendError('Authentication required', 401);
    }
    
    try {
        $decoded = json_decode(base64_decode($token), true);
        
        if (!isset($decoded['id']) || !isset($decoded['email'])) {
            sendError('Invalid token', 401);
        }
        
        return $decoded;
    } catch (Exception $e) {
        error_log('Token decode error: ' . $e->getMessage());
        sendError('Invalid token', 401);
    }
}

function getUserId() {
    $tokenData = verifyToken();
    return $tokenData['id'];
}

function getHotelId() {
    $tokenData = verifyToken();
    // Token now contains hotel_id for current hotel context
    if (isset($tokenData['hotel_id'])) {
        return $tokenData['hotel_id'];
    }
    // Fallback: get first hotel for user (for backward compatibility)
    try {
        require_once '../../config/database.php';
        $database = new Database();
        $db = $database->getConnection();
        
        $query = "SELECT h.id FROM hotels h
                  JOIN user_hotels uh ON h.id = uh.hotel_id
                  WHERE uh.user_id = :user_id
                  LIMIT 1";
        $stmt = $db->prepare($query);
        $stmt->bindParam(':user_id', $tokenData['id']);
        $stmt->execute();
        $hotel = $stmt->fetch();
        
        if ($hotel) {
            return $hotel['id'];
        }
        
        sendError('No hotel found for user', 404);
    } catch (Exception $e) {
        sendError('Failed to get hotel', 500);
    }
}
