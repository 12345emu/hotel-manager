# Troubleshooting Guide

## "Failed to fetch" Error

If you're getting a "Failed to fetch" error, check the following:

### 1. Check if Apache is Running
- Open XAMPP Control Panel
- Make sure Apache is running (green status)
- If not, click "Start" next to Apache

### 2. Verify API URL
The frontend expects the API at: `http://localhost/hotel-manager/backend/api/`

Test if the API is accessible:
- Open browser: `http://localhost/hotel-manager/backend/api/test.php`
- You should see: `{"success":true,"message":"API is working!",...}`

### 3. Check Database Connection
- Make sure MySQL is running in XAMPP
- Verify database exists: `http://localhost/phpmyadmin`
- Check `backend/config/database.php` settings

### 4. Check CORS Settings
- The API allows requests from `http://localhost:5173`
- If using a different port, update `backend/config/config.php`

### 5. Check Browser Console
- Open Developer Tools (F12)
- Check Network tab for failed requests
- Look for CORS errors or 404 errors

### 6. Common Issues

**Issue: "Cannot connect to server"**
- Solution: Make sure Apache is running in XAMPP

**Issue: "404 Not Found"**
- Solution: Check the URL path. Should be: `/hotel-manager/backend/api/...`

**Issue: CORS error**
- Solution: Update `backend/config/config.php` with your frontend URL

**Issue: Database connection error**
- Solution: Run `http://localhost/hotel-manager/backend/setup.php` to create database

### 7. Test API Manually

Test registration endpoint:
```bash
curl -X POST http://localhost/hotel-manager/backend/api/auth/register.php \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Hotel","email":"test@test.com","password":"password123","subscription":"basic"}'
```

### 8. Check PHP Error Logs
- XAMPP error logs: `C:\xampp\apache\logs\error.log`
- Look for PHP errors or warnings

### 9. Verify File Permissions
- Make sure PHP files are readable
- Check `.htaccess` file exists in `backend/` folder

### 10. Port Conflicts
- Make sure port 80 (Apache) is not used by another application
- Check if Skype or other apps are using port 80

