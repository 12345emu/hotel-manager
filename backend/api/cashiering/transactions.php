<?php
// Set CORS headers first - BEFORE any output
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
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

if ($method !== 'GET') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Check subscription
    checkSubscription($db, $hotelId);
    
    $dateFrom = $_GET['date_from'] ?? date('Y-m-d');
    $dateTo = $_GET['date_to'] ?? date('Y-m-d');
    $transactionType = $_GET['transaction_type'] ?? null;
    
    $query = "SELECT 
                t.*,
                p.receipt_number,
                b.guest_name,
                r.room_number
              FROM transactions t
              LEFT JOIN payments p ON t.payment_id = p.id
              LEFT JOIN bookings b ON t.booking_id = b.id
              LEFT JOIN rooms r ON b.room_id = r.id
              WHERE t.hotel_id = :hotel_id
              AND DATE(t.created_at) BETWEEN :date_from AND :date_to";
    
    $params = [
        ':hotel_id' => $hotelId,
        ':date_from' => $dateFrom,
        ':date_to' => $dateTo
    ];
    
    if ($transactionType) {
        $query .= " AND t.transaction_type = :transaction_type";
        $params[':transaction_type'] = $transactionType;
    }
    
    $query .= " ORDER BY t.created_at DESC";
    
    $stmt = $db->prepare($query);
    foreach ($params as $key => $value) {
        $stmt->bindValue($key, $value);
    }
    $stmt->execute();
    $transactions = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // Calculate summary
    $summaryQuery = "SELECT 
                        SUM(CASE WHEN transaction_type IN ('payment', 'deposit', 'charge') THEN amount ELSE 0 END) as total_income,
                        SUM(CASE WHEN transaction_type IN ('refund', 'adjustment') THEN amount ELSE 0 END) as total_refunds,
                        COUNT(*) as total_transactions
                     FROM transactions
                     WHERE hotel_id = :hotel_id
                     AND DATE(created_at) BETWEEN :date_from AND :date_to";
    
    $summaryStmt = $db->prepare($summaryQuery);
    $summaryStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $summaryStmt->bindParam(':date_from', $dateFrom);
    $summaryStmt->bindParam(':date_to', $dateTo);
    $summaryStmt->execute();
    $summary = $summaryStmt->fetch(PDO::FETCH_ASSOC);
    
    sendSuccess([
        'transactions' => $transactions,
        'summary' => $summary
    ]);
    
} catch (Exception $e) {
    error_log("Transactions API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

