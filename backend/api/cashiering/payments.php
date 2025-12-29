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
            // Get all payments for hotel
            $bookingId = $_GET['booking_id'] ?? null;
            $status = $_GET['status'] ?? null;
            $dateFrom = $_GET['date_from'] ?? null;
            $dateTo = $_GET['date_to'] ?? null;
            
            $query = "SELECT 
                        p.*,
                        b.guest_name,
                        b.room_id,
                        r.room_number,
                        b.check_in,
                        b.check_out,
                        b.total_amount as booking_total
                      FROM payments p
                      LEFT JOIN bookings b ON p.booking_id = b.id
                      LEFT JOIN rooms r ON b.room_id = r.id
                      WHERE p.hotel_id = :hotel_id";
            
            $params = [':hotel_id' => $hotelId];
            
            if ($bookingId) {
                $query .= " AND p.booking_id = :booking_id";
                $params[':booking_id'] = (int)$bookingId;
            }
            
            if ($status) {
                $query .= " AND p.status = :status";
                $params[':status'] = $status;
            }
            
            if ($dateFrom) {
                $query .= " AND DATE(p.created_at) >= :date_from";
                $params[':date_from'] = $dateFrom;
            }
            
            if ($dateTo) {
                $query .= " AND DATE(p.created_at) <= :date_to";
                $params[':date_to'] = $dateTo;
            }
            
            $query .= " ORDER BY p.created_at DESC";
            
            $stmt = $db->prepare($query);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $payments = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            sendSuccess($payments);
            break;
            
        case 'POST':
            // Create new payment
            $data = getRequestBody();
            $required = ['booking_id', 'amount', 'payment_method'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            // Verify booking belongs to hotel
            $bookingId = (int)$data['booking_id'];
            $bookingQuery = "SELECT id, total_amount, payment_status FROM bookings WHERE id = :booking_id AND hotel_id = :hotel_id";
            $bookingStmt = $db->prepare($bookingQuery);
            $bookingStmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
            $bookingStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $bookingStmt->execute();
            
            $booking = $bookingStmt->fetch(PDO::FETCH_ASSOC);
            if (!$booking) {
                sendError('Booking not found or does not belong to your hotel', 404);
            }
            
            // Generate receipt number
            $receiptNumber = 'RCP-' . date('Ymd') . '-' . str_pad($db->query("SELECT COUNT(*) FROM payments WHERE DATE(created_at) = CURDATE()")->fetchColumn() + 1, 4, '0', STR_PAD_LEFT);
            
            $query = "INSERT INTO payments 
                      (hotel_id, booking_id, amount, payment_method, payment_type, status, receipt_number, notes, processed_by, processed_at) 
                      VALUES 
                      (:hotel_id, :booking_id, :amount, :payment_method, :payment_type, :status, :receipt_number, :notes, :processed_by, NOW())";
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $stmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
            $stmt->bindParam(':amount', $data['amount']);
            $stmt->bindParam(':payment_method', $data['payment_method']);
            $stmt->bindValue(':payment_type', $data['payment_type'] ?? 'full_payment');
            $stmt->bindValue(':status', $data['status'] ?? 'completed');
            $stmt->bindParam(':receipt_number', $receiptNumber);
            $stmt->bindValue(':notes', $data['notes'] ?? null);
            $stmt->bindValue(':processed_by', $data['processed_by'] ?? null);
            
            if ($stmt->execute()) {
                $paymentId = $db->lastInsertId();
                
                // Create transaction record
                $transactionQuery = "INSERT INTO transactions 
                                    (hotel_id, payment_id, booking_id, transaction_type, amount, description, created_by) 
                                    VALUES 
                                    (:hotel_id, :payment_id, :booking_id, 'payment', :amount, :description, :created_by)";
                $transactionStmt = $db->prepare($transactionQuery);
                $transactionStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $transactionStmt->bindParam(':payment_id', $paymentId, PDO::PARAM_INT);
                $transactionStmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
                $transactionStmt->bindParam(':amount', $data['amount']);
                $description = "Payment for booking #{$bookingId} - {$data['payment_method']}";
                $transactionStmt->bindParam(':description', $description);
                $transactionStmt->bindValue(':created_by', $data['processed_by'] ?? null);
                $transactionStmt->execute();
                
                // Update booking payment status if full payment
                if (($data['payment_type'] ?? 'full_payment') === 'full_payment' && ($data['status'] ?? 'completed') === 'completed') {
                    $updateBooking = "UPDATE bookings SET payment_status = 'paid' WHERE id = :booking_id";
                    $updateStmt = $db->prepare($updateBooking);
                    $updateStmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
                    $updateStmt->execute();
                    
                    // Update client statistics if booking has a client
                    $clientQuery = "SELECT client_id, total_amount FROM bookings WHERE id = :booking_id";
                    $clientStmt = $db->prepare($clientQuery);
                    $clientStmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
                    $clientStmt->execute();
                    $bookingData = $clientStmt->fetch(PDO::FETCH_ASSOC);
                    
                    if ($bookingData && $bookingData['client_id']) {
                        $clientId = (int)$bookingData['client_id'];
                        $amount = (float)$data['amount'];
                        
                        // Award loyalty points for payment (1 point per dollar)
                        $loyaltyPoints = floor($amount);
                        $updateLoyaltyQuery = "UPDATE clients SET 
                                             loyalty_points = loyalty_points + :points
                                             WHERE id = :client_id AND hotel_id = :hotel_id";
                        $updateLoyaltyStmt = $db->prepare($updateLoyaltyQuery);
                        $updateLoyaltyStmt->bindParam(':points', $loyaltyPoints, PDO::PARAM_INT);
                        $updateLoyaltyStmt->bindParam(':client_id', $clientId, PDO::PARAM_INT);
                        $updateLoyaltyStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                        $updateLoyaltyStmt->execute();
                    }
                }
                
                // Get created payment with booking details
                $getQuery = "SELECT 
                                p.*,
                                b.guest_name,
                                r.room_number,
                                b.total_amount as booking_total
                             FROM payments p
                             LEFT JOIN bookings b ON p.booking_id = b.id
                             LEFT JOIN rooms r ON b.room_id = r.id
                             WHERE p.id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $paymentId, PDO::PARAM_INT);
                $getStmt->execute();
                $payment = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendSuccess($payment, 'Payment processed successfully');
            } else {
                sendError('Failed to process payment', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (PDOException $e) {
    error_log("Payments API error: " . $e->getMessage());
    sendError('Database error', 500);
} catch (Exception $e) {
    error_log("Payments API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

