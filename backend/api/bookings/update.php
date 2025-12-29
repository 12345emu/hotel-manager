<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$method = $_SERVER['REQUEST_METHOD'];
$hotelId = getHotelId();

if ($method !== 'POST') {
    sendError('Method not allowed', 405);
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Check subscription
    checkSubscription($db, $hotelId);
    
    $data = getRequestBody();
    
    $bookingId = $data['id'] ?? null;
    
    if (!$bookingId) {
        sendError('Booking ID is required', 400);
    }
    
    // Verify booking belongs to hotel and get current status
    $checkQuery = "SELECT id, room_id, status, payment_status FROM bookings WHERE id = :id AND hotel_id = :hotel_id";
    $checkStmt = $db->prepare($checkQuery);
    $checkStmt->bindParam(':id', $bookingId, PDO::PARAM_INT);
    $checkStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $checkStmt->execute();
    
    $booking = $checkStmt->fetch(PDO::FETCH_ASSOC);
    if (!$booking) {
        sendError('Booking not found or access denied', 404);
    }
    
    // Build update query - support updating all booking fields
    $updates = [];
    $params = [':id' => $bookingId, ':hotel_id' => $hotelId];
    
    // Guest information
    if (isset($data['guest_name'])) {
        $updates[] = "guest_name = :guest_name";
        $params[':guest_name'] = $data['guest_name'];
    }
    if (isset($data['guest_email'])) {
        $updates[] = "guest_email = :guest_email";
        $params[':guest_email'] = $data['guest_email'] ?: null;
    }
    if (isset($data['guest_phone'])) {
        $updates[] = "guest_phone = :guest_phone";
        $params[':guest_phone'] = $data['guest_phone'] ?: null;
    }
    
    // Booking details
    if (isset($data['room_id'])) {
        // Verify new room belongs to hotel
        $newRoomId = (int)$data['room_id'];
        $roomQuery = "SELECT id FROM rooms WHERE id = :room_id AND hotel_id = :hotel_id";
        $roomStmt = $db->prepare($roomQuery);
        $roomStmt->bindParam(':room_id', $newRoomId, PDO::PARAM_INT);
        $roomStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $roomStmt->execute();
        if (!$roomStmt->fetch()) {
            sendError('Room not found or does not belong to your hotel', 404);
        }
        $updates[] = "room_id = :room_id";
        $params[':room_id'] = $newRoomId;
    }
    if (isset($data['check_in'])) {
        $updates[] = "check_in = :check_in";
        $params[':check_in'] = $data['check_in'];
    }
    if (isset($data['check_out'])) {
        $updates[] = "check_out = :check_out";
        $params[':check_out'] = $data['check_out'];
    }
    if (isset($data['number_of_guests'])) {
        $updates[] = "number_of_guests = :number_of_guests";
        $params[':number_of_guests'] = (int)$data['number_of_guests'];
    }
    if (isset($data['total_amount'])) {
        $updates[] = "total_amount = :total_amount";
        $params[':total_amount'] = (float)$data['total_amount'];
    }
    if (isset($data['special_requests'])) {
        $updates[] = "special_requests = :special_requests";
        $params[':special_requests'] = $data['special_requests'] ?: null;
    }
    
    // Status updates
    if (isset($data['status'])) {
        $validStatuses = ['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled'];
        if (!in_array($data['status'], $validStatuses)) {
            sendError('Invalid status', 400);
        }
        $updates[] = "status = :status";
        $params[':status'] = $data['status'];
    }
    
    if (isset($data['payment_status'])) {
        $validPaymentStatuses = ['pending', 'paid', 'refunded'];
        if (!in_array($data['payment_status'], $validPaymentStatuses)) {
            sendError('Invalid payment status', 400);
        }
        $updates[] = "payment_status = :payment_status";
        $params[':payment_status'] = $data['payment_status'];
    }
    
    if (empty($updates)) {
        sendError('No valid fields to update', 400);
    }
    
    $updateQuery = "UPDATE bookings SET " . implode(', ', $updates) . " WHERE id = :id AND hotel_id = :hotel_id";
    $updateStmt = $db->prepare($updateQuery);
    
    foreach ($params as $key => $value) {
        $updateStmt->bindValue($key, $value);
    }
    
    if ($updateStmt->execute()) {
        // Get updated booking to check final status and payment_status
        $getQuery = "SELECT b.*, r.room_number 
                     FROM bookings b
                     LEFT JOIN rooms r ON b.room_id = r.id
                     WHERE b.id = :id AND b.hotel_id = :hotel_id";
        $getStmt = $db->prepare($getQuery);
        $getStmt->bindParam(':id', $bookingId, PDO::PARAM_INT);
        $getStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $getStmt->execute();
        $updatedBooking = $getStmt->fetch(PDO::FETCH_ASSOC);
        
        // Update room status based on booking status and payment status
        if ($updatedBooking) {
            $finalStatus = $updatedBooking['status'];
            $finalPaymentStatus = $updatedBooking['payment_status'];
            $roomId = $updatedBooking['room_id'];
            
            // Only set room to occupied if checked in AND payment is paid
            if ($finalStatus === 'checked_in' && $finalPaymentStatus === 'paid') {
                $updateRoom = "UPDATE rooms SET status = 'occupied' WHERE id = :room_id";
                $updateRoomStmt = $db->prepare($updateRoom);
                $updateRoomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
                $updateRoomStmt->execute();
            } elseif ($finalStatus === 'checked_out' || $finalStatus === 'cancelled') {
                // Set room to available when checked out or cancelled
                $updateRoom = "UPDATE rooms SET status = 'available' WHERE id = :room_id";
                $updateRoomStmt = $db->prepare($updateRoom);
                $updateRoomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
                $updateRoomStmt->execute();
            } elseif ($finalStatus === 'checked_in' && $finalPaymentStatus !== 'paid') {
                // If checked in but payment not paid, ensure room is available
                // Room should remain available until payment is confirmed
                $updateRoom = "UPDATE rooms SET status = 'available' WHERE id = :room_id";
                $updateRoomStmt = $db->prepare($updateRoom);
                $updateRoomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
                $updateRoomStmt->execute();
            }
        }
        
        sendSuccess($updatedBooking, 'Booking updated successfully');
    } else {
        sendError('Failed to update booking', 500);
    }
    
} catch (Exception $e) {
    error_log("Update booking error: " . $e->getMessage());
    sendError('Failed to update booking', 500);
}

