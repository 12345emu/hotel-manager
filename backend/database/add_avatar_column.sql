-- Add avatar column to users table
-- Run this in phpMyAdmin or MySQL command line

USE hotel_manager;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS avatar VARCHAR(255) NULL 
COMMENT 'Path to user avatar image';

