<?php
require_once '../../config/config.php';
require_once '../../config/database.php';
require_once '../middleware/auth.php';
require_once '../middleware/subscription.php';

$hotelId = getHotelId();

// Ensure hotel_id is an integer
$hotelId = (int)$hotelId;

if (!$hotelId || $hotelId <= 0) {
    error_log("Dashboard stats - Invalid hotel_id: " . $hotelId);
    sendError('Invalid hotel ID', 400);
}

// Get period parameter (today, week, month, year, or custom) - default to week
$period = isset($_GET['period']) ? $_GET['period'] : 'week';
if (!in_array($period, ['today', 'week', 'month', 'year', 'custom'])) {
    $period = 'week';
}

// Get custom date range if period is 'custom'
$customStartDate = null;
$customEndDate = null;
if ($period === 'custom') {
    $customStartDate = isset($_GET['start_date']) ? $_GET['start_date'] : null;
    $customEndDate = isset($_GET['end_date']) ? $_GET['end_date'] : null;
    
    if (!$customStartDate || !$customEndDate) {
        sendError('Start date and end date are required for custom range', 400);
    }
    
    // Validate date format
    $startDateObj = DateTime::createFromFormat('Y-m-d', $customStartDate);
    $endDateObj = DateTime::createFromFormat('Y-m-d', $customEndDate);
    
    if (!$startDateObj || !$endDateObj) {
        sendError('Invalid date format. Use YYYY-MM-DD', 400);
    }
    
    if ($endDateObj < $startDateObj) {
        sendError('End date must be after start date', 400);
    }
}

try {
    $database = new Database();
    $db = $database->getConnection();
    
    // Verify hotel exists
    $hotelCheckQuery = "SELECT id FROM hotels WHERE id = :hotel_id LIMIT 1";
    $hotelCheckStmt = $db->prepare($hotelCheckQuery);
    $hotelCheckStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $hotelCheckStmt->execute();
    $hotelExists = $hotelCheckStmt->fetch();
    
    if (!$hotelExists) {
        error_log("Dashboard stats - Hotel not found: " . $hotelId);
        sendError('Hotel not found', 404);
    }
    
    // Check subscription
    checkSubscription($db, $hotelId);
    
    // Get total rooms
    $roomsQuery = "SELECT COUNT(*) as total, 
                   COALESCE(SUM(CASE WHEN status = 'occupied' THEN 1 ELSE 0 END), 0) as occupied,
                   COALESCE(SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END), 0) as available
                   FROM rooms WHERE hotel_id = :hotel_id";
    $roomsStmt = $db->prepare($roomsQuery);
    $roomsStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $roomsStmt->execute();
    $rooms = $roomsStmt->fetch(PDO::FETCH_ASSOC);
    
    // Debug logging
    error_log("Dashboard stats - Hotel ID: " . $hotelId);
    error_log("Dashboard stats - Rooms query result: " . json_encode($rooms));
    
    // Ensure we have valid result
    if (!$rooms || !isset($rooms['total'])) {
        $rooms = ['total' => 0, 'occupied' => 0, 'available' => 0];
    }
    
    // Ensure numeric values (handle NULL from SUM)
    $rooms['total'] = (int)($rooms['total'] ?? 0);
    $rooms['occupied'] = (int)($rooms['occupied'] ?? 0);
    $rooms['available'] = (int)($rooms['available'] ?? 0);
    
    // Calculate date ranges based on selected period
    $today = new DateTime();
    $startDate = null;
    $endDate = null;
    $previousStartDate = null;
    $previousEndDate = null;
    
    if ($period === 'today') {
        // Today only
        $startDate = clone $today;
        $startDate->setTime(0, 0, 0);
        
        $endDate = clone $today;
        $endDate->setTime(23, 59, 59);
        
        // Previous day (yesterday)
        $previousStartDate = clone $startDate;
        $previousStartDate->modify('-1 day');
        
        $previousEndDate = clone $previousStartDate;
        $previousEndDate->setTime(23, 59, 59);
    } elseif ($period === 'custom') {
        // Use provided custom date range
        $startDate = DateTime::createFromFormat('Y-m-d', $customStartDate);
        $startDate->setTime(0, 0, 0);
        
        $endDate = DateTime::createFromFormat('Y-m-d', $customEndDate);
        $endDate->setTime(23, 59, 59);
        
        // Calculate previous period (same duration before start date)
        $duration = $startDate->diff($endDate)->days;
        $previousEndDate = clone $startDate;
        $previousEndDate->modify('-1 day');
        $previousEndDate->setTime(23, 59, 59);
        
        $previousStartDate = clone $previousEndDate;
        $previousStartDate->modify("-{$duration} days");
        $previousStartDate->setTime(0, 0, 0);
    } elseif ($period === 'week') {
        // Current week (Monday to Sunday)
        $dayOfWeek = (int)$today->format('N'); // 1 (Monday) to 7 (Sunday)
        $daysToMonday = $dayOfWeek - 1;
        $startDate = clone $today;
        $startDate->modify("-{$daysToMonday} days");
        $startDate->setTime(0, 0, 0);
        
        $endDate = clone $startDate;
        $endDate->modify('+6 days');
        $endDate->setTime(23, 59, 59);
        
        // Previous week
        $previousStartDate = clone $startDate;
        $previousStartDate->modify('-7 days');
        
        $previousEndDate = clone $previousStartDate;
        $previousEndDate->modify('+6 days');
        $previousEndDate->setTime(23, 59, 59);
    } elseif ($period === 'month') {
        // Current month
        $startDate = new DateTime($today->format('Y-m-01'));
        $startDate->setTime(0, 0, 0);
        
        $endDate = clone $startDate;
        $endDate->modify('+1 month -1 day');
        $endDate->setTime(23, 59, 59);
        
        // Previous month
        $previousStartDate = clone $startDate;
        $previousStartDate->modify('-1 month');
        
        $previousEndDate = clone $previousStartDate;
        $previousEndDate->modify('+1 month -1 day');
        $previousEndDate->setTime(23, 59, 59);
    } else { // year
        // Current year
        $startDate = new DateTime($today->format('Y-01-01'));
        $startDate->setTime(0, 0, 0);
        
        $endDate = new DateTime($today->format('Y-12-31'));
        $endDate->setTime(23, 59, 59);
        
        // Previous year
        $previousStartDate = clone $startDate;
        $previousStartDate->modify('-1 year');
        
        $previousEndDate = new DateTime($previousStartDate->format('Y-12-31'));
        $previousEndDate->setTime(23, 59, 59);
    }
    
    $startDateStr = $startDate->format('Y-m-d H:i:s');
    $endDateStr = $endDate->format('Y-m-d H:i:s');
    $previousStartDateStr = $previousStartDate->format('Y-m-d H:i:s');
    $previousEndDateStr = $previousEndDate->format('Y-m-d H:i:s');
    
    // Debug logging
    error_log("Dashboard stats - Period: {$period}, Start: {$startDateStr}, End: {$endDateStr}");
    
    // Get total bookings for selected period
    $bookingsQuery = "SELECT COUNT(*) as total 
                     FROM bookings 
                     WHERE hotel_id = :hotel_id 
                     AND created_at >= :start_date 
                     AND created_at <= :end_date";
    $bookingsStmt = $db->prepare($bookingsQuery);
    $bookingsStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $bookingsStmt->bindValue(':start_date', $startDateStr, PDO::PARAM_STR);
    $bookingsStmt->bindValue(':end_date', $endDateStr, PDO::PARAM_STR);
    $bookingsStmt->execute();
    $bookings = $bookingsStmt->fetch(PDO::FETCH_ASSOC);
    
    // Ensure we have a valid result
    if (!$bookings || !isset($bookings['total'])) {
        $bookings = ['total' => 0];
    }
    
    // Get bookings for previous period
    $bookingsPreviousQuery = "SELECT COUNT(*) as total 
                               FROM bookings 
                               WHERE hotel_id = :hotel_id 
                             AND created_at >= :prev_start_date 
                             AND created_at <= :prev_end_date";
    $bookingsPreviousStmt = $db->prepare($bookingsPreviousQuery);
    $bookingsPreviousStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $bookingsPreviousStmt->bindValue(':prev_start_date', $previousStartDateStr, PDO::PARAM_STR);
    $bookingsPreviousStmt->bindValue(':prev_end_date', $previousEndDateStr, PDO::PARAM_STR);
    $bookingsPreviousStmt->execute();
    $bookingsPrevious = $bookingsPreviousStmt->fetch(PDO::FETCH_ASSOC);
    
    // Ensure we have valid results
    if (!$bookingsPrevious || !isset($bookingsPrevious['total'])) {
        $bookingsPrevious = ['total' => 0];
    }
    
    // Calculate bookings change percentage (comparing current period to previous period)
    $bookingsChange = 0;
    if ($bookingsPrevious['total'] > 0) {
        $bookingsChange = round((($bookings['total'] - $bookingsPrevious['total']) / $bookingsPrevious['total']) * 100, 1);
    } elseif ($bookings['total'] > 0) {
        $bookingsChange = 100; // 100% increase if no bookings in previous period
    }
    
    // Get revenue for selected period - try payments table first, fallback to bookings
    $revenueCurrentPeriod = 0;
    $revenuePreviousPeriod = 0;
    
    // Check if payments table exists
    $tableCheckQuery = "SELECT COUNT(*) as count FROM information_schema.tables 
                        WHERE table_schema = DATABASE() AND table_name = 'payments'";
    $tableCheckStmt = $db->prepare($tableCheckQuery);
    $tableCheckStmt->execute();
    $tableExists = $tableCheckStmt->fetch(PDO::FETCH_ASSOC);
    $hasPaymentsTable = ($tableExists && $tableExists['count'] > 0);
    
    if ($hasPaymentsTable) {
        // Try to get revenue from payments table
        try {
            $revenueQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                            FROM payments 
                            WHERE hotel_id = :hotel_id 
                            AND status = 'completed'
                            AND processed_at >= :start_date 
                            AND processed_at <= :end_date";
            $revenueStmt = $db->prepare($revenueQuery);
            $revenueStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $revenueStmt->bindValue(':start_date', $startDateStr, PDO::PARAM_STR);
            $revenueStmt->bindValue(':end_date', $endDateStr, PDO::PARAM_STR);
            $revenueStmt->execute();
            $revenue = $revenueStmt->fetch(PDO::FETCH_ASSOC);
            $revenueCurrentPeriod = (float)($revenue['revenue'] ?? 0);
            
            // Get revenue for previous period from payments
            $revenuePreviousQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                     FROM payments 
                                     WHERE hotel_id = :hotel_id 
                                     AND status = 'completed'
                                    AND processed_at >= :prev_start_date 
                                    AND processed_at <= :prev_end_date";
            $revenuePreviousStmt = $db->prepare($revenuePreviousQuery);
            $revenuePreviousStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $revenuePreviousStmt->bindValue(':prev_start_date', $previousStartDateStr, PDO::PARAM_STR);
            $revenuePreviousStmt->bindValue(':prev_end_date', $previousEndDateStr, PDO::PARAM_STR);
            $revenuePreviousStmt->execute();
            $revenuePrevious = $revenuePreviousStmt->fetch(PDO::FETCH_ASSOC);
            $revenuePreviousPeriod = (float)($revenuePrevious['revenue'] ?? 0);
        } catch (Exception $e) {
            // If payments table query fails, fall back to bookings
            error_log("Payments table query failed, using bookings: " . $e->getMessage());
            $hasPaymentsTable = false;
        }
    }
    
    // If no payments table, use bookings table
    // Note: We don't check if revenueCurrentPeriod == 0 because 0 might be a valid value
    if (!$hasPaymentsTable) {
        $revenueQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                        FROM bookings 
                        WHERE hotel_id = :hotel_id 
                        AND payment_status = 'paid'
                        AND created_at >= :start_date 
                        AND created_at <= :end_date";
        $revenueStmt = $db->prepare($revenueQuery);
        $revenueStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $revenueStmt->bindValue(':start_date', $startDateStr, PDO::PARAM_STR);
        $revenueStmt->bindValue(':end_date', $endDateStr, PDO::PARAM_STR);
        $revenueStmt->execute();
        $revenue = $revenueStmt->fetch(PDO::FETCH_ASSOC);
        $revenueCurrentPeriod = (float)($revenue['revenue'] ?? 0);
        
        // Get revenue for previous period from bookings
        $revenuePreviousQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                                 FROM bookings 
                                 WHERE hotel_id = :hotel_id 
                                 AND payment_status = 'paid'
                                AND created_at >= :prev_start_date 
                                AND created_at <= :prev_end_date";
        $revenuePreviousStmt = $db->prepare($revenuePreviousQuery);
        $revenuePreviousStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $revenuePreviousStmt->bindValue(':prev_start_date', $previousStartDateStr, PDO::PARAM_STR);
        $revenuePreviousStmt->bindValue(':prev_end_date', $previousEndDateStr, PDO::PARAM_STR);
        $revenuePreviousStmt->execute();
        $revenuePrevious = $revenuePreviousStmt->fetch(PDO::FETCH_ASSOC);
        $revenuePreviousPeriod = (float)($revenuePrevious['revenue'] ?? 0);
    }
    
    // Calculate revenue change percentage
    $revenueChange = 0;
    if ($revenuePreviousPeriod > 0) {
        $revenueChange = round((($revenueCurrentPeriod - $revenuePreviousPeriod) / $revenuePreviousPeriod) * 100, 1);
    } elseif ($revenueCurrentPeriod > 0) {
        $revenueChange = 100; // 100% increase if no revenue in previous period
    }
    
    // Get total customers (all time)
    $totalClientsQuery = "SELECT COUNT(*) as total FROM clients WHERE hotel_id = :hotel_id";
    $totalClientsStmt = $db->prepare($totalClientsQuery);
    $totalClientsStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $totalClientsStmt->execute();
    $totalClients = $totalClientsStmt->fetch(PDO::FETCH_ASSOC);
    
    // Get new customers (clients created in selected period)
    $clientsCurrentPeriodQuery = "SELECT COUNT(*) as total 
                              FROM clients 
                              WHERE hotel_id = :hotel_id 
                                  AND created_at >= :start_date 
                                  AND created_at <= :end_date";
    $clientsCurrentPeriodStmt = $db->prepare($clientsCurrentPeriodQuery);
    $clientsCurrentPeriodStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $clientsCurrentPeriodStmt->bindValue(':start_date', $startDateStr, PDO::PARAM_STR);
    $clientsCurrentPeriodStmt->bindValue(':end_date', $endDateStr, PDO::PARAM_STR);
    $clientsCurrentPeriodStmt->execute();
    $clientsCurrentPeriod = $clientsCurrentPeriodStmt->fetch(PDO::FETCH_ASSOC);
    
    // Ensure we have valid results
    if (!$clientsCurrentPeriod || !isset($clientsCurrentPeriod['total'])) {
        $clientsCurrentPeriod = ['total' => 0];
    }
    if (!$totalClients || !isset($totalClients['total'])) {
        $totalClients = ['total' => 0];
    }
    
    // Get clients for previous period
    $clientsPreviousPeriodQuery = "SELECT COUNT(*) as total 
                              FROM clients 
                              WHERE hotel_id = :hotel_id 
                                   AND created_at >= :prev_start_date 
                                   AND created_at <= :prev_end_date";
    $clientsPreviousPeriodStmt = $db->prepare($clientsPreviousPeriodQuery);
    $clientsPreviousPeriodStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $clientsPreviousPeriodStmt->bindValue(':prev_start_date', $previousStartDateStr, PDO::PARAM_STR);
    $clientsPreviousPeriodStmt->bindValue(':prev_end_date', $previousEndDateStr, PDO::PARAM_STR);
    $clientsPreviousPeriodStmt->execute();
    $clientsPreviousPeriod = $clientsPreviousPeriodStmt->fetch(PDO::FETCH_ASSOC);
    
    // Ensure we have valid result
    if (!$clientsPreviousPeriod || !isset($clientsPreviousPeriod['total'])) {
        $clientsPreviousPeriod = ['total' => 0];
    }
    
    // Calculate customers change percentage
    $customersChange = 0;
    if ($clientsPreviousPeriod['total'] > 0) {
        $customersChange = round((($clientsCurrentPeriod['total'] - $clientsPreviousPeriod['total']) / $clientsPreviousPeriod['total']) * 100, 1);
    } elseif ($clientsCurrentPeriod['total'] > 0) {
        $customersChange = 100; // 100% increase if no clients in previous period
    }
    
    // Get today's check-ins and check-outs
    $todayDate = date('Y-m-d');
    $todayQuery = "SELECT 
                   COALESCE(SUM(CASE WHEN check_in = :today_date THEN 1 ELSE 0 END), 0) as check_ins,
                   COALESCE(SUM(CASE WHEN check_out = :today_date2 THEN 1 ELSE 0 END), 0) as check_outs
                   FROM bookings 
                   WHERE hotel_id = :hotel_id 
                   AND status IN ('confirmed', 'checked_in')";
    $todayStmt = $db->prepare($todayQuery);
    $todayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
    $todayStmt->bindValue(':today_date', $todayDate, PDO::PARAM_STR);
    $todayStmt->bindValue(':today_date2', $todayDate, PDO::PARAM_STR);
    $todayStmt->execute();
    $todayStats = $todayStmt->fetch(PDO::FETCH_ASSOC);
    
    // Ensure we have valid result
    if (!$todayStats) {
        $todayStats = ['check_ins' => 0, 'check_outs' => 0];
    }
    
    // Ensure numeric values
    $todayStats['check_ins'] = (int)($todayStats['check_ins'] ?? 0);
    $todayStats['check_outs'] = (int)($todayStats['check_outs'] ?? 0);
    
    // Calculate occupancy rate
    $occupancyRate = $rooms['total'] > 0 
        ? round(($rooms['occupied'] / $rooms['total']) * 100) 
        : 0;
    
    // Get guest summary and revenue summary based on selected period
    $guestSummary = [];
    $revenueSummary = [];
    
    if ($period === 'today') {
        // Today: Show single data point
        $dateStr = $today->format('Y-m-d');
        $dayLabel = $today->format('D'); // Day name (Mon, Tue, etc.)
        
        // Get guest count for today
        $guestQuery = "SELECT COALESCE(SUM(number_of_guests), 0) as guest_count
                      FROM bookings 
                      WHERE hotel_id = :hotel_id 
                      AND check_in = :check_in_date
                      AND status IN ('confirmed', 'checked_in', 'checked_out')";
        $guestStmt = $db->prepare($guestQuery);
        $guestStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
        $guestStmt->bindValue(':check_in_date', $dateStr, PDO::PARAM_STR);
        $guestStmt->execute();
        $guestResult = $guestStmt->fetch(PDO::FETCH_ASSOC);
        $guestCount = (int)($guestResult['guest_count'] ?? 0);
        
        // Get revenue for today
        $dayRevenue = 0;
        if ($hasPaymentsTable) {
            try {
                $revenueDayQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                  FROM payments
                                  WHERE hotel_id = :hotel_id
                                  AND status = 'completed'
                                  AND DATE(processed_at) = :date_str";
                $revenueDayStmt = $db->prepare($revenueDayQuery);
                $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                $revenueDayStmt->execute();
                $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
            } catch (Exception $e) {
                // Fall through to bookings
            }
        }
        
        if ($dayRevenue == 0) {
            $revenueDayQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                              FROM bookings 
                              WHERE hotel_id = :hotel_id
                              AND payment_status = 'paid'
                              AND DATE(created_at) = :date_str";
            $revenueDayStmt = $db->prepare($revenueDayQuery);
            $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
            $revenueDayStmt->execute();
            $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
            $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
        }
        
        $guestSummary[] = [
            'day' => $dayLabel,
            'date' => $dateStr,
            'guests' => $guestCount
        ];
        
        $revenueSummary[] = [
            'day' => $dayLabel,
            'date' => $dateStr,
            'revenue' => $dayRevenue
        ];
    } elseif ($period === 'custom') {
        // Custom: Show each day in the custom range
        $graphStartDate = clone $startDate;
        $graphEndDate = clone $endDate;
        $interval = new DateInterval('P1D');
        $dateRange = new DatePeriod($graphStartDate, $interval, $graphEndDate->modify('+1 day'));
        
        foreach ($dateRange as $currentDate) {
            $dateStr = $currentDate->format('Y-m-d');
            $dayLabel = $currentDate->format('M d'); // Month and day (e.g., "Jan 15")
            
            // Get guest count for this day
            $guestQuery = "SELECT COALESCE(SUM(number_of_guests), 0) as guest_count
                          FROM bookings 
                          WHERE hotel_id = :hotel_id 
                          AND check_in = :check_in_date
                          AND status IN ('confirmed', 'checked_in', 'checked_out')";
            $guestStmt = $db->prepare($guestQuery);
            $guestStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $guestStmt->bindValue(':check_in_date', $dateStr, PDO::PARAM_STR);
            $guestStmt->execute();
            $guestResult = $guestStmt->fetch(PDO::FETCH_ASSOC);
            $guestCount = (int)($guestResult['guest_count'] ?? 0);
            
            // Get revenue for this day
            $dayRevenue = 0;
            if ($hasPaymentsTable) {
                try {
                    $revenueDayQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                      FROM payments
                                      WHERE hotel_id = :hotel_id
                                      AND status = 'completed'
                                      AND DATE(processed_at) = :date_str";
                    $revenueDayStmt = $db->prepare($revenueDayQuery);
                    $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                    $revenueDayStmt->execute();
                    $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                    $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
                } catch (Exception $e) {
                    // Fall through to bookings
                }
            }
            
            if ($dayRevenue == 0) {
                $revenueDayQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                                  FROM bookings 
                                  WHERE hotel_id = :hotel_id
                                  AND payment_status = 'paid'
                                  AND DATE(created_at) = :date_str";
                $revenueDayStmt = $db->prepare($revenueDayQuery);
                $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                $revenueDayStmt->execute();
                $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
            }
            
            $guestSummary[] = [
                'day' => $dayLabel,
                'date' => $dateStr,
                'guests' => $guestCount
            ];
            
            $revenueSummary[] = [
                'day' => $dayLabel,
                'date' => $dateStr,
                'revenue' => $dayRevenue
            ];
        }
    } elseif ($period === 'week') {
        // Week: Show 7 days (Monday to Sunday)
        $dayLabels = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
        $graphStartDate = clone $startDate;
        
        for ($i = 0; $i < 7; $i++) {
            $currentDate = clone $graphStartDate;
            $currentDate->modify("+{$i} days");
            $dateStr = $currentDate->format('Y-m-d');
            
            // Get guest count for this day
            $guestQuery = "SELECT COALESCE(SUM(number_of_guests), 0) as guest_count
                          FROM bookings 
                          WHERE hotel_id = :hotel_id 
                          AND check_in = :check_in_date
                          AND status IN ('confirmed', 'checked_in', 'checked_out')";
            $guestStmt = $db->prepare($guestQuery);
            $guestStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $guestStmt->bindValue(':check_in_date', $dateStr, PDO::PARAM_STR);
            $guestStmt->execute();
            $guestResult = $guestStmt->fetch(PDO::FETCH_ASSOC);
            $guestCount = (int)($guestResult['guest_count'] ?? 0);
            
            // Get revenue for this day
            $dayRevenue = 0;
            if ($hasPaymentsTable) {
                try {
                    $revenueDayQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                      FROM payments
                                      WHERE hotel_id = :hotel_id
                                      AND status = 'completed'
                                      AND DATE(processed_at) = :date_str";
                    $revenueDayStmt = $db->prepare($revenueDayQuery);
                    $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                    $revenueDayStmt->execute();
                    $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                    $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
                } catch (Exception $e) {
                    // Fall through to bookings
                }
            }
            
            if ($dayRevenue == 0) {
                $revenueDayQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                                  FROM bookings 
                                  WHERE hotel_id = :hotel_id
                                  AND payment_status = 'paid'
                                  AND DATE(created_at) = :date_str";
                $revenueDayStmt = $db->prepare($revenueDayQuery);
                $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                $revenueDayStmt->execute();
                $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
            }
            
            $guestSummary[] = [
                'day' => $dayLabels[$i],
                'date' => $dateStr,
                'guests' => $guestCount
            ];
            
            $revenueSummary[] = [
                'day' => $dayLabels[$i],
                'date' => $dateStr,
                'revenue' => $dayRevenue
            ];
        }
    } elseif ($period === 'month') {
        // Month: Show each day of the month
        $graphStartDate = clone $startDate;
        $graphEndDate = clone $endDate;
        $interval = new DateInterval('P1D');
        $dateRange = new DatePeriod($graphStartDate, $interval, $graphEndDate->modify('+1 day'));
        
        $dayIndex = 0;
        foreach ($dateRange as $currentDate) {
            $dateStr = $currentDate->format('Y-m-d');
            $dayLabel = $currentDate->format('d'); // Day of month (01-31)
            
            // Get guest count for this day
            $guestQuery = "SELECT COALESCE(SUM(number_of_guests), 0) as guest_count
                          FROM bookings 
                          WHERE hotel_id = :hotel_id 
                          AND check_in = :check_in_date
                          AND status IN ('confirmed', 'checked_in', 'checked_out')";
            $guestStmt = $db->prepare($guestQuery);
            $guestStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $guestStmt->bindValue(':check_in_date', $dateStr, PDO::PARAM_STR);
            $guestStmt->execute();
            $guestResult = $guestStmt->fetch(PDO::FETCH_ASSOC);
            $guestCount = (int)($guestResult['guest_count'] ?? 0);
            
            // Get revenue for this day
            $dayRevenue = 0;
            if ($hasPaymentsTable) {
                try {
                    $revenueDayQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                      FROM payments
                                      WHERE hotel_id = :hotel_id
                                      AND status = 'completed'
                                      AND DATE(processed_at) = :date_str";
                    $revenueDayStmt = $db->prepare($revenueDayQuery);
                    $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                    $revenueDayStmt->execute();
                    $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                    $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
                } catch (Exception $e) {
                    // Fall through to bookings
                }
            }
            
            if ($dayRevenue == 0) {
                $revenueDayQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                                  FROM bookings 
                                  WHERE hotel_id = :hotel_id
                                  AND payment_status = 'paid'
                                  AND DATE(created_at) = :date_str";
                $revenueDayStmt = $db->prepare($revenueDayQuery);
                $revenueDayStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $revenueDayStmt->bindValue(':date_str', $dateStr, PDO::PARAM_STR);
                $revenueDayStmt->execute();
                $revenueDayResult = $revenueDayStmt->fetch(PDO::FETCH_ASSOC);
                $dayRevenue = (float)($revenueDayResult['revenue'] ?? 0);
            }
            
            $guestSummary[] = [
                'day' => $dayLabel,
                'date' => $dateStr,
                'guests' => $guestCount
            ];
            
            $revenueSummary[] = [
                'day' => $dayLabel,
                'date' => $dateStr,
                'revenue' => $dayRevenue
            ];
            
            $dayIndex++;
        }
    } else { // year
        // Year: Show each month (12 months)
        $monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        
        for ($month = 1; $month <= 12; $month++) {
            $monthStart = new DateTime($today->format("Y-{$month}-01"));
            $monthEnd = clone $monthStart;
            $monthEnd->modify('+1 month -1 day');
            $monthEnd->setTime(23, 59, 59);
            
            $monthStartStr = $monthStart->format('Y-m-d');
            $monthEndStr = $monthEnd->format('Y-m-d');
            
            // Get guest count for this month (sum of guests who checked in during this month)
            $guestQuery = "SELECT COALESCE(SUM(number_of_guests), 0) as guest_count
                          FROM bookings 
                          WHERE hotel_id = :hotel_id 
                          AND check_in >= :month_start
                          AND check_in <= :month_end
                          AND status IN ('confirmed', 'checked_in', 'checked_out')";
            $guestStmt = $db->prepare($guestQuery);
            $guestStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
            $guestStmt->bindValue(':month_start', $monthStartStr, PDO::PARAM_STR);
            $guestStmt->bindValue(':month_end', $monthEndStr, PDO::PARAM_STR);
            $guestStmt->execute();
            $guestResult = $guestStmt->fetch(PDO::FETCH_ASSOC);
            $guestCount = (int)($guestResult['guest_count'] ?? 0);
            
            // Get revenue for this month
            $monthRevenue = 0;
            if ($hasPaymentsTable) {
                try {
                    $revenueMonthQuery = "SELECT COALESCE(SUM(amount), 0) as revenue
                                        FROM payments
                                        WHERE hotel_id = :hotel_id
                                        AND status = 'completed'
                                        AND processed_at >= :month_start
                                        AND processed_at <= :month_end";
                    $revenueMonthStmt = $db->prepare($revenueMonthQuery);
                    $revenueMonthStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                    $revenueMonthStmt->bindValue(':month_start', $monthStartStr . ' 00:00:00', PDO::PARAM_STR);
                    $revenueMonthStmt->bindValue(':month_end', $monthEndStr . ' 23:59:59', PDO::PARAM_STR);
                    $revenueMonthStmt->execute();
                    $revenueMonthResult = $revenueMonthStmt->fetch(PDO::FETCH_ASSOC);
                    $monthRevenue = (float)($revenueMonthResult['revenue'] ?? 0);
                } catch (Exception $e) {
                    // Fall through to bookings
                }
            }
            
            if ($monthRevenue == 0) {
                $revenueMonthQuery = "SELECT COALESCE(SUM(total_amount), 0) as revenue
                                    FROM bookings 
                                    WHERE hotel_id = :hotel_id
                                    AND payment_status = 'paid'
                                    AND created_at >= :month_start
                                    AND created_at <= :month_end";
                $revenueMonthStmt = $db->prepare($revenueMonthQuery);
                $revenueMonthStmt->bindParam(':hotel_id', $hotelId, PDO::PARAM_INT);
                $revenueMonthStmt->bindValue(':month_start', $monthStartStr . ' 00:00:00', PDO::PARAM_STR);
                $revenueMonthStmt->bindValue(':month_end', $monthEndStr . ' 23:59:59', PDO::PARAM_STR);
                $revenueMonthStmt->execute();
                $revenueMonthResult = $revenueMonthStmt->fetch(PDO::FETCH_ASSOC);
                $monthRevenue = (float)($revenueMonthResult['revenue'] ?? 0);
            }
            
            $guestSummary[] = [
                'day' => $monthLabels[$month - 1],
                'date' => $monthStartStr,
                'guests' => $guestCount
            ];
            
            $revenueSummary[] = [
                'day' => $monthLabels[$month - 1],
                'date' => $monthStartStr,
                'revenue' => $monthRevenue
            ];
        }
    }
    
    // Prepare response data
    $responseData = [
        'totalRooms' => (int)($rooms['total'] ?? 0),
        'occupiedRooms' => (int)($rooms['occupied'] ?? 0),
        'availableRooms' => (int)($rooms['available'] ?? 0),
        'totalBookings' => (int)($bookings['total'] ?? 0),
        'revenue' => (float)$revenueCurrentPeriod,
        'todayCheckIns' => (int)($todayStats['check_ins'] ?? 0),
        'todayCheckOuts' => (int)($todayStats['check_outs'] ?? 0),
        'occupancyRate' => $occupancyRate,
        'newCustomers' => (int)($clientsCurrentPeriod['total'] ?? 0),
        'totalCustomers' => (int)($totalClients['total'] ?? 0),
        'revenueChange' => (float)$revenueChange,
        'bookingsChange' => (float)$bookingsChange,
        'customersChange' => (float)$customersChange,
        'guestSummary' => $guestSummary,
        'revenueSummary' => $revenueSummary
    ];
    
    // Debug logging
    error_log("Dashboard stats - Final response data: " . json_encode($responseData));
    error_log("Dashboard stats - Hotel ID used: " . $hotelId);
    
    sendSuccess($responseData);
    
} catch (PDOException $e) {
    error_log("Dashboard stats PDO error: " . $e->getMessage());
    error_log("SQL State: " . $e->getCode());
    sendError('Database error: ' . $e->getMessage(), 500);
} catch (Exception $e) {
    error_log("Dashboard stats error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    sendError('Failed to fetch statistics: ' . $e->getMessage(), 500);
}

