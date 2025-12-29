<?php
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
            // Get all bookings for hotel
            $query = "SELECT b.*, r.room_number, r.room_type, c.first_name, c.last_name, c.email as client_email
                      FROM bookings b
                      LEFT JOIN rooms r ON b.room_id = r.id
                      LEFT JOIN clients c ON b.client_id = c.id
                      WHERE b.hotel_id = :hotel_id
                      ORDER BY b.created_at DESC";
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId);
            $stmt->execute();
            $bookings = $stmt->fetchAll();
            
            sendSuccess($bookings);
            break;
            
        case 'POST':
            // Create new booking
            $data = getRequestBody();
            $required = ['room_id', 'guest_name', 'check_in', 'check_out', 'total_amount'];
            $missing = validateRequired($data, $required);
            
            if (!empty($missing)) {
                sendError('Missing required fields: ' . implode(', ', $missing), 400);
            }
            
            // Verify room belongs to hotel
            $roomId = (int)$data['room_id']; // Ensure it's an integer
            $roomQuery = "SELECT id, room_number, room_type FROM rooms WHERE id = :room_id AND hotel_id = :hotel_id";
            $roomStmt = $db->prepare($roomQuery);
            $roomStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
            $roomStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $roomStmt->execute();
            
            $room = $roomStmt->fetch();
            if (!$room) {
                error_log("Room not found: room_id=$roomId, hotel_id=$hotelId");
                sendError('Room not found or does not belong to your hotel', 404);
            }
            
            // Handle client creation/linking
            $clientId = null;
            
            // If client_id is explicitly provided, use it
            if (!empty($data['client_id'])) {
                $clientId = (int)$data['client_id'];
                // Verify client exists and belongs to hotel
                $clientCheckQuery = "SELECT id FROM clients WHERE id = :client_id AND hotel_id = :hotel_id";
                $clientCheckStmt = $db->prepare($clientCheckQuery);
                $clientCheckStmt->bindParam(':client_id', $clientId, PDO::PARAM_INT);
                $clientCheckStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $clientCheckStmt->execute();
                if (!$clientCheckStmt->fetch()) {
                    $clientId = null; // Client not found, will create new one
                }
            }
            
            // If no client_id provided or client not found, try to find or create client
            if (!$clientId && (!empty($data['guest_email']) || !empty($data['guest_phone']))) {
                // Try to find existing client by email or phone
                $findClientQuery = "SELECT id FROM clients WHERE hotel_id = :hotel_id AND (";
                $findParams = [':hotel_id' => $hotelId];
                $conditions = [];
                
                if (!empty($data['guest_email'])) {
                    $conditions[] = "email = :email";
                    $findParams[':email'] = $data['guest_email'];
                }
                if (!empty($data['guest_phone'])) {
                    if (!empty($data['guest_email'])) {
                        $conditions[] = "OR phone = :phone";
                    } else {
                        $conditions[] = "phone = :phone";
                    }
                    $findParams[':phone'] = $data['guest_phone'];
                }
                
                $findClientQuery .= implode(' ', $conditions) . ") LIMIT 1";
                $findClientStmt = $db->prepare($findClientQuery);
                foreach ($findParams as $key => $value) {
                    $findClientStmt->bindValue($key, $value);
                }
                $findClientStmt->execute();
                $existingClient = $findClientStmt->fetch(PDO::FETCH_ASSOC);
                
                if ($existingClient) {
                    $clientId = (int)$existingClient['id'];
                } else {
                    // Create new client from guest information
                    // Parse guest_name to extract first_name and last_name
                    $guestName = trim($data['guest_name'] ?? '');
                    $nameParts = explode(' ', $guestName, 2);
                    $firstName = $nameParts[0] ?? 'Guest';
                    $lastName = isset($nameParts[1]) ? $nameParts[1] : '';
                    
                    // If last name is empty, use "Guest" as last name
                    if (empty($lastName)) {
                        $lastName = 'Guest';
                    }
                    
                    $createClientQuery = "INSERT INTO clients (hotel_id, first_name, last_name, email, phone) 
                                         VALUES (:hotel_id, :first_name, :last_name, :email, :phone)";
                    $createClientStmt = $db->prepare($createClientQuery);
                    $createClientStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $createClientStmt->bindParam(':first_name', $firstName);
                    $createClientStmt->bindParam(':last_name', $lastName);
                    $createClientStmt->bindValue(':email', $data['guest_email'] ?? null);
                    $createClientStmt->bindValue(':phone', $data['guest_phone'] ?? null);
                    
                    if ($createClientStmt->execute()) {
                        $clientId = (int)$db->lastInsertId();
                    }
                }
            }
            
            $query = "INSERT INTO bookings (hotel_id, client_id, room_id, guest_name, guest_email, guest_phone, 
                      check_in, check_out, number_of_guests, status, total_amount, payment_status, special_requests) 
                      VALUES (:hotel_id, :client_id, :room_id, :guest_name, :guest_email, :guest_phone, 
                      :check_in, :check_out, :number_of_guests, :status, :total_amount, :payment_status, :special_requests)";
            
            $stmt = $db->prepare($query);
            $stmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $stmt->bindValue(':client_id', $clientId, PDO::PARAM_INT);
            $stmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
            $stmt->bindParam(':guest_name', $data['guest_name']);
            $stmt->bindValue(':guest_email', $data['guest_email'] ?? null);
            $stmt->bindValue(':guest_phone', $data['guest_phone'] ?? null);
            $stmt->bindParam(':check_in', $data['check_in']);
            $stmt->bindParam(':check_out', $data['check_out']);
            $stmt->bindValue(':number_of_guests', $data['number_of_guests'] ?? 1, PDO::PARAM_INT);
            $stmt->bindValue(':status', $data['status'] ?? 'pending');
            $stmt->bindParam(':total_amount', $data['total_amount']);
            $stmt->bindValue(':payment_status', $data['payment_status'] ?? 'pending');
            $stmt->bindValue(':special_requests', $data['special_requests'] ?? null);
            
            if ($stmt->execute()) {
                $bookingId = $db->lastInsertId();
                
                // Update room status only if booking is checked_in AND payment is paid
                $bookingStatus = $data['status'] ?? 'pending';
                $paymentStatus = $data['payment_status'] ?? 'pending';
                
                if ($bookingStatus === 'checked_in' && $paymentStatus === 'paid') {
                    $updateRoom = "UPDATE rooms SET status = 'occupied' WHERE id = :room_id";
                    $updateStmt = $db->prepare($updateRoom);
                    $updateStmt->bindParam(':room_id', $roomId, PDO::PARAM_INT);
                    $updateStmt->execute();
                }
                
                // Update client statistics if client_id exists
                if ($clientId) {
                    $totalAmount = (float)$data['total_amount'];
                    
                    // Update client stats
                    $updateClientQuery = "UPDATE clients SET 
                                        total_bookings = total_bookings + 1,
                                        total_spent = total_spent + :amount,
                                        last_visit = :check_in
                                        WHERE id = :client_id AND hotel_id = :hotel_id";
                    $updateClientStmt = $db->prepare($updateClientQuery);
                    $updateClientStmt->bindParam(':amount', $totalAmount);
                    $updateClientStmt->bindParam(':check_in', $data['check_in']);
                    $updateClientStmt->bindParam(':client_id', $clientId, PDO::PARAM_INT);
                    $updateClientStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $updateClientStmt->execute();
                    
                    // Award loyalty points (1 point per dollar spent)
                    $loyaltyPoints = floor($totalAmount);
                    $updateLoyaltyQuery = "UPDATE clients SET 
                                         loyalty_points = loyalty_points + :points
                                         WHERE id = :client_id AND hotel_id = :hotel_id";
                    $updateLoyaltyStmt = $db->prepare($updateLoyaltyQuery);
                    $updateLoyaltyStmt->bindParam(':points', $loyaltyPoints, PDO::PARAM_INT);
                    $updateLoyaltyStmt->bindParam(':client_id', $clientId, PDO::PARAM_INT);
                    $updateLoyaltyStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $updateLoyaltyStmt->execute();
                }
                
                $getQuery = "SELECT b.*, r.room_number, r.room_type FROM bookings b 
                            LEFT JOIN rooms r ON b.room_id = r.id WHERE b.id = :id";
                $getStmt = $db->prepare($getQuery);
                $getStmt->bindParam(':id', $bookingId, PDO::PARAM_INT);
                $getStmt->execute();
                $booking = $getStmt->fetch();
                
                sendSuccess($booking, 'Booking created successfully');
            } else {
                sendError('Failed to create booking', 500);
            }
            break;
            
        default:
            sendError('Method not allowed', 405);
    }
    
} catch (Exception $e) {
    error_log("Bookings API error: " . $e->getMessage());
    sendError('An error occurred', 500);
}

