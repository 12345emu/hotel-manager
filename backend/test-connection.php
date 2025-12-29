<?php
/**
 * Simple Connection Test
 * Open: http://localhost/hotel-manager/backend/test-connection.php
 */
?>
<!DOCTYPE html>
<html>
<head>
    <title>Backend Connection Test</title>
    <style>
        body { font-family: Arial; padding: 20px; background: #f5f5f5; }
        .container { background: white; padding: 20px; border-radius: 8px; max-width: 600px; margin: 0 auto; }
        .success { color: green; background: #f0fdf4; padding: 15px; border-radius: 4px; margin: 10px 0; }
        .error { color: red; background: #fef2f2; padding: 15px; border-radius: 4px; margin: 10px 0; }
        .info { background: #eff6ff; padding: 15px; border-radius: 4px; margin: 10px 0; }
        h1 { color: #333; }
        code { background: #f3f4f6; padding: 2px 6px; border-radius: 3px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🔌 Backend Connection Test</h1>
        
        <div class="info">
            <strong>Current URL:</strong><br>
            <code><?php echo 'http://' . $_SERVER['HTTP_HOST'] . $_SERVER['REQUEST_URI']; ?></code>
        </div>

        <div class="info">
            <strong>Document Root:</strong><br>
            <code><?php echo $_SERVER['DOCUMENT_ROOT']; ?></code>
        </div>

        <div class="info">
            <strong>Script Location:</strong><br>
            <code><?php echo __FILE__; ?></code>
        </div>

        <h2>Test API Endpoints</h2>
        
        <?php
        $baseUrl = 'http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']);
        $endpoints = [
            'Health Check' => $baseUrl . '/api/health.php',
            'Register Endpoint' => $baseUrl . '/api/auth/register.php',
        ];
        
        foreach ($endpoints as $name => $url) {
            echo "<div class='info'>";
            echo "<strong>$name:</strong><br>";
            echo "<a href='$url' target='_blank'>$url</a><br>";
            
            // Test if file exists
            $filePath = __DIR__ . str_replace($baseUrl, '', $url);
            if (file_exists($filePath)) {
                echo "<span style='color: green;'>✓ File exists</span>";
            } else {
                echo "<span style='color: red;'>✗ File NOT found at: $filePath</span>";
            }
            echo "</div>";
        }
        ?>

        <h2>Quick Actions</h2>
        <div class="info">
            <a href="check.php">🔍 Full Backend Check</a><br>
            <a href="setup.php">📦 Database Setup</a><br>
            <a href="api/health.php" target="_blank">🏥 Test Health Endpoint</a>
        </div>

        <h2>Frontend API Configuration</h2>
        <div class="info">
            <strong>Expected API Base URL:</strong><br>
            <code><?php echo $baseUrl . '/api'; ?></code><br><br>
            <strong>Update in:</strong> <code>src/services/api.ts</code> line 1
        </div>
    </div>
</body>
</html>

