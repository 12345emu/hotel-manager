<?php
/**
 * Quick Backend Check
 * Open this in browser: http://localhost/hotel-manager/backend/check.php
 */
?>
<!DOCTYPE html>
<html>
<head>
    <title>Backend Check</title>
    <style>
        body { font-family: Arial; padding: 20px; background: #f5f5f5; }
        .container { background: white; padding: 20px; border-radius: 8px; max-width: 800px; margin: 0 auto; }
        .success { color: green; background: #f0fdf4; padding: 10px; border-radius: 4px; margin: 10px 0; }
        .error { color: red; background: #fef2f2; padding: 10px; border-radius: 4px; margin: 10px 0; }
        .info { background: #eff6ff; padding: 10px; border-radius: 4px; margin: 10px 0; }
        pre { background: #1f2937; color: #f9fafb; padding: 15px; border-radius: 4px; overflow-x: auto; }
        h2 { color: #333; border-bottom: 2px solid #6366f1; padding-bottom: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🔍 Backend Connection Check</h1>
        
        <h2>1. PHP Information</h2>
        <div class="info">
            <strong>PHP Version:</strong> <?php echo PHP_VERSION; ?><br>
            <strong>Server:</strong> <?php echo $_SERVER['SERVER_NAME'] ?? 'Unknown'; ?><br>
            <strong>Document Root:</strong> <?php echo $_SERVER['DOCUMENT_ROOT'] ?? 'Unknown'; ?><br>
            <strong>Script Path:</strong> <?php echo __FILE__; ?>
        </div>

        <h2>2. Database Connection</h2>
        <?php
        try {
            require_once 'config/database.php';
            $db = new Database();
            $conn = $db->getConnection();
            echo "<div class='success'>✓ Database connection successful!</div>";
            
            // Check if database exists
            $stmt = $conn->query("SELECT DATABASE()");
            $dbName = $stmt->fetchColumn();
            echo "<div class='info'><strong>Current Database:</strong> " . ($dbName ?: 'None selected') . "</div>";
            
        } catch (Exception $e) {
            echo "<div class='error'>✗ Database connection failed: " . $e->getMessage() . "</div>";
        }
        ?>

        <h2>3. API Endpoints</h2>
        <?php
        $endpoints = [
            'Health Check' => 'api/health.php',
            'Test API' => 'api/test.php',
            'Register' => 'api/auth/register.php',
            'Login' => 'api/auth/login.php'
        ];
        
        foreach ($endpoints as $name => $path) {
            $fullPath = __DIR__ . '/' . $path;
            $url = 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']) . '/' . $path;
            
            if (file_exists($fullPath)) {
                echo "<div class='success'>✓ $name exists</div>";
                echo "<div class='info'><strong>URL:</strong> <a href='$url' target='_blank'>$url</a></div>";
            } else {
                echo "<div class='error'>✗ $name NOT FOUND at: $fullPath</div>";
            }
        }
        ?>

        <h2>4. Test API Call</h2>
        <div class="info">
            <strong>Test the health endpoint:</strong><br>
            <a href="api/health.php" target="_blank">http://<?php echo $_SERVER['HTTP_HOST']; ?><?php echo dirname($_SERVER['SCRIPT_NAME']); ?>/api/health.php</a>
        </div>

        <h2>5. Frontend API URL</h2>
        <div class="info">
            <strong>Expected API Base URL:</strong><br>
            <code>http://localhost/hotel-manager/backend/api</code><br><br>
            <strong>If your folder structure is different, update:</strong><br>
            <code>src/services/api.ts</code> line 1
        </div>

        <h2>6. CORS Configuration</h2>
        <div class="info">
            <strong>Allowed Origins:</strong><br>
            - http://localhost:5173 (Vite default)<br>
            - http://localhost:3000 (Alternative)<br>
            - http://127.0.0.1:5173<br>
            - http://127.0.0.1:3000<br><br>
            <strong>If using different port, update:</strong><br>
            <code>backend/config/config.php</code>
        </div>

        <h2>7. Quick Actions</h2>
        <div class="info">
            <a href="setup.php">📦 Run Database Setup</a><br>
            <a href="api/health.php" target="_blank">🏥 Test Health Endpoint</a><br>
            <a href="api/test.php" target="_blank">🧪 Test API Endpoint</a>
        </div>
    </div>
</body>
</html>

