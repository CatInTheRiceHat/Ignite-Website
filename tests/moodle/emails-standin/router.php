<?php
// Routes for PHP's built-in server. Ignite's artwork normally comes from the website; here it is read from the
// project's public folder, so the pretend site needs no internet and shows artwork that is not deployed yet.
$path = (string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('#^/(email|backgrounds|mascots)/#', $path)) {
    $root = realpath((string)getenv('IGNITE_EMAILS_STANDIN_PUBLIC'));
    $file = $root ? realpath($root . rawurldecode($path)) : false;
    if (!$file || !str_starts_with($file, $root . '/') || !is_file($file)) {
        http_response_code(404);
        return true;
    }
    $types = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif'];
    header('Content-Type: ' . ($types[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
    readfile($file);
    return true;
}
if (str_starts_with($path, '/pluginfile.php/')) {
    $_SERVER['PATH_INFO'] = substr($path, strlen('/pluginfile.php'));
    require __DIR__ . '/pluginfile.php';
    return true;
}
if ($path === '/moodle.php' || $path === '/router.php' || str_starts_with($path, '/_data')) {
    http_response_code(404);
    return true;
}
return false;
