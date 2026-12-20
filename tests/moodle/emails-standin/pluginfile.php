<?php
// The pretend site's pluginfile.php. Like Moodle's, it asks for no sign-in itself: the plugin's own function decides.
require_once(__DIR__ . '/config.php');
$parts = explode('/', ltrim((string)($_SERVER['PATH_INFO'] ?? ''), '/'));
$contextid = (int)array_shift($parts);
$component = (string)array_shift($parts);
$filearea = (string)array_shift($parts);
if ($contextid === 1 && $component === 'local_ignite_emails') {
    require_once(standin::$plugin . '/lib.php');
    local_ignite_emails_pluginfile(null, null, context_system::instance(), $filearea, array_map('rawurldecode', $parts), false, []);
}
http_response_code(404);
echo 'File not found';
