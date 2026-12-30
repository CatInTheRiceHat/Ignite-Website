<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/** The names on the website's Wall of Supporters by tier: no amounts and nothing else, for anyone to read. See classes/supporters.php. */
define('NO_MOODLE_COOKIES', true);
define('AJAX_SCRIPT', true);
require_once(__DIR__ . '/../../config.php');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=60');
header('Access-Control-Allow-Origin: *');
echo json_encode(['tiers' => \local_ignite\supporters::wall()], JSON_UNESCAPED_UNICODE);
