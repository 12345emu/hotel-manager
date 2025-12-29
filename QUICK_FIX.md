# Quick Fix Guide - Connection Error

## The Problem
Frontend can't connect to PHP backend at `http://localhost/hotel-manager/backend/api/`

## Step-by-Step Fix

### Step 1: Verify Apache is Running
1. Open **XAMPP Control Panel**
2. Check that **Apache** shows green "Running" status
3. If not running, click **Start** next to Apache

### Step 2: Test Backend Accessibility
Open in your browser:
```
http://localhost/hotel-manager/backend/test-connection.php
```

This will show you:
- Current URL structure
- Which endpoints exist
- Direct links to test

### Step 3: Test Simple Endpoint
Open in browser:
```
http://localhost/hotel-manager/backend/api/simple-test.php
```

You should see JSON:
```json
{"status":"success","message":"Backend is working!",...}
```

### Step 4: Test Register Endpoint
Open in browser:
```
http://localhost/hotel-manager/backend/api/auth/register.php
```

You should see an error about missing data (this is OK - it means the endpoint is accessible!)

### Step 5: Check URL Path
If your project folder is **NOT** named `hotel-manager`, update:

**File:** `src/services/api.ts` line 1
```typescript
const API_BASE_URL = 'http://localhost/YOUR-FOLDER-NAME/backend/api';
```

### Step 6: Common Issues

**Issue: 404 Not Found**
- Check folder name matches URL
- Verify files exist in `htdocs/hotel-manager/backend/`

**Issue: Apache won't start**
- Port 80 might be in use (Skype, IIS, etc.)
- Change Apache port in XAMPP settings

**Issue: Still can't connect**
- Try: `http://127.0.0.1/hotel-manager/backend/api/health.php`
- Check Windows Firewall isn't blocking Apache

## Test Commands

Open browser console (F12) and run:
```javascript
fetch('http://localhost/hotel-manager/backend/api/health.php')
  .then(r => r.json())
  .then(console.log)
  .catch(console.error);
```

If this works, the backend is accessible!

