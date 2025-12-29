-- Add subscription tracking to hotels table
-- Run this if hotels table already exists

USE hotel_manager;

-- Add subscription fields to hotels table
ALTER TABLE hotels 
ADD COLUMN IF NOT EXISTS subscription_start_date DATE,
ADD COLUMN IF NOT EXISTS subscription_end_date DATE,
ADD COLUMN IF NOT EXISTS subscription_status ENUM('active', 'expired', 'cancelled') DEFAULT 'active';

-- Update existing hotels to have active subscriptions
UPDATE hotels 
SET 
    subscription_start_date = COALESCE(subscription_start_date, CURDATE()),
    subscription_end_date = COALESCE(subscription_end_date, DATE_ADD(CURDATE(), INTERVAL 1 MONTH)),
    subscription_status = 'active'
WHERE subscription_start_date IS NULL;

-- Create index for faster subscription queries
CREATE INDEX IF NOT EXISTS idx_subscription_status ON hotels(subscription_status);
CREATE INDEX IF NOT EXISTS idx_subscription_end_date ON hotels(subscription_end_date);

