-- Add images column to hotels table
-- Run this in phpMyAdmin or MySQL command line

USE hotel_manager;

ALTER TABLE hotels 
ADD COLUMN IF NOT EXISTS images TEXT NULL 
COMMENT 'JSON array of image paths';

