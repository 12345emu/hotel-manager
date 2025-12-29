# Hotel Manager Backend API

PHP backend API for the Hotel Management System.

## Setup Instructions

### 1. Database Setup

1. Open phpMyAdmin (http://localhost/phpmyadmin)
2. Import the database schema:
   - Click on "Import" tab
   - Choose file: `database/schema.sql`
   - Click "Go"

Or run via command line:
```bash
mysql -u root -p < database/schema.sql
```

### 2. Configure Database Connection

Edit `config/database.php` and update if needed:
- Default settings work with XAMPP:
  - Host: `localhost`
  - Database: `hotel_manager`
  - Username: `root`
  - Password: `` (empty)

### 3. API Endpoints

Base URL: `http://localhost/hotel-manager/backend/api/`

#### Authentication
- `POST /api/auth/register.php` - Register new hotel
- `POST /api/auth/login.php` - Login

#### Dashboard
- `GET /api/dashboard/stats.php?token=TOKEN` - Get dashboard statistics

#### Rooms
- `GET /api/rooms/index.php?token=TOKEN` - Get all rooms
- `POST /api/rooms/index.php` - Create new room
- `POST /api/rooms/update.php` - Update room

#### Bookings
- `GET /api/bookings/index.php?token=TOKEN` - Get all bookings
- `POST /api/bookings/index.php` - Create new booking

#### Clients
- `GET /api/clients/index.php?token=TOKEN` - Get all clients
- `POST /api/clients/index.php` - Create new client

### 4. Testing

Default test account (from schema.sql):
- Email: `admin@grandhotel.com`
- Password: `password`

**Important:** Change the default password after first login!

### 5. CORS Configuration

The API is configured to accept requests from `http://localhost:5173` (Vite dev server).

To change this, edit `config/config.php`:
```php
header('Access-Control-Allow-Origin: YOUR_FRONTEND_URL');
```

## Request/Response Format

### Request Headers
```
Content-Type: application/json
Authorization: Bearer TOKEN (for protected routes)
```

### Success Response
```json
{
  "success": true,
  "message": "Success message",
  "data": { ... }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error message"
}
```

## Security Notes

1. Change `JWT_SECRET` in `config/config.php` in production
2. Use HTTPS in production
3. Implement proper password hashing (already using bcrypt)
4. Add rate limiting for production
5. Validate and sanitize all inputs (partially implemented)

