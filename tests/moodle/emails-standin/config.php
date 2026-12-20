<?php
// The pretend site's config.php: what the plugin's pages reach with require_once(__DIR__ . '/../../config.php').
require_once(__DIR__ . '/moodle.php');
standin::$plugin = __DIR__ . '/local/ignite_emails';
$CFG = (object)['wwwroot' => rtrim((string)getenv('IGNITE_EMAILS_STANDIN_URL'), '/')];
$DB = $GLOBALS['DB'];
$PAGE = $GLOBALS['PAGE'];
