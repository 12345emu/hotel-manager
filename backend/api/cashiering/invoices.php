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
            // Get all invoices for hotel
            $bookingId = $_GET['booking_id'] ?? null;
            $status = $_GET['status'] ?? null;
            
            $query = "SELECT 
                        i.*,
                        b.guest_name,
                        b.guest_email,
                        r.room_number,
                        b.check_in,
                        b.check_out
                      FROM invoices i
                      LEFT JOIN bookings b ON i.booking_id = b.id
                      LEFT JOIN rooms r ON b.room_id = r.id
                      WHERE i.hotel_id = :hotel_id";
            
            $params = [':hotel_id' => $hotelId];
            
            if ($bookingId) {
                $query .= " AND i.booking_id = :booking_id";
                $params[':booking_id'] = (int)$bookingId;
            }
            
            if ($status) {
                $query .= " AND i.status = :status";
                $params[':status'] = $status;
            }
            
            $query .= " ORDER BY i.created_at DESC";
            
            $stmt = $db->prepare($query);
            foreach ($params as $key => $value) {
                $stmt->bindValue($key, $value);
            }
            $stmt->execute();
            $invoices = $stmt->fetchAll(PDO::FETCH_ASSOC);
            
            sendSuccess($invoices);
            break;
            
        case 'POST':
            // Create new invoice
            $data = getRequestBody();
            $required = ['booking_id'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            // Verify booking belongs to hotel
            $bookingId = (int)$data['booking_id'];
            $bookingQuery = "SELECT id, total_amount FROM bookings WHERE id = :booking_id AND hotel_id = :hotel_id";
            $bookingStmt = $db->prepare($bookingQuery);
            $bookingStmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
            $bookingStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $bookingStmt->execute();
            
            $booking = $bookingStmt->fetch(PDO::FETCH_ASSOC);
            if (!$booking) {
                sendError('Booking not found or does not belong to your hotel', 404);
            }
            
            // Generate invoice number
            $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad($db->query("SELECT COUNT(*) FROM invoices WHERE YEAR(created_at) = YEAR(NOW())")->fetchColumn() + 1, 5, '0', STR_PAD_LEFT);
            
            $subtotal = $data['subtotal'] ?? $booking['total_amount'];
            $taxAmount = $data['tax_amount'] ?? 0;
            $discountAmount = $data['discount_amount'] ?? 0;
            $totalAmount = $subtotal + $taxAmount - $discountAmount;
            
            $query = "INSERT INTO invoices 
                      (hotel_id, booking_id, invoice_number, subtotal, tax_amount, discount_amount, total_amount, status, due_date, issued_at, notes) 
                      VALUES 
                      (:hotel_id, :booking_id, :invoice_number, :subtotal, :tax_amount, :discount_amount, :total_amount, :status, :due_date, NOW(), :notes)";
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $stmt->bindParam(':booking_id', $bookingId, PDO::PARAM_INT);
            $stmt->bindParam(':invoice_number', $invoiceNumber);
            $stmt->bindParam(':subtotal', $subtotal);
            $stmt->bindParam(':tax_amount', $taxAmount);
            $stmt->bindParam(':discount_amount', $discountAmount);
            $stmt->bindParam(':total_amount', $totalAmount);
            $stmt->bindValue(':status', $data['status'] ?? 'draft');
            $stmt->bindValue(':due_date', $data['due_date'] ?? null);
            $stmt->bindValue(':notes', $data['notes'] ?? null);
            
            if ($stmt->execute()) {
                $invoiceId = $db->lastInsertId();
                
                $getQuery = "SELECT 
                                i.*,
                                b.guest_name,
                                b.guest_email,
                                r.room_number
                             FROM invoices i
                             LEFT JOIN bookings b ON i.booking_id = b.id
                             LEFT JOIN rooms r ON b.room_id = r.id
                             WHERE i.id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $invoiceId, PDO::PARAM_INT);
                $getStmt->execute();
                $invoice = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendSuccess($invoice, 'Invoice created successfully');
            } else {
                sendError('Failed to create invoice', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log("Invoices API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

