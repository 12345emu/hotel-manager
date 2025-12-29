-- Multi-Hotel Management System Database Schema
-- This migration adds users table and user-hotel relationship

USE hotel_manager;

-- Users/Admins Table (separate from hotels)
CREATE TABLE IF NOT EXISTS users (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add owner_id to hotels table (user who owns/created the hotel)
ALTER TABLE hotels 
ADD COLUMN IF NOT EXISTS owner_id INT,
ADD FOREIGN KEY IF NOT EXISTS fk_hotel_owner (owner_id) REFERENCES users(id) ON DELETE CASCADE,
ADD INDEX IF NOT EXISTS idx_owner_id (owner_id);

-- Remove email and password from hotels (now managed by users)
-- Note: We'll keep email for hotel contact, but remove it as login credential
-- Keep password column for backward compatibility but it won't be used for login

-- User Hotels Junction Table (for many-to-many if needed in future)
-- For now, we use owner_id, but this allows users to manage hotels they don't own
CREATE TABLE IF NOT EXISTS user_hotels (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    hotel_id INT NOT NULL,
    role ENUM('owner', 'manager', 'staff') DEFAULT 'owner',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (hotel_id) REFERENCES hotels(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_hotel (user_id, hotel_id),
    INDEX idx_user_id (user_id),
    INDEX idx_hotel_id (hotel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

