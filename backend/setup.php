<?php
/**
 * Database Setup Script
 * Run this file in your browser: http://localhost/hotel-manager/backend/setup.php
 * This will automatically create the database and all tables
 */

// Database configuration
$host = "localhost";
$username = "root";
$password = "";
$dbname = "hotel_manager";

// Enable error reporting
error_reporting(E_ALL);
ini_set('display_errors', 1);

?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hotel Manager - Database Setup</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            max-width: 800px;
            margin: 50px auto;
            padding: 20px;
            background: #f5f5f5;
        }
        .container {
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        h1 {
            color: #333;
            border-bottom: 2px solid #6366f1;
            padding-bottom: 10px;
        }
        .success {
            color: #22c55e;
            background: #f0fdf4;
            padding: 15px;
            border-radius: 6px;
            margin: 10px 0;
            border-left: 4px solid #22c55e;
        }
        .error {
            color: #ef4444;
            background: #fef2f2;
            padding: 15px;
            border-radius: 6px;
            margin: 10px 0;
            border-left: 4px solid #ef4444;
        }
        .info {
            color: #3b82f6;
            background: #eff6ff;
            padding: 15px;
            border-radius: 6px;
            margin: 10px 0;
            border-left: 4px solid #3b82f6;
        }
        .step {
            margin: 15px 0;
            padding: 10px;
            background: #f9fafb;
            border-radius: 4px;
        }
        button {
            background: #6366f1;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 16px;
            margin-top: 20px;
        }
        button:hover {
            background: #4f46e5;
        }
        pre {
            background: #1f2937;
            color: #f9fafb;
            padding: 15px;
            border-radius: 6px;
            overflow-x: auto;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>🏨 Hotel Manager - Database Setup</h1>
        
        <?php
        if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['create_db'])) {
            try {
                // Step 1: Connect to MySQL server (without database)
                echo "<div class='step'><strong>Step 1:</strong> Connecting to MySQL server...</div>";
                $conn = new mysqli($host, $username, $password);
                
                if ($conn->connect_error) {
                    throw new Exception("Connection failed: " . $conn->connect_error);
                }
                echo "<div class='success'>✓ Connected to MySQL server successfully</div>";
                
                // Step 2: Create database
                echo "<div class='step'><strong>Step 2:</strong> Creating database '$dbname'...</div>";
                $sql = "CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci";
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Database '$dbname' created successfully</div>";
                } else {
                    throw new Exception("Error creating database: " . $conn->error);
                }
                
                // Step 3: Select database
                $conn->select_db($dbname);
                echo "<div class='success'>✓ Database selected</div>";
                
                // Step 4: Create tables
                echo "<div class='step'><strong>Step 3:</strong> Creating tables...</div>";
                
                // Users/Admins table
                $sql = "CREATE TABLE IF NOT EXISTS users (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password VARCHAR(255) NOT NULL,
                    first_name VARCHAR(100),
                    last_name VARCHAR(100),
                    phone VARCHAR(50),
                    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    INDEX idx_email (email),
                    INDEX idx_status (status)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
                
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Table 'users' created</div>";
                } else {
                    throw new Exception("Error creating users table: " . $conn->error);
                }
                
                // Hotels table
                $sql = "CREATE TABLE IF NOT EXISTS hotels (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    owner_id INT NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    email VARCHAR(255),
                    password VARCHAR(255),
                    address TEXT,
                    phone VARCHAR(50),
                    website VARCHAR(255),
                    subscription ENUM('basic', 'premium', 'enterprise') DEFAULT 'basic',
                    subscription_start_date DATE,
                    subscription_end_date DATE,
                    subscription_status ENUM('active', 'expired', 'cancelled') DEFAULT 'active',
                    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
                    INDEX idx_owner_id (owner_id),
                    INDEX idx_email (email),
                    INDEX idx_status (status),
                    INDEX idx_subscription_status (subscription_status),
                    INDEX idx_subscription_end_date (subscription_end_date)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
                
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Table 'hotels' created</div>";
                } else {
                    throw new Exception("Error creating hotels table: " . $conn->error);
                }
                
                // Rooms table
                $sql = "CREATE TABLE IF NOT EXISTS rooms (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    hotel_id INT NOT NULL,
                    room_number VARCHAR(50) NOT NULL,
                    room_type VARCHAR(100) NOT NULL,
                    price_per_night DECIMAL(10, 2) NOT NULL,
                    status ENUM('available', 'occupied', 'maintenance', 'cleaning') DEFAULT 'available',
                    amenities TEXT,
                    description TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (hotel_id) REFERENCES hotels(id) ON DELETE CASCADE,
                    INDEX idx_hotel_id (hotel_id),
                    INDEX idx_status (status),
                    UNIQUE KEY unique_room (hotel_id, room_number)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
                
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Table 'rooms' created</div>";
                } else {
                    throw new Exception("Error creating rooms table: " . $conn->error);
                }
                
                // Clients table
                $sql = "CREATE TABLE IF NOT EXISTS clients (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    hotel_id INT NOT NULL,
                    first_name VARCHAR(100) NOT NULL,
                    last_name VARCHAR(100) NOT NULL,
                    email VARCHAR(255),
                    phone VARCHAR(50),
                    address TEXT,
                    loyalty_points INT DEFAULT 0,
                    total_bookings INT DEFAULT 0,
                    total_spent DECIMAL(10, 2) DEFAULT 0.00,
                    last_visit DATE,
                    notes TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (hotel_id) REFERENCES hotels(id) ON DELETE CASCADE,
                    INDEX idx_hotel_id (hotel_id),
                    INDEX idx_email (email),
                    INDEX idx_name (first_name, last_name)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
                
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Table 'clients' created</div>";
                } else {
                    throw new Exception("Error creating clients table: " . $conn->error);
                }
                
                // Bookings table
                $sql = "CREATE TABLE IF NOT EXISTS bookings (
                    id INT PRIMARY KEY AUTO_INCREMENT,
                    hotel_id INT NOT NULL,
                    client_id INT,
                    room_id INT NOT NULL,
                    guest_name VARCHAR(255) NOT NULL,
                    guest_email VARCHAR(255),
                    guest_phone VARCHAR(50),
                    check_in DATE NOT NULL,
                    check_out DATE NOT NULL,
                    number_of_guests INT DEFAULT 1,
                    status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') DEFAULT 'pending',
                    total_amount DECIMAL(10, 2) NOT NULL,
                    payment_status ENUM('pending', 'paid', 'refunded') DEFAULT 'pending',
                    special_requests TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (hotel_id) REFERENCES hotels(id) ON DELETE CASCADE,
                    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
                    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE RESTRICT,
                    INDEX idx_hotel_id (hotel_id),
                    INDEX idx_client_id (client_id),
                    INDEX idx_room_id (room_id),
                    INDEX idx_status (status),
                    INDEX idx_dates (check_in, check_out)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
                
                if ($conn->query($sql) === TRUE) {
                    echo "<div class='success'>✓ Table 'bookings' created</div>";
                } else {
                    throw new Exception("Error creating bookings table: " . $conn->error);
                }
                
                // Step 5: Insert sample data
                echo "<div class='step'><strong>Step 4:</strong> Inserting sample data...</div>";
                
                // Check if sample data already exists
                $checkQuery = "SELECT COUNT(*) as count FROM hotels WHERE email = 'admin@grandhotel.com'";
                $result = $conn->query($checkQuery);
                $row = $result->fetch_assoc();
                
                if ($row['count'] == 0) {
                    // Hash password for sample data (password: 'password')
                    $hashedPassword = password_hash('password', PASSWORD_DEFAULT);
                    $startDate = date('Y-m-d');
                    $endDate = date('Y-m-d', strtotime('+1 month'));
                    
                    $sql = "INSERT INTO hotels (name, email, password, address, phone, subscription, subscription_start_date, subscription_end_date, subscription_status) VALUES
                            ('Grand Hotel', 'admin@grandhotel.com', '$hashedPassword', '123 Main Street, New York, NY 10001', '+1-555-0100', 'premium', '$startDate', '$endDate', 'active'),
                            ('Ocean View Resort', 'admin@oceanview.com', '$hashedPassword', '456 Beach Road, Miami, FL 33139', '+1-555-0101', 'basic', '$startDate', '$endDate', 'active')";
                    
                    if ($conn->query($sql) === TRUE) {
                        echo "<div class='success'>✓ Sample hotel data inserted</div>";
                        echo "<div class='info'><strong>Test Account:</strong><br>";
                        echo "Email: admin@grandhotel.com<br>";
                        echo "Password: password</div>";
                    } else {
                        echo "<div class='error'>⚠ Could not insert sample data: " . $conn->error . "</div>";
                    }
                } else {
                    echo "<div class='info'>ℹ Sample data already exists, skipping...</div>";
                }
                
                $conn->close();
                
                echo "<div class='success' style='font-size: 18px; font-weight: bold; margin-top: 20px;'>";
                echo "🎉 Database setup completed successfully!<br>";
                echo "You can now use the Hotel Manager application.</div>";
                
                echo "<div class='info' style='margin-top: 20px;'>";
                echo "<strong>Next Steps:</strong><br>";
                echo "1. Go to <a href='../'>the application</a><br>";
                echo "2. Login with: admin@grandhotel.com / password<br>";
                echo "3. Or register a new hotel account</div>";
                
            } catch (Exception $e) {
                echo "<div class='error'><strong>Error:</strong> " . $e->getMessage() . "</div>";
            }
        } else {
            // Show setup form
            ?>
            <div class="info">
                <strong>Welcome to Database Setup!</strong><br><br>
                This script will:
                <ul>
                    <li>Create the 'hotel_manager' database</li>
                    <li>Create all necessary tables (hotels, rooms, clients, bookings)</li>
                    <li>Insert sample data for testing</li>
                </ul>
                <br>
                <strong>Requirements:</strong>
                <ul>
                    <li>XAMPP MySQL server must be running</li>
                    <li>Default MySQL credentials (root, no password)</li>
                </ul>
            </div>
            
            <form method="POST">
                <button type="submit" name="create_db">Create Database & Tables</button>
            </form>
            
            <div class="info" style="margin-top: 30px;">
                <strong>Current Configuration:</strong>
                <pre>Host: <?php echo $host; ?>
Database: <?php echo $dbname; ?>
Username: <?php echo $username; ?>
Password: <?php echo $password ?: '(empty)'; ?></pre>
                <p><small>To change these settings, edit <code>backend/setup.php</code></small></p>
            </div>
            <?php
        }
        ?>
    </div>
</body>
</html>

