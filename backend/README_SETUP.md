# Quick Database Setup Guide

## Option 1: Automatic Setup (Recommended)

1. **Make sure XAMPP MySQL is running**
   - Open XAMPP Control Panel
   - Start MySQL service

2. **Run the setup script**
   - Open your browser
   - Go to: `http://localhost/hotel-manager/backend/setup.php`
   - Click "Create Database & Tables" button
   - Wait for success message

3. **Done!** The database is now ready to use.

## Option 2: Manual Setup via phpMyAdmin

1. Open phpMyAdmin: `http://localhost/phpmyadmin`

2. Click on "Import" tab

3. Choose file: `backend/database/schema.sql`

4. Click "Go"

5. Database will be created with all tables

## Test Account

After setup, you can login with:
- **Email:** admin@grandhotel.com
- **Password:** password

**Important:** Change this password after first login!

## Troubleshooting

### Error: "Connection failed"
- Make sure MySQL is running in XAMPP
- Check if MySQL port (3306) is not blocked

### Error: "Access denied"
- Check database credentials in `backend/config/database.php`
- Default XAMPP: username `root`, password empty

### Error: "Database already exists"
- This is fine, the script will skip creation
- Tables will be created if they don't exist

## Verify Setup

After setup, you can verify in phpMyAdmin:
1. Database `hotel_manager` should exist
2. Should have 4 tables: hotels, rooms, clients, bookings
3. hotels table should have 2 sample records

