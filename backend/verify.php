<?php
/**
 * Backend Verification Script
 * Open: http://localhost/hotel-manager/backend/verify.php
 */
?>
<!DOCTYPE html>
<html>
<head>
    <title>Backend Verification</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh; padding: 20px; }
        .container { max-width: 900px; margin: 0 auto; background: white; border-radius: 12px; padding: 30px; box-shadow: 0 10px 40px rgba(0,0,0,0.2); }
        h1 { color: #333; margin-bottom: 10px; border-bottom: 3px solid #667eea; padding-bottom: 10px; }
        h2 { color: #555; margin: 20px 0 10px 0; font-size: 1.2em; }
        .test-box { background: #f8f9fa; border-left: 4px solid #667eea; padding: 15px; margin: 15px 0; border-radius: 4px; }
        .success { border-left-color: #28a745; background: #d4edda; color: #155724; }
        .error { border-left-color: #dc3545; background: #f8d7da; color: #721c24; }
        .warning { border-left-color: #ffc107; background: #fff3cd; color: #856404; }
        .info { border-left-color: #17a2b8; background: #d1ecf1; color: #0c5460; }
        code { background: #f4f4f4; padding: 2px 6px; border-radius: 3px; font-family: 'Courier New', monospace; }
        a { color: #667eea; text-decoration: none; font-weight: 500; }
        a:hover { text-decoration: underline; }
        .btn { display: inline-block; background: #667eea; color: white; padding: 10px 20px; border-radius: 6px; margin: 5px; text-decoration: none; }
        .btn:hover { background: #5568d3; }
        pre { background: #1e1e1e; color: #d4d4d4; padding: 15px; border-radius: 6px; overflow-x: auto; margin: 10px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🔍 Backend Verification Tool</h1>
        <p style="color: #666; margin-bottom: 20px;">This tool helps verify your backend setup and diagnose connection issues.</p>

        <h2>1. Server Information</h2>
        <div class="test-box info">
            <strong>PHP Version:</strong> <?php echo PHP_VERSION; ?><br>
            <strong>Server Software:</strong> <?php echo $_SERVER['SERVER_SOFTWARE'] ?? 'Unknown'; ?><br>
            <strong>Document Root:</strong> <code><?php echo $_SERVER['DOCUMENT_ROOT']; ?></code><br>
            <strong>Current Script:</strong> <code><?php echo __FILE__; ?></code><br>
            <strong>Request URI:</strong> <code><?php echo $_SERVER['REQUEST_URI']; ?></code>
        </div>

        <h2>2. File Structure Check</h2>
        <?php
        $baseDir = __DIR__;
        $requiredFiles = [
            'config/database.php' => 'Database configuration',
            'config/config.php' => 'Application configuration',
            'api/health.php' => 'Health check endpoint',
            'api/ping.php' => 'Ping endpoint',
            'api/auth/register.php' => 'Registration endpoint',
            'api/auth/login.php' => 'Login endpoint',
        ];

        $allExist = true;
        foreach ($requiredFiles as $file => $description) {
            $fullPath = $baseDir . '/' . $file;
            $exists = file_exists($fullPath);
            $allExist = $allExist && $exists;
            ?>
            <div class="test-box <?php echo $exists ? 'success' : 'error'; ?>">
                <?php echo $exists ? '✓' : '✗'; ?> 
                <strong><?php echo $description; ?>:</strong> 
                <code><?php echo $file; ?></code>
                <?php if (!$exists) echo '<br><small>File not found at: ' . $fullPath . '</small>'; ?>
            </div>
            <?php
        }
        ?>

        <h2>3. Endpoint Tests</h2>
        <?php
        $baseUrl = 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']);
        $endpoints = [
            'Ping (Simple)' => $baseUrl . '/api/ping.php',
            'Health Check' => $baseUrl . '/api/health.php',
            'Register' => $baseUrl . '/api/auth/register.php',
        ];

        foreach ($endpoints as $name => $url) {
            ?>
            <div class="test-box info">
                <strong><?php echo $name; ?>:</strong><br>
                <a href="<?php echo $url; ?>" target="_blank"><?php echo $url; ?></a><br>
                <small>Click to test in browser</small>
            </div>
            <?php
        }
        ?>

        <h2>4. Database Connection Test</h2>
        <?php
        try {
            require_once 'config/database.php';
            $db = new Database();
            $conn = $db->getConnection();
            ?>
            <div class="test-box success">
                ✓ Database connection successful!<br>
                <small>Connection established to MySQL server</small>
            </div>
            <?php
            
            // Check if database exists
            try {
                $stmt = $conn->query("SELECT DATABASE()");
                $dbName = $stmt->fetchColumn();
                if ($dbName) {
                    ?>
                    <div class="test-box success">
                        ✓ Database selected: <code><?php echo $dbName; ?></code>
                    </div>
                    <?php
                } else {
                    ?>
                    <div class="test-box warning">
                        ⚠ No database selected. Run <a href="setup.php">setup.php</a> to create the database.
                    </div>
                    <?php
                }
            } catch (Exception $e) {
                ?>
                <div class="test-box error">
                    ✗ Error checking database: <?php echo $e->getMessage(); ?>
                </div>
                <?php
            }
        } catch (Exception $e) {
            ?>
            <div class="test-box error">
                ✗ Database connection failed: <?php echo $e->getMessage(); ?><br>
                <small>Check <code>config/database.php</code> settings</small>
            </div>
            <?php
        }
        ?>

        <h2>5. Frontend Configuration</h2>
        <div class="test-box info">
            <strong>Expected API Base URL for frontend:</strong><br>
            <code><?php echo $baseUrl . '/api'; ?></code><br><br>
            <strong>Update in:</strong> <code>src/services/api.ts</code> line 1<br><br>
            <strong>Current frontend expects:</strong> <code>http://localhost/hotel-manager/backend/api</code>
        </div>

        <h2>6. Quick Actions</h2>
        <div style="margin: 20px 0;">
            <a href="setup.php" class="btn">📦 Setup Database</a>
            <a href="api/ping.php" target="_blank" class="btn">🏓 Test Ping</a>
            <a href="api/health.php" target="_blank" class="btn">🏥 Test Health</a>
            <a href="check.php" class="btn">🔍 Full Check</a>
        </div>

        <h2>7. Troubleshooting</h2>
        <div class="test-box warning">
            <strong>If endpoints return 404:</strong><br>
            • Verify Apache is running in XAMPP<br>
            • Check folder name matches URL: <code>hotel-manager</code><br>
            • Verify files exist in: <code>htdocs/hotel-manager/backend/</code>
        </div>

        <div class="test-box warning">
            <strong>If "Failed to fetch" in frontend:</strong><br>
            • Open browser console (F12) → Network tab<br>
            • Check the exact URL being requested<br>
            • Verify CORS headers are set (check ping.php response headers)
        </div>
    </div>
</body>
</html>

